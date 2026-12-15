import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dbMessage, type DbError } from "@/lib/db/message";
import { shareCredentials } from "@/lib/security/share-token";
import { unitKind } from "@/features/catalog/units";
import type { Database, Json } from "@/types/database";
import type { CreateCreditNoteInput, CreateDeliveryInput, CreateInvoiceInput, OrderStepInput, ReconcileInvoiceInput, SaveOrderInput } from "./schemas";
import type {
  DocumentLine,
  DocumentPerson,
  InvoiceStatus,
  OrderStatus,
  SalesDocument,
  SalesLookups,
} from "./types";

/*
 * A venda contra o banco (2026-12-09): ler pedidos e notas com tudo que a ficha mostra numa ida só, e escrever pelas
 * funções do banco, que travam as linhas, conferem saldo, estoque e limite de crédito e fazem tudo de uma vez. Este
 * arquivo só traduz: o pedido da tela vira o JSON da função, e a linha do banco vira o documento da prancha.
 */

export type SalesClient = SupabaseClient<Database>;
export type SalesResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

type Tables = Database["public"]["Tables"];
type OrderLineRow = Tables["sales_order_lines"]["Row"];
type InvoiceLineRow = Tables["sales_invoice_lines"]["Row"];

const FAILED = "Não foi possível concluir a operação. Tente de novo em instantes.";
/** Teto de cada lista: a prancha filtra e ordena na tela, e o cache segura a repetição. */
const LIST_LIMIT = 1000;

function ensureRead(error: DbError | null) {
  if (error) throw new Error(dbMessage(error, "Não foi possível ler as vendas agora. Tente de novo em instantes."));
}

const fail = (error: DbError | null): { ok: false; error: string } => ({ ok: false, error: dbMessage(error, FAILED) });

async function peopleFor(client: SalesClient, ids: (string | null)[]) {
  const people = new Map<string, DocumentPerson>();
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return people;
  const { data } = await client.from("profiles").select("id, full_name, email, avatar_url").in("id", unique);
  for (const row of data ?? []) people.set(row.id, { name: row.full_name || row.email || "Equipe", avatarUrl: row.avatar_url });
  return people;
}

const NOBODY: DocumentPerson = { name: "Equipe", avatarUrl: null };

const orderLine = (row: OrderLineRow): DocumentLine => ({
  id: row.id,
  name: row.name,
  description: row.description,
  unit: row.unit,
  kind: row.item_kind ?? unitKind(row.unit),
  quantity: Number(row.quantity),
  unitPrice: row.unit_price,
  catalogItemId: row.catalog_item_id,
  trackStock: row.track_stock,
  delivered: Number(row.delivered_quantity),
  invoiced: Number(row.invoiced_quantity),
  credited: 0,
});

const invoiceLine = (row: InvoiceLineRow): DocumentLine => ({
  id: row.id,
  name: row.name,
  description: row.description,
  unit: row.unit,
  kind: row.item_kind ?? unitKind(row.unit),
  quantity: Number(row.quantity),
  unitPrice: row.unit_price,
  catalogItemId: row.catalog_item_id,
  trackStock: row.track_stock,
  delivered: 0,
  invoiced: 0,
  credited: Number(row.credited_quantity),
});

/** A situação do pedido, lida das linhas e das marcas: nada disso é gravado, para nunca divergir do que aconteceu. */
export function orderStatusOf(
  order: { cancelled_at: string | null; closed_at: string | null; production_started_at: string | null },
  lines: DocumentLine[],
): OrderStatus {
  if (order.cancelled_at) return "cancelado";
  if (order.closed_at) return "fechado";
  const allInvoiced = lines.length > 0 && lines.every((line) => line.invoiced >= line.quantity);
  const allDelivered = lines.length > 0 && lines.every((line) => line.delivered >= line.quantity);
  if (allInvoiced && allDelivered) return "concluido";
  if (allInvoiced) return "faturado";
  if (lines.some((line) => line.invoiced > 0 || line.delivered > 0)) return "andamento";
  if (order.production_started_at) return "producao";
  return "aberto";
}

const invoiceStatus: Record<Database["public"]["Enums"]["sales_invoice_status"], InvoiceStatus> = {
  awaiting: "aguardando",
  authorized: "autorizada",
  rejected: "rejeitada",
  cancelled: "cancelada",
};

const ORDER_SELECT = `*,
  sales_order_lines(*),
  sales_deliveries(id, reference, delivered_on, note, cancelled_at, sales_delivery_lines(order_line_id, quantity)),
  sales_invoices(id, reference, status, total, issued_on),
  quotes(id, reference)`;

