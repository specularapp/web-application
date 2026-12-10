import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dbMessage, type DbError } from "@/lib/db/message";
import { HOUSE_TIME_ZONE, houseDay } from "@/lib/utils/day";
import type { CatalogHue } from "@/features/catalog/summary";
import type { Database, Json } from "@/types/database";
import type { StockMovementInput } from "./schemas";
import { stockStatusOf, type StockEntry, type StockLevel, type StockOrigin, type StockSupplierOption } from "./types";

/*
 * O estoque contra o banco (2026-12-10). A leitura junta o produto, a reserva dos pedidos abertos (a view
 * `catalog_stock_levels`) e o último movimento; a escrita é a função `register_stock_movement`, que trava o item,
 * confere saldo, motivo e fornecedor e grava o movimento, que o gatilho soma no saldo. Serve à Server Action da web e
 * ao Route Handler do aplicativo, recebendo o cliente do Supabase de fora.
 */

export type StockClient = SupabaseClient<Database>;
export type StockResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** Teto de cada leitura: a prancha filtra e ordena na tela, e o cache segura a repetição. */
const LEVELS_LIMIT = 2000;
const MOVEMENTS_LIMIT = 1000;

const timeFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: HOUSE_TIME_ZONE, hour: "2-digit", minute: "2-digit" });

const lastDay = (at: string | undefined) => (at ? houseDay(new Date(at)) : null);

function ensureRead(error: DbError | null) {
  if (error) throw new Error(dbMessage(error, "Não foi possível ler o estoque agora. Tente de novo em instantes."));
}

export async function listStockLevels(client: StockClient, organizationId: string): Promise<StockLevel[]> {
  const [items, levels, recent] = await Promise.all([
    client
      .from("catalog_items")
      .select("id, reference, name, sku, category, unit, image_url, hue, active, stock_quantity, stock_capacity, stock_minimum, cost")
      .eq("organization_id", organizationId)
      .eq("kind", "product")
      .not("stock_quantity", "is", null)
      .order("name")
      .limit(LEVELS_LIMIT),
    client.from("catalog_stock_levels").select("catalog_item_id, committed").eq("organization_id", organizationId),
    client.from("stock_movements").select("catalog_item_id, created_at").eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(MOVEMENTS_LIMIT),
  ]);
  for (const result of [items, levels, recent]) ensureRead(result.error);

  const committed = new Map((levels.data ?? []).map((row) => [row.catalog_item_id, Number(row.committed ?? 0)]));
  const last = new Map<string, string>();
  for (const row of recent.data ?? []) if (!last.has(row.catalog_item_id)) last.set(row.catalog_item_id, row.created_at);

  return (items.data ?? []).map((row) => {
    const onHand = row.stock_quantity ?? 0;
    const reserved = committed.get(row.id) ?? 0;
    const minimum = row.stock_minimum ?? 0;
    const available = onHand - reserved;
    return {
      id: row.id,
      reference: row.reference,
      name: row.name,
      sku: row.sku,
      category: row.category,
      unit: row.unit,
      imageUrl: row.image_url,
      hue: row.hue as CatalogHue,
      active: row.active,
      onHand,
      committed: reserved,
      available,
      minimum,
      capacity: row.stock_capacity ?? 0,
      cost: row.cost,
      status: stockStatusOf({ onHand, available, minimum }),
      lastMovementDay: lastDay(last.get(row.id)),
    } satisfies StockLevel;
  });
}

const MOVEMENT_SELECT = `id, kind, reason, quantity, note, unit_cost, document_number, created_at, created_by, supplier_id,
  catalog_items(id, name, sku, unit, hue, image_url),
  clients(id, name, company),
  sales_deliveries(id, order_id, sales_orders(id, reference)),
  sales_invoices(id, reference),
  sales_credit_notes(id, invoice_id, sales_invoices(id, reference))`;

