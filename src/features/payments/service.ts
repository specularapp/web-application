import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { openSecret, sealSecret } from "@/features/credentials/crypto";
import { siteConfig } from "@/lib/metadata";
import { isPixCode } from "@/lib/pix";
import type { Database } from "@/types/database";
import { isPaymentProvider, ofProvider, paymentProviders, providerName, type PaymentConnectionView, type PaymentProvider } from "./providers";
import type { ConnectPaymentInput, GeneratePaymentInput } from "./schemas";

/*
 * As contas de recebimento da equipe (2026-12-15): conectar com a chave da própria conta, desconectar e gerar o link de
 * pagamento ou o Pix na hora de cobrar pela conversa. A chave é conferida no provedor antes de ser guardada, cifrada
 * (`sealSecret`), e só o servidor a abre, pela chave de serviço, no instante de gerar a cobrança.
 *
 * As chamadas seguem as docs lidas no dia: Stripe (preço e link de pagamento), Mercado Pago (preferência do Checkout
 * Pro e pagamento Pix), Asaas (link de pagamento) e Pagar.me v5 (link de pagamento).
 */

export type PaymentsClient = SupabaseClient<Database>;
type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export type GeneratedPayment = { provider: PaymentProvider; externalId: string; url: string | null; code: string | null; reference: string };

const TIMEOUT = 15_000;

type Call = { ok: true; status: number; body: Record<string, unknown> } | { ok: false; status: number; error: string };

async function call(url: string, init: { method: "GET" | "POST"; headers: Record<string, string>; body?: string }): Promise<Call> {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT), cache: "no-store" });
    const text = await response.text();
    let body: Record<string, unknown> = {};
    try {
      const parsed: unknown = text ? JSON.parse(text) : {};
      body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : { data: parsed };
    } catch {
      body = {};
    }
    if (response.ok) return { ok: true, status: response.status, body };
    return { ok: false, status: response.status, error: providerError(body) || `O provedor respondeu ${response.status}.` };
  } catch (error) {
    return { ok: false, status: 0, error: error instanceof Error && error.name === "TimeoutError" ? "O provedor demorou demais para responder." : "Não deu para falar com o provedor." };
  }
}

/* A frase de erro de cada provedor, onde ela costuma vir. */
function providerError(body: Record<string, unknown>): string {
  const record = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const first = Array.isArray(body.errors) ? record(body.errors[0]) : {};
  return (text(record(body.error).message) || text(body.message) || text(first.description) || text(first.message) || text(body.error)).slice(0, 240);
}

const text = (value: unknown) => (typeof value === "string" ? value : "");
const record = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const reais = (cents: number) => Math.round(cents) / 100;

/* ---------- Cada provedor ---------- */