export async function listSalesOrders(client: SalesClient, organizationId: string): Promise<SalesDocument[]> {
  const { data, error } = await client
    .from("sales_orders")
    .select(ORDER_SELECT)
    .eq("organization_id", organizationId)
    .order("issued_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  ensureRead(error);

  const rows = data ?? [];
  const people = await peopleFor(client, rows.map((row) => row.owner_id));

  return rows.map((row) => {
    const lines = [...(row.sales_order_lines ?? [])].sort((a, b) => a.position - b.position).map(orderLine);
    const names = new Map(lines.map((line) => [line.id, line.name]));
    const subtotal = lines.reduce((sum, line) => sum + Math.round(line.quantity * line.unitPrice), 0);
    return {
      id: row.id,
      kind: "pedidos",
      number: row.reference,
      title: row.title,
      status: orderStatusOf(row, lines),
      client: {
        id: row.client_id,
        name: row.client_name,
        company: row.client_company ?? undefined,
        email: row.client_email ?? undefined,
        document: row.client_document ?? undefined,
        avatarUrl: row.client_avatar_url,
      },
      owner: (row.owner_id && people.get(row.owner_id)) || NOBODY,
      issuedAt: row.issued_on,
      keyDate: row.delivery_date,
      lines,
      subtotal,
      discount: row.discount,
      total: subtotal - row.discount,
      installments: row.installments,
      paymentMethod: row.payment_method,
      notes: row.notes,
      origin: row.quotes ? { id: row.quotes.id, number: row.quotes.reference } : null,
      cancelReason: row.cancel_reason,
      order: {
        productionStartedAt: row.production_started_at,
        closedAt: row.closed_at,
        deliveries: [...(row.sales_deliveries ?? [])]
          .sort((a, b) => b.delivered_on.localeCompare(a.delivered_on) || b.reference.localeCompare(a.reference))
          .map((delivery) => ({
            id: delivery.id,
            number: delivery.reference,
            date: delivery.delivered_on,
            note: delivery.note,
            cancelled: delivery.cancelled_at !== null,
            lines: (delivery.sales_delivery_lines ?? []).map((entry) => ({
              lineId: entry.order_line_id,
              name: names.get(entry.order_line_id) ?? "Item",
              quantity: Number(entry.quantity),
            })),
          })),
        invoices: [...(row.sales_invoices ?? [])]
          .sort((a, b) => b.issued_on.localeCompare(a.issued_on) || b.reference.localeCompare(a.reference))
          .map((invoice) => ({ id: invoice.id, number: invoice.reference, status: invoiceStatus[invoice.status], total: invoice.total, issuedAt: invoice.issued_on })),
      },
    } satisfies SalesDocument;
  });
}

const INVOICE_SELECT = `*,
  sales_invoice_lines(*),
  sales_credit_notes(id, reference, issued_on, amount, reason, return_stock),
  sales_orders(id, reference),
  charges(id, charge_installments(id, number, amount, received, due_date, paid_at))`;

export async function listSalesInvoices(client: SalesClient, organizationId: string): Promise<SalesDocument[]> {
  const { data, error } = await client
    .from("sales_invoices")
    .select(INVOICE_SELECT)
    .eq("organization_id", organizationId)
    .order("issued_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  ensureRead(error);

  const rows = data ?? [];
  const people = await peopleFor(client, rows.map((row) => row.owner_id));

  return rows.map((row) => {
    const charge = (row.charges ?? [])[0] ?? null;
    return {
      id: row.id,
      kind: "notas",
      number: row.reference,
      title: row.title,
      status: invoiceStatus[row.status],
      client: {
        id: row.client_id,
        name: row.client_name,
        company: row.client_company ?? undefined,
        email: row.client_email ?? undefined,
        document: row.client_document ?? undefined,
        avatarUrl: row.client_avatar_url,
      },
      owner: (row.owner_id && people.get(row.owner_id)) || NOBODY,
      issuedAt: row.issued_on,
      keyDate: row.first_due_date,
      lines: [...(row.sales_invoice_lines ?? [])].sort((a, b) => a.position - b.position).map(invoiceLine),
      subtotal: row.subtotal,
      discount: row.discount,
      total: row.total,
      installments: row.installments,
      paymentMethod: row.payment_method,
      notes: row.notes,
      origin: row.sales_orders ? { id: row.sales_orders.id, number: row.sales_orders.reference } : null,
      cancelReason: row.cancel_reason,
      invoice: {
        fiscal: {
          kind: row.kind,
          number: row.fiscal_number,
          series: row.fiscal_series,
          accessKey: row.access_key,
          verificationCode: row.verification_code,
          protocol: row.protocol,
          provider: row.provider,
          authorizedAt: row.authorized_at,
          rejectionReason: row.rejection_reason,
          pdfUrl: row.pdf_url,
          xmlUrl: row.xml_url,
        },
        chargeId: charge?.id ?? null,
        installments: [...(charge?.charge_installments ?? [])]
          .sort((a, b) => a.number - b.number)
          .map((installment) => ({
            id: installment.id,
            number: installment.number,
            amount: installment.amount,
            received: installment.received,
            dueDate: installment.due_date,
            paidAt: installment.paid_at,
          })),
        creditNotes: [...(row.sales_credit_notes ?? [])]
          .sort((a, b) => b.issued_on.localeCompare(a.issued_on))
          .map((note) => ({ id: note.id, number: note.reference, date: note.issued_on, amount: note.amount, reason: note.reason, returnStock: note.return_stock })),
      },
    } satisfies SalesDocument;
  });
}

/** O que as janelas de pedido e de nota oferecem: clientes, catálogo com estoque, orçamentos, contas e categorias. */
export async function getSalesLookups(client: SalesClient, organizationId: string): Promise<SalesLookups> {
  const [clients, catalog, levels, quotes, chargedQuotes, orderedQuotes, accounts, categories] = await Promise.all([
    client
      .from("clients")
      .select("id, name, company, avatar_url, company_logo_url, document, credit_limit")
      .eq("organization_id", organizationId)
      .eq("active", true)
      .in("kind", ["customer", "both"])
      .order("name")
      .limit(2000),
    client
      .from("catalog_items")
      .select("id, name, kind, unit, price, track_stock, stock_quantity")
      .eq("organization_id", organizationId)
      .eq("active", true)
      .order("name")
      .limit(2000),
    client.from("catalog_stock_levels").select("catalog_item_id, committed").eq("organization_id", organizationId),
    client.from("quotes").select("id, reference, title, client_name, client_company").eq("organization_id", organizationId).eq("status", "approved").not("client_id", "is", null).order("issued_at", { ascending: false }).limit(500),
    client.from("charges").select("quote_id").eq("organization_id", organizationId).not("quote_id", "is", null).is("cancelled_at", null),
    client.from("sales_orders").select("quote_id").eq("organization_id", organizationId).not("quote_id", "is", null).is("cancelled_at", null),
    client.from("finance_accounts").select("id, name, is_default, bank, kind, hue").eq("organization_id", organizationId).eq("active", true).order("position"),
    client.from("finance_categories").select("id, name").eq("organization_id", organizationId).eq("kind", "income").is("archived_at", null).order("position"),
  ]);

  for (const result of [clients, catalog, levels, quotes, chargedQuotes, orderedQuotes, accounts, categories]) ensureRead(result.error);

  const committed = new Map((levels.data ?? []).map((row) => [row.catalog_item_id, Number(row.committed ?? 0)]));
  const taken = new Set([...(chargedQuotes.data ?? []), ...(orderedQuotes.data ?? [])].map((row) => row.quote_id));

  return {
    clients: (clients.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      company: row.company,
      avatarUrl: row.company_logo_url ?? row.avatar_url,
      document: row.document,
      creditLimit: row.credit_limit,
    })),
    catalog: (catalog.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      kind: row.kind,
      unit: row.unit,
      price: row.price,
      trackStock: Boolean(row.track_stock),
      onHand: row.stock_quantity ?? 0,
      committed: committed.get(row.id) ?? 0,
    })),
    quotes: (quotes.data ?? [])
      .filter((row) => !taken.has(row.id))
      .map((row) => ({ id: row.id, number: row.reference, title: row.title, clientName: row.client_company ?? row.client_name })),
    accounts: (accounts.data ?? []).map((row) => ({ id: row.id, name: row.name, isDefault: row.is_default, bank: row.bank, kind: row.kind, hue: row.hue })),
    categories: (categories.data ?? []).map((row) => ({ id: row.id, name: row.name })),
  };
}

