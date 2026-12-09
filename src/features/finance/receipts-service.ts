import "server-only";
import { dbMessage, type DbError } from "@/lib/db/message";
import { houseDay } from "@/lib/utils/day";
import type { Json } from "@/types/database";
import { agingOf, type AgingBucket, type ClientStatement, type FinanceReceipt, type OpenItem } from "./receipts";
import type { CreateReceiptInput } from "./schemas";
import type { FinanceClient } from "./service";

/*
 * O recebimento por cliente contra o banco (2026-12-09). Gravar e estornar são funções do banco, que travam o cliente
 * e as parcelas e fazem a movimentação, as baixas e o crédito de uma vez. Ler é a lista dos recebimentos e a conta
 * corrente de cada cliente com parcela em aberto ou crédito, montadas aqui a partir das parcelas.
 */

const FAILED = "Não foi possível concluir a operação. Tente de novo em instantes.";
const LIMIT = 2000;

export type ReceiptResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

function ensureRead(error: DbError | null) {
  if (error) throw new Error(dbMessage(error, "Não foi possível ler os recebimentos agora. Tente de novo em instantes."));
}

export async function listReceipts(client: FinanceClient, organizationId: string): Promise<FinanceReceipt[]> {
  const { data, error } = await client
    .from("finance_receipts")
    .select(
      "*, installment_settlements(installment_id, amount, discount, interest, charge_installments(number, charges(title, reference, sales_invoices(reference))))",
    )
    .eq("organization_id", organizationId)
    .order("received_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  ensureRead(error);

  return (data ?? []).map((row) => ({
    id: row.id,
    number: row.reference,
    clientId: row.client_id,
    clientName: row.client_name,
    clientCompany: row.client_company,
    avatarUrl: row.client_avatar_url,
    date: row.received_on,
    accountId: row.account_id,
    method: row.method,
    amount: row.amount,
    creditUsed: row.credit_used,
    advance: row.advance,
    note: row.note,
    cancelled: row.cancelled_at !== null,
    cancelReason: row.cancel_reason,
    createdAt: row.created_at,
    allocations: (row.installment_settlements ?? []).map((settlement) => {
      const charge = settlement.charge_installments?.charges;
      return {
        installmentId: settlement.installment_id,
        chargeTitle: charge?.title ?? "Cobrança",
        reference: charge?.sales_invoices?.reference ?? charge?.reference ?? "",
        number: settlement.charge_installments?.number ?? 1,
        amount: settlement.amount,
        discount: settlement.discount,
        interest: settlement.interest,
      };
    }),
  }));
}

const emptyAging = (): Record<AgingBucket, number> => ({ current: 0, d30: 0, d60: 0, d90: 0, older: 0 });

/**
 * A conta corrente de cada cliente que deve alguma coisa ou tem crédito: as parcelas em aberto (com o que falta de
 * cada uma), a idade do que venceu, o crédito e o que os pedidos abertos ainda vão faturar. Os totais vêm da view do
 * banco, a mesma que o limite de crédito confere; as parcelas vêm daqui, para a janela de recebimento escolher.
 */
export async function listClientStatements(client: FinanceClient, organizationId: string): Promise<ClientStatement[]> {
  const [{ data: balances, error: balancesError }, { data: installments, error: installmentsError }] = await Promise.all([
    client
      .from("client_balances")
      .select("client_id, name, company, avatar_url, credit_limit, receivable, overdue, credit, to_invoice")
      .eq("organization_id", organizationId)
      .or("receivable.gt.0,credit.gt.0,to_invoice.gt.0"),
    client
      .from("charge_installments")
      .select("id, charge_id, number, amount, received, due_date, charges!inner(title, reference, client_id, direction, cancelled_at, sales_invoices(reference), charge_installments(count))")
      .eq("organization_id", organizationId)
      .is("paid_at", null)
      .eq("charges.direction", "incoming")
      .is("charges.cancelled_at", null)
      .not("charges.client_id", "is", null)
      .order("due_date")
      .limit(5000),
  ]);
  ensureRead(balancesError);
  ensureRead(installmentsError);

  const today = houseDay();
  const itemsByClient = new Map<string, OpenItem[]>();
  for (const row of installments ?? []) {
    const charge = row.charges;
    if (!charge.client_id) continue;
    const item: OpenItem = {
      installmentId: row.id,
      chargeId: row.charge_id,
      title: charge.title,
      reference: charge.sales_invoices?.reference ?? charge.reference,
      number: row.number,
      count: charge.charge_installments[0]?.count ?? 1,
      amount: row.amount,
      received: row.received,
      open: row.amount - row.received,
      dueDate: row.due_date,
    };
    itemsByClient.set(charge.client_id, [...(itemsByClient.get(charge.client_id) ?? []), item]);
  }

  return (balances ?? [])
    .filter((row): row is typeof row & { client_id: string } => Boolean(row.client_id))
    .map((row) => {
      const openItems = itemsByClient.get(row.client_id) ?? [];
      const aging = emptyAging();
      for (const item of openItems) aging[agingOf(item.dueDate, today)] += item.open;
      return {
        clientId: row.client_id,
        name: row.name ?? "Cliente",
        company: row.company,
        avatarUrl: row.avatar_url,
        creditLimit: row.credit_limit,
        receivable: row.receivable ?? 0,
        overdue: row.overdue ?? 0,
        credit: row.credit ?? 0,
        toInvoice: row.to_invoice ?? 0,
        aging,
        openItems,
      };
    })
    .sort((a, b) => b.overdue - a.overdue || b.receivable - a.receivable || a.name.localeCompare(b.name, "pt-BR"));
}

export async function createReceipt(client: FinanceClient, organizationId: string, input: CreateReceiptInput): Promise<ReceiptResult<{ id: string }>> {
  const { data, error } = await client.rpc("create_finance_receipt", {
    p_organization_id: organizationId,
    p_payload: {
      clientId: input.clientId,
      receivedOn: input.receivedOn,
      accountId: input.accountId,
      method: input.method,
      amount: input.amount,
      creditUsed: input.creditUsed,
      note: input.note,
      allocations: input.allocations.filter((allocation) => allocation.amount > 0),
    } as Json,
  });
  return error || !data ? { ok: false, error: dbMessage(error, FAILED) } : { ok: true, data: { id: data } };
}

export async function cancelReceipt(client: FinanceClient, organizationId: string, id: string, reason: string): Promise<ReceiptResult> {
  const { error } = await client.rpc("cancel_finance_receipt", { p_organization_id: organizationId, p_receipt_id: id, p_reason: reason });
  return error ? { ok: false, error: dbMessage(error, FAILED) } : { ok: true, data: undefined };
}
