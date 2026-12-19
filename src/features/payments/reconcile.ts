import "server-only";
import { openSecret } from "@/features/credentials/crypto";
import { createChargeSchema, createTransactionSchema } from "@/features/finance/schemas";
import { createCharge, createTransaction, getCharge, payInstallment } from "@/features/finance/service";
import { houseDay } from "@/lib/utils/day";
import type { PaymentsClient } from "./service";

/*
 * A conciliação dos recebimentos (2026-12-18, a pedido: "integrarmos nos meios de pagamento a conciliação, o tanto
 * cobrado e o quanto recebeu" e "quando é gerado um Pix na conversa, precisa criar por padrão um contas a receber").
 *
 * - Todo Pix e todo link com valor que sai da conversa vira uma movimentação (`payment_transactions`) e uma conta a
 *   receber no financeiro, ligadas.
 * - O Mercado Pago diz, por pagamento, o que entrou, as tarifas descontadas, o líquido e quando o dinheiro fica livre.
 *   O aviso automático dele atualiza a movimentação na hora; a baixa da conta a receber e a tarifa como despesa são
 *   lançadas pela sessão de alguém da equipe (o financeiro só baixa com permissão de escrita), ao abrir Recebimentos
 *   ou tocar em Atualizar.
 * - Os campos do pagamento são os de sempre da API do Mercado Pago (`fee_details`, `transaction_details`,
 *   `money_release_date`); as docs de referência estavam fora do ar no dia, então a leitura é defensiva.
 */

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export type PaymentTransactionView = {
  id: string;
  provider: string;
  kind: "pix" | "link";
  title: string;
  amount: number;
  fee: number;
  net: number | null;
  status: "pending" | "paid" | "failed" | "refunded" | "cancelled";
  paidAt: string | null;
  releaseAt: string | null;
  reconciled: boolean;
  chargeId: string | null;
  createdAt: string;
};

const record = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const text = (value: unknown) => (typeof value === "string" ? value : "");
/* Só letras, números, traço e sublinhado entram no filtro: o resto vira um valor que não casa com nada. */
const safe = (value: string) => (/^[A-Za-z0-9_-]{1,120}$/.test(value) ? value : "nada");
const cents = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.round(value * 100) : 0);

/* ---------- Nasce com a cobrança ---------- */

export type NewReceivable = {
  provider: "chave" | "stripe" | "mercadopago" | "asaas" | "pagarme";
  kind: "pix" | "link";
  reference: string;
  externalId: string | null;
  amount: number;
  title: string;
  contactName: string;
  channelName: string;
  /** O código Pix ou o endereço do link, para a conta a receber dizer como se paga. */
  howToPay: string;
  conversationId: string;
};

/** A conta da equipe onde o dinheiro desse provedor cai: a do Mercado Pago, se houver; senão, a padrão do financeiro. */
async function accountFor(admin: PaymentsClient, organizationId: string, provider: string) {
  if (provider !== "mercadopago") return null;
  const { data } = await admin.from("finance_accounts").select("id").eq("organization_id", organizationId).eq("bank", "mercadopago").eq("active", true).order("is_default", { ascending: false }).limit(1).maybeSingle();
  return data?.id ?? null;
}

/**
 * A conta a receber e a movimentação de um Pix ou link que saiu na conversa. A conta a receber nasce pela sessão de
 * quem enviou (o financeiro confere a permissão); a movimentação, pela chave de serviço. Falhar aqui não desfaz o
 * envio: o contato já recebeu, e o aviso volta para a tela.
 */