const json = (value: unknown) => value as Json;

export async function saveOrder(client: SalesClient, organizationId: string, input: SaveOrderInput): Promise<SalesResult<{ id: string }>> {
  const { data, error } = await client.rpc("save_sales_order", {
    p_organization_id: organizationId,
    p_order_id: input.id ?? undefined,
    p_payload: json({
      title: input.title,
      clientId: input.clientId,
      deliveryDate: input.deliveryDate,
      discount: input.discount,
      installments: input.installments,
      paymentMethod: input.paymentMethod,
      notes: input.notes,
      lines: input.lines,
    }),
  });
  return error || !data ? fail(error) : { ok: true, data: { id: data } };
}

export async function createOrderFromQuote(client: SalesClient, organizationId: string, quoteId: string): Promise<SalesResult<{ id: string }>> {
  const { data, error } = await client.rpc("create_sales_order_from_quote", { p_organization_id: organizationId, p_quote_id: quoteId });
  return error || !data ? fail(error) : { ok: true, data: { id: data } };
}

export async function changeOrder(client: SalesClient, organizationId: string, input: OrderStepInput): Promise<SalesResult> {
  const { error } = await client.rpc("change_sales_order", {
    p_organization_id: organizationId,
    p_order_id: input.id,
    p_operation: input.operation,
    p_reason: input.reason ?? undefined,
  });
  return error ? fail(error) : { ok: true, data: undefined };
}