/** O histórico, do mais novo para o mais antigo; com `itemId`, só o de um produto. */
export async function listStockMovements(client: StockClient, organizationId: string, options: { itemId?: string; limit?: number } = {}): Promise<StockEntry[]> {
  let builder = client.from("stock_movements").select(MOVEMENT_SELECT).eq("organization_id", organizationId);
  if (options.itemId) builder = builder.eq("catalog_item_id", options.itemId);
  const { data, error } = await builder.order("created_at", { ascending: false }).limit(options.limit ?? MOVEMENTS_LIMIT);
  ensureRead(error);

  const rows = data ?? [];
  const authors = new Map<string, string>();
  const ids = [...new Set(rows.map((row) => row.created_by).filter((id): id is string => Boolean(id)))];
  if (ids.length > 0) {
    const { data: people } = await client.from("profiles").select("id, full_name, email").in("id", ids);
    for (const person of people ?? []) authors.set(person.id, person.full_name || person.email || "Equipe");
  }

  return rows.flatMap((row) => {
    const item = row.catalog_items;
    if (!item) return [];
    const order = row.sales_deliveries?.sales_orders ?? null;
    const creditInvoice = row.sales_credit_notes?.sales_invoices ?? null;
    const origin: StockOrigin | null = order
      ? { kind: "pedido", id: order.id, number: order.reference }
      : row.sales_invoices
        ? { kind: "nota", id: row.sales_invoices.id, number: row.sales_invoices.reference }
        : creditInvoice
          ? { kind: "nota", id: creditInvoice.id, number: creditInvoice.reference }
          : null;
    return [
      {
        id: row.id,
        item: { id: item.id, name: item.name, sku: item.sku, unit: item.unit, hue: item.hue as CatalogHue, imageUrl: item.image_url },
        kind: row.kind,
        reason: row.reason,
        quantity: row.quantity,
        note: row.note,
        supplier: row.clients ? { id: row.clients.id, name: row.clients.company || row.clients.name } : null,
        unitCost: row.unit_cost,
        documentNumber: row.document_number,
        origin,
        createdAt: row.created_at,
        day: houseDay(new Date(row.created_at)),
        time: timeFormat.format(new Date(row.created_at)),
        createdBy: (row.created_by && authors.get(row.created_by)) || "Equipe",
      } satisfies StockEntry,
    ];
  });
}

/** Quem pode estar na entrada: os contatos cadastrados como fornecedor, ou como cliente e fornecedor. */
export async function listStockSuppliers(client: StockClient, organizationId: string): Promise<StockSupplierOption[]> {
  const { data, error } = await client
    .from("clients")
    .select("id, name, company, avatar_url, company_logo_url")
    .eq("organization_id", organizationId)
    .eq("active", true)
    .in("kind", ["supplier", "both"])
    .order("name")
    .limit(2000);
  ensureRead(error);
  return (data ?? []).map((row) => ({ id: row.id, name: row.name, company: row.company, avatarUrl: row.company_logo_url ?? row.avatar_url }));
}

export async function registerStockMovement(client: StockClient, organizationId: string, input: StockMovementInput): Promise<StockResult<{ id: string }>> {
  const payload =
    input.kind === "entry"
      ? { kind: input.kind, itemId: input.itemId, quantity: input.quantity, reason: input.reason, supplierId: input.supplierId, unitCost: input.unitCost, documentNumber: input.documentNumber, note: input.note }
      : input.kind === "exit"
        ? { kind: input.kind, itemId: input.itemId, quantity: input.quantity, reason: input.reason, note: input.note }
        : { kind: input.kind, itemId: input.itemId, counted: input.counted, reason: input.reason, note: input.note };

  const { data, error } = await client.rpc("register_stock_movement", { p_organization_id: organizationId, p_payload: payload as Json });
  if (error || !data) return { ok: false, error: dbMessage(error, "Não foi possível registrar o movimento. Tente de novo em instantes.") };
  return { ok: true, data: { id: data } };
}