export async function createReceivable(client: PaymentsClient, admin: PaymentsClient, organizationId: string, userId: string, input: NewReceivable): Promise<Result<{ chargeId: string | null }>> {
  let chargeId: string | null = null;
  if (input.amount >= 100) {
    const party = input.contactName.trim().length >= 2 ? input.contactName.trim().slice(0, 80) : `Cliente do ${input.channelName}`;
    const parsed = createChargeSchema.safeParse({
      direction: "incoming",
      clientId: null,
      partyName: party,
      title: `${input.kind === "pix" ? "Pix" : "Link de pagamento"} para ${party}`.slice(0, 90),
      description: input.title.slice(0, 160),
      amount: input.amount,
      installments: 1,
      firstDueDate: houseDay(),
      method: input.kind === "pix" ? "pix" : "card",
      paymentInfo: input.kind === "pix" ? "Pix copia e cola enviado na conversa" : input.howToPay.slice(0, 200),
      notes: `Gerado na conversa do ${input.channelName} com ${party}.${input.kind === "pix" ? `\n\nPix copia e cola:\n${input.howToPay}` : ""}`.slice(0, 500),
      quoteId: null,
      recurrence: "none",
      categoryId: null,
      accountId: await accountFor(admin, organizationId, input.provider),
    });
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Não deu para criar a conta a receber." };
    const created = await createCharge(client, organizationId, userId, parsed.data);
    if (!created.ok) return { ok: false, error: created.error };
    chargeId = created.charge.id;
  }

  const { error } = await admin.from("payment_transactions").insert({
    organization_id: organizationId,
    provider: input.provider,
    kind: input.kind,
    reference: input.reference.slice(0, 64),
    external_id: input.externalId,
    title: input.title.slice(0, 160),
    amount: input.amount,
    charge_id: chargeId,
    conversation_id: input.conversationId,
    created_by: userId,
  });
  if (error) console.error("movimentação de recebimento não foi guardada:", error.message);
  return { ok: true, data: { chargeId } };
}

/* ---------- O que o Mercado Pago diz ---------- */

type ProviderPayment = { id: string; status: PaymentTransactionView["status"]; providerStatus: string; amount: number; fee: number; net: number | null; paidAt: string | null; releaseAt: string | null; reference: string };

const statusOf = (status: string): PaymentTransactionView["status"] =>
  status === "approved" ? "paid" : status === "rejected" ? "failed" : status === "cancelled" ? "cancelled" : status === "refunded" || status === "charged_back" ? "refunded" : "pending";

function mercadoPayment(body: Record<string, unknown>): ProviderPayment {
  /* A tarifa é o que o Mercado Pago descontou de quem recebe; o que o pagador pagou a mais não sai do líquido. */
  const fees = Array.isArray(body.fee_details) ? body.fee_details.map(record) : [];
  const fee = fees.filter((entry) => text(entry.fee_payer) !== "payer").reduce((total, entry) => total + cents(entry.amount), 0);
  const amount = cents(body.transaction_amount);
  const netRaw = record(body.transaction_details).net_received_amount;
  const status = text(body.status);
  return {
    id: String(body.id ?? ""),
    status: statusOf(status),
    providerStatus: status.slice(0, 40),
    amount,
    fee,
    net: typeof netRaw === "number" ? cents(netRaw) : status === "approved" ? Math.max(amount - fee, 0) : null,
    paidAt: text(body.date_approved) || null,
    releaseAt: text(body.money_release_date) || null,
    reference: text(body.external_reference),
  };
}