const copied = (lines: { lineId: string; quantity: number }[], key: "orderLineId" | "invoiceLineId") =>
  lines.filter((line) => line.quantity > 0).map((line) => ({ [key]: line.lineId, quantity: line.quantity }));

export async function createDelivery(client: SalesClient, organizationId: string, input: CreateDeliveryInput): Promise<SalesResult<{ id: string }>> {
  const { data, error } = await client.rpc("create_sales_delivery", {
    p_organization_id: organizationId,
    p_order_id: input.orderId,
    p_delivered_on: input.deliveredOn,
    p_lines: json(copied(input.lines, "orderLineId")),
    p_note: input.note,
  });
  return error || !data ? fail(error) : { ok: true, data: { id: data } };
}

export async function cancelDelivery(client: SalesClient, organizationId: string, id: string): Promise<SalesResult> {
  const { error } = await client.rpc("cancel_sales_delivery", { p_organization_id: organizationId, p_delivery_id: id });
  return error ? fail(error) : { ok: true, data: undefined };
}

/**
 * A nota e o título a receber nascem juntos na função do banco. O id da cobrança e o resumo do link dela saem daqui,
 * porque o link é derivado do segredo do servidor, que o banco não conhece.
 */
export async function createInvoice(client: SalesClient, organizationId: string, input: CreateInvoiceInput): Promise<SalesResult<{ id: string }>> {
  const chargeId = crypto.randomUUID();
  const { hash } = shareCredentials("charge", chargeId);
  const common = {
    kind: input.kind,
    issuedOn: input.issuedOn,
    firstDueDate: input.firstDueDate,
    installments: input.installments,
    paymentMethod: input.paymentMethod,
    accountId: input.accountId,
    categoryId: input.categoryId,
    notes: input.notes,
  };
  const payload =
    input.source === "order"
      ? { ...common, orderId: input.orderId, lines: copied(input.lines, "orderLineId") }
      : { ...common, clientId: input.clientId, title: input.title, discount: input.discount, lines: input.lines };

  const { data, error } = await client.rpc("create_sales_invoice", {
    p_organization_id: organizationId,
    p_payload: json(payload),
    p_charge_id: chargeId,
    p_token_hash: hash,
  });
  return error || !data ? fail(error) : { ok: true, data: { id: data } };
}

export async function reconcileInvoice(client: SalesClient, organizationId: string, input: ReconcileInvoiceInput): Promise<SalesResult> {
  const { error } = await client.rpc("reconcile_sales_invoice", {
    p_organization_id: organizationId,
    p_invoice_id: input.id,
    p_payload: json({
      fiscalNumber: input.fiscalNumber,
      fiscalSeries: input.fiscalSeries,
      accessKey: input.accessKey,
      verificationCode: input.verificationCode,
      protocol: input.protocol,
      authorizedAt: `${input.authorizedAt}T12:00:00-03:00`,
    }),
  });
  return error ? fail(error) : { ok: true, data: undefined };
}

export async function rejectInvoice(client: SalesClient, organizationId: string, id: string, reason: string): Promise<SalesResult> {
  const { error } = await client.rpc("reject_sales_invoice", { p_organization_id: organizationId, p_invoice_id: id, p_reason: reason });
  return error ? fail(error) : { ok: true, data: undefined };
}

export async function cancelInvoice(client: SalesClient, organizationId: string, id: string, reason: string): Promise<SalesResult> {
  const { error } = await client.rpc("cancel_sales_invoice", { p_organization_id: organizationId, p_invoice_id: id, p_reason: reason });
  return error ? fail(error) : { ok: true, data: undefined };
}

export async function createCreditNote(client: SalesClient, organizationId: string, input: CreateCreditNoteInput): Promise<SalesResult<{ id: string }>> {
  const { data, error } = await client.rpc("create_sales_credit_note", {
    p_organization_id: organizationId,
    p_payload: json({
      invoiceId: input.invoiceId,
      issuedOn: input.issuedOn,
      reason: input.reason,
      returnStock: input.returnStock,
      lines: copied(input.lines, "invoiceLineId"),
    }),
  });
  return error || !data ? fail(error) : { ok: true, data: { id: data } };
}