const stripeHeaders = (secret: string) => ({ Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" });
const form = (values: Record<string, string>) => new URLSearchParams(values).toString();

const mercadoHeaders = (secret: string) => ({ Authorization: `Bearer ${secret}`, "Content-Type": "application/json" });

const asaasBase = (secret: string) => (secret.includes("_hmlg_") ? "https://api-sandbox.asaas.com/v3" : "https://api.asaas.com/v3");
const asaasHeaders = (secret: string) => ({ access_token: secret, "Content-Type": "application/json", "User-Agent": "Specular" });

const pagarmeBases = (secret: string) => (secret.startsWith("sk_test_") ? ["https://sdx-api.pagar.me/core/v5", "https://api.pagar.me/core/v5"] : ["https://api.pagar.me/core/v5"]);
const pagarmeHeaders = (secret: string) => ({ Authorization: `Basic ${Buffer.from(`${secret}:`).toString("base64")}`, "Content-Type": "application/json" });

/* A chave lida contra o provedor: vale, de que conta é e se é de produção. */
async function inspectKey(provider: PaymentProvider, secret: string): Promise<Result<{ label: string; live: boolean }>> {
  const refused = (status: number, error: string) => ({ ok: false as const, error: status === 401 || status === 403 ? `${providerName(provider, true)} recusou a chave. Confira se copiou a chave inteira.` : error });

  if (provider === "stripe") {
    const account = await call("https://api.stripe.com/v1/account", { method: "GET", headers: stripeHeaders(secret) });
    if (account.ok) {
      const label = text(record(record(account.body.settings).dashboard).display_name) || text(record(account.body.business_profile).name) || text(account.body.email) || "Conta Stripe";
      return { ok: true, data: { label, live: !secret.includes("_test_") } };
    }
    if (account.status === 401) return refused(401, account.error);
    /* A chave restrita pode não ler a conta: vale se lê os links de pagamento. */
    const links = await call("https://api.stripe.com/v1/payment_links?limit=1", { method: "GET", headers: stripeHeaders(secret) });
    return links.ok ? { ok: true, data: { label: "Conta Stripe", live: !secret.includes("_test_") } } : refused(links.status, links.error);
  }

  if (provider === "mercadopago") {
    const me = await call("https://api.mercadopago.com/users/me", { method: "GET", headers: mercadoHeaders(secret) });
    if (!me.ok) return refused(me.status, me.error);
    const name = [text(me.body.first_name), text(me.body.last_name)].filter(Boolean).join(" ");
    return { ok: true, data: { label: text(me.body.nickname) || name || text(me.body.email) || "Conta Mercado Pago", live: !secret.startsWith("TEST-") } };
  }

  if (provider === "asaas") {
    const base = asaasBase(secret);
    const links = await call(`${base}/paymentLinks?limit=1`, { method: "GET", headers: asaasHeaders(secret) });
    if (!links.ok) return refused(links.status, links.error);
    const info = await call(`${base}/myAccount/commercialInfo`, { method: "GET", headers: asaasHeaders(secret) });
    const label = info.ok ? text(info.body.companyName) || text(info.body.name) || text(info.body.email) : "";
    return { ok: true, data: { label: label || "Conta Asaas", live: !secret.includes("_hmlg_") } };
  }

  let last: Call = { ok: false, status: 0, error: "Não deu para falar com a Pagar.me." };
  for (const base of pagarmeBases(secret)) {
    last = await call(`${base}/customers?size=1`, { method: "GET", headers: pagarmeHeaders(secret) });
    if (last.ok) return { ok: true, data: { label: "Conta Pagar.me", live: !secret.startsWith("sk_test_") } };
  }
  return refused(last.status, last.ok ? "" : last.error);
}

async function generateWith(provider: PaymentProvider, secret: string, input: GeneratePaymentInput, reference: string, organizationId: string): Promise<Result<Omit<GeneratedPayment, "reference">>> {
  /* O aviso do Mercado Pago volta para a rota da casa, com a equipe; o pagamento é relido na API antes de valer. */
  const notificationUrl = `${siteConfig.url}/api/recebimentos/mercadopago?equipe=${organizationId}`;
  const fail = (error: string) => ({ ok: false as const, error: `${paymentProviders[provider].label}: ${error}` });

  if (provider === "stripe") {
    const price = await call("https://api.stripe.com/v1/prices", { method: "POST", headers: stripeHeaders(secret), body: form({ currency: "brl", unit_amount: String(input.amount), "product_data[name]": input.title }) });
    if (!price.ok) return fail(price.error);
    const link = await call("https://api.stripe.com/v1/payment_links", {
      method: "POST",
      headers: stripeHeaders(secret),
      body: form({ "line_items[0][price]": text(price.body.id), "line_items[0][quantity]": "1", "metadata[referencia]": reference }),
    });
    if (!link.ok) return fail(link.error);
    return { ok: true, data: { provider, externalId: text(link.body.id), url: text(link.body.url) || null, code: null } };
  }

  if (provider === "mercadopago") {
    if (input.kind === "pix") {
      if (!input.payerEmail) return fail("o Pix do Mercado Pago pede o e-mail de quem paga.");
      const payment = await call("https://api.mercadopago.com/v1/payments", {
        method: "POST",
        headers: { ...mercadoHeaders(secret), "X-Idempotency-Key": reference },
        body: JSON.stringify({
          transaction_amount: reais(input.amount),
          description: input.title,
          payment_method_id: "pix",
          installments: 1,
          external_reference: reference,
          notification_url: notificationUrl,
          payer: { email: input.payerEmail, ...(input.payerName ? { first_name: input.payerName.split(" ")[0] } : {}) },
        }),
      });
      if (!payment.ok) return fail(payment.error);
      const data = record(record(payment.body.point_of_interaction).transaction_data);
      const code = text(data.qr_code).trim();
      if (!isPixCode(code)) return fail("o pagamento foi criado, mas não veio o código do Pix. Confira se a conta tem chave Pix cadastrada.");
      return { ok: true, data: { provider, externalId: String(payment.body.id ?? ""), url: text(data.ticket_url) || null, code } };
    }
    const preference = await call("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: mercadoHeaders(secret),
      body: JSON.stringify({ items: [{ id: reference, title: input.title, quantity: 1, unit_price: reais(input.amount), currency_id: "BRL" }], external_reference: reference, notification_url: notificationUrl }),
    });
    if (!preference.ok) return fail(preference.error);
    return { ok: true, data: { provider, externalId: text(preference.body.id), url: text(preference.body.init_point) || null, code: null } };
  }

  if (provider === "asaas") {
    const link = await call(`${asaasBase(secret)}/paymentLinks`, {
      method: "POST",
      headers: asaasHeaders(secret),
      body: JSON.stringify({ name: input.title, billingType: "UNDEFINED", chargeType: "DETACHED", value: reais(input.amount), dueDateLimitDays: 3, externalReference: reference }),
    });
    if (!link.ok) return fail(link.error);
    return { ok: true, data: { provider, externalId: text(link.body.id), url: text(link.body.url) || null, code: null } };
  }

  let last: Call = { ok: false, status: 0, error: "Não deu para falar com a Pagar.me." };
  for (const base of pagarmeBases(secret)) {
    last = await call(`${base}/paymentlinks`, {
      method: "POST",
      headers: pagarmeHeaders(secret),
      body: JSON.stringify({
        name: input.title,
        type: "order",
        payment_settings: {
          accepted_payment_methods: ["pix", "credit_card", "boleto"],
          credit_card_settings: { operation_type: "auth_and_capture" },
          boleto_settings: { due_in: 3 },
          pix_settings: { expires_in: 86_400 },
        },
        cart_settings: { items: [{ name: input.title, amount: input.amount, default_quantity: 1 }] },
      }),
    });
    if (last.ok) return { ok: true, data: { provider, externalId: text(last.body.id), url: text(last.body.url) || null, code: null } };
    if (last.status !== 401) break;
  }
  return fail(last.ok ? "não devolveu o link." : last.error);
}

/* ---------- O que a tela e a API chamam ---------- */

export async function listPaymentConnections(client: PaymentsClient, organizationId: string): Promise<PaymentConnectionView[]> {
  const { data } = await client.from("payment_connections").select("id, provider, account_label, live, created_at").eq("organization_id", organizationId).order("created_at");
  return (data ?? []).flatMap((row) => (isPaymentProvider(row.provider) ? [{ id: row.id, provider: row.provider, accountLabel: row.account_label, live: row.live, connectedAt: row.created_at }] : []));
}

/* Quem conecta e desconecta: dono ou admin, com a escrita liberada (o 2FA da equipe entra por `can_write`). Conferido
   pela sessão; a gravação vai pela chave de serviço, porque a tela não lê a cifra e o "insere ou troca" precisa ler a
   linha que já existe (2026-12-15: o dono recebia a recusa da RLS ao conectar o Mercado Pago). */
async function canManagePayments(client: PaymentsClient, organizationId: string): Promise<Result<null>> {
  const [{ data: writes }, { data: manager }] = await Promise.all([
    client.rpc("can_write", { p_organization_id: organizationId }),
    client.rpc("has_role", { p_organization_id: organizationId, p_roles: ["owner", "admin"] }),
  ]);
  if (!manager) return { ok: false, error: "Só quem é dono ou admin da equipe conecta uma conta de recebimento." };
  if (!writes) return { ok: false, error: "A equipe pede a verificação em duas etapas para mudar as integrações. Entre com o segundo fator e tente de novo." };
  return { ok: true, data: null };
}

/** Confere a chave no provedor e guarda cifrada. Conectar de novo o mesmo provedor troca a chave. */
export async function connectPaymentProvider(client: PaymentsClient, admin: PaymentsClient, organizationId: string, userId: string, input: ConnectPaymentInput): Promise<Result<PaymentConnectionView>> {
  const allowed = await canManagePayments(client, organizationId);
  if (!allowed.ok) return allowed;

  const inspected = await inspectKey(input.provider, input.secret);
  if (!inspected.ok) return inspected;

  const { error } = await admin.from("payment_connections").upsert(
    { organization_id: organizationId, provider: input.provider, account_label: inspected.data.label.slice(0, 120), live: inspected.data.live, secret_cipher: sealSecret(input.secret), connected_by: userId },
    { onConflict: "organization_id,provider" },
  );
  if (error) {
    console.error("conta de recebimento não foi guardada:", error.code, error.message);
    return { ok: false, error: "Não deu para guardar a conta. Tente de novo em instantes." };
  }

  const saved = (await listPaymentConnections(client, organizationId)).find((entry) => entry.provider === input.provider);
  return saved ? { ok: true, data: saved } : { ok: false, error: "A conta foi conferida, mas não apareceu na lista. Atualize a página." };
}

export async function disconnectPaymentProvider(client: PaymentsClient, admin: PaymentsClient, organizationId: string, provider: PaymentProvider): Promise<Result<null>> {
  const allowed = await canManagePayments(client, organizationId);
  if (!allowed.ok) return allowed;
  const { error } = await admin.from("payment_connections").delete().eq("organization_id", organizationId).eq("provider", provider);
  if (error) return { ok: false, error: "Não deu para desconectar. Tente de novo em instantes." };
  return { ok: true, data: null };
}

/**
 * Gera o link de pagamento ou o Pix na conta conectada. A chave é lida pela chave de serviço (a tela nunca a vê), e
 * a equipe é a da sessão, conferida por quem chama.
 */
export async function generatePayment(admin: PaymentsClient, organizationId: string, input: GeneratePaymentInput): Promise<Result<GeneratedPayment>> {
  const meta = paymentProviders[input.provider];
  if (!meta.makes[input.kind]) return { ok: false, error: `${providerName(input.provider, true)} gera link de pagamento; o Pix vai dentro do link.` };

  const { data } = await admin.from("payment_connections").select("secret_cipher").eq("organization_id", organizationId).eq("provider", input.provider).maybeSingle();
  if (!data) return { ok: false, error: `A conta ${ofProvider(input.provider)} não está conectada. Conecte em Configurações, Recebimentos.` };
  const secret = openSecret(data.secret_cipher);
  /* A chave é cifrada com o segredo do servidor: conectada na produção, não abre no ambiente local, e vice-versa. */
  if (!secret) return { ok: false, error: `A chave ${ofProvider(input.provider)} foi conectada em outro ambiente (produção ou local). Conecte a conta de novo aqui, em Configurações, Recebimentos.` };

  const reference = `spc${Date.now().toString(36)}${crypto.randomUUID().slice(0, 8)}`;
  const generated = await generateWith(input.provider, secret, input, reference, organizationId);
  return generated.ok ? { ok: true, data: { ...generated.data, reference } } : generated;
}