async function mercadoGet(token: string, path: string) {
  try {
    const response = await fetch(`https://api.mercadopago.com${path}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000), cache: "no-store" });
    if (!response.ok) return null;
    return record(await response.json());
  } catch {
    return null;
  }
}

async function mercadoToken(admin: PaymentsClient, organizationId: string) {
  const { data } = await admin.from("payment_connections").select("secret_cipher").eq("organization_id", organizationId).eq("provider", "mercadopago").maybeSingle();
  return data ? openSecret(data.secret_cipher) : null;
}

/* O pagamento de uma movimentação: o Pix pelo id; o link pelo pagamento que levou a referência dele. */
async function lookup(token: string, row: { kind: string; external_id: string | null; payment_id: string | null; reference: string }) {
  const id = row.kind === "pix" ? row.external_id : row.payment_id;
  if (id) {
    const body = await mercadoGet(token, `/v1/payments/${encodeURIComponent(id)}`);
    return body ? mercadoPayment(body) : null;
  }
  const found = await mercadoGet(token, `/v1/payments/search?external_reference=${encodeURIComponent(row.reference)}&sort=date_created&criteria=desc&limit=10`);
  const results = Array.isArray(found?.results) ? found.results.map(record).map(mercadoPayment) : [];
  return results.find((entry) => entry.status === "paid") ?? results[0] ?? null;
}

const changesOf = (payment: ProviderPayment) => ({
  status: payment.status,
  provider_status: payment.providerStatus || null,
  payment_id: payment.id || null,
  fee: payment.fee,
  net: payment.net,
  paid_at: payment.paidAt,
  release_at: payment.releaseAt,
  ...(payment.amount > 0 ? { amount: payment.amount } : {}),
});

/**
 * O aviso do Mercado Pago (2026-12-18): chega só o id do pagamento; o pagamento é lido de novo na API com a chave da
 * equipe, e só a movimentação daquela equipe com a mesma referência é atualizada. Um aviso falso não muda nada.
 */
export async function applyMercadoPagoNotice(admin: PaymentsClient, organizationId: string, paymentId: string) {
  const token = await mercadoToken(admin, organizationId);
  if (!token) return;
  const body = await mercadoGet(token, `/v1/payments/${encodeURIComponent(paymentId)}`);
  if (!body) return;
  const payment = mercadoPayment(body);
  const { data: rows } = await admin
    .from("payment_transactions")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("provider", "mercadopago")
    .or(`external_id.eq.${safe(payment.id)},reference.eq.${safe(payment.reference)}`)
    .limit(1);
  const row = rows?.[0];
  if (row) await admin.from("payment_transactions").update(changesOf(payment)).eq("id", row.id);
}

/* ---------- A conciliação pela sessão ---------- */

/**
 * Atualiza as movimentações do Mercado Pago que ainda não fecharam e concilia as pagas: baixa a conta a receber na data
 * do pagamento, na conta do Mercado Pago, e lança a tarifa como despesa. Roda pela sessão de quem abriu Recebimentos.
 */
export async function reconcilePayments(client: PaymentsClient, admin: PaymentsClient, organizationId: string, userId: string): Promise<Result<{ updated: number; reconciled: number }>> {
  const since = new Date(Date.now() - 60 * 86_400_000).toISOString();
  const { data: rows } = await admin
    .from("payment_transactions")
    .select("id, provider, kind, reference, external_id, payment_id, status, fee, paid_at, charge_id, reconciled_at")
    .eq("organization_id", organizationId)
    .is("reconciled_at", null)
    .gte("created_at", since)
    .limit(200);
  let updated = 0;
  let reconciled = 0;

  const token = rows?.some((row) => row.provider === "mercadopago") ? await mercadoToken(admin, organizationId) : null;
  for (const row of rows ?? []) {
    let current = { status: row.status, fee: row.fee, paidAt: row.paid_at };
    if (row.provider === "mercadopago" && token && row.status === "pending") {
      const payment = await lookup(token, row);
      if (payment && (payment.status !== row.status || payment.id)) {
        await admin.from("payment_transactions").update(changesOf(payment)).eq("id", row.id);
        current = { status: payment.status, fee: payment.fee, paidAt: payment.paidAt };
        updated += 1;
      }
    }
    if (current.status !== "paid") continue;

    if (row.charge_id) {
      const charge = await getCharge(client, organizationId, row.charge_id);
      const open = charge?.installments.find((installment) => !installment.paidAt);
      const account = await accountFor(admin, organizationId, row.provider);
      const paidOn = current.paidAt ? houseDay(new Date(current.paidAt)) : houseDay();
      if (charge && open) {
        const paid = await payInstallment(client, organizationId, userId, { id: charge.id, installmentId: open.id, method: row.kind === "pix" ? "pix" : "card", paidOn: paidOn > houseDay() ? houseDay() : paidOn, accountId: account });
        if (!paid.ok) continue;
      }
      if (current.fee > 0) {
        const fee = createTransactionSchema.safeParse({ kind: "expense", title: "Tarifa do Mercado Pago", description: `Recebimento ${row.reference}`, amount: current.fee, date: paidOn > houseDay() ? houseDay() : paidOn, method: row.kind === "pix" ? "pix" : "card", accountId: account, categoryId: null });
        if (fee.success) await createTransaction(client, organizationId, userId, fee.data);
      }
    }
    await admin.from("payment_transactions").update({ reconciled_at: new Date().toISOString() }).eq("id", row.id);
    reconciled += 1;
  }
  return { ok: true, data: { updated, reconciled } };
}

export async function listPaymentTransactions(client: PaymentsClient, organizationId: string): Promise<PaymentTransactionView[]> {
  const { data } = await client
    .from("payment_transactions")
    .select("id, provider, kind, title, amount, fee, net, status, paid_at, release_at, reconciled_at, charge_id, created_at")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(300);
  return (data ?? []).map((row) => ({
    id: row.id,
    provider: row.provider,
    kind: row.kind === "link" ? "link" : "pix",
    title: row.title,
    amount: row.amount,
    fee: row.fee,
    net: row.net,
    status: (["pending", "paid", "failed", "refunded", "cancelled"] as const).find((value) => value === row.status) ?? "pending",
    paidAt: row.paid_at,
    releaseAt: row.release_at,
    reconciled: Boolean(row.reconciled_at),
    chargeId: row.charge_id,
    createdAt: row.created_at,
  }));
}
