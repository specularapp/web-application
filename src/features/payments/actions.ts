"use server";

import { firstIssue, guardAction, revalidateDomain } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import type { PaymentConnectionView } from "./providers";
import { connectPaymentSchema, generatePaymentSchema, paymentProviderSchema } from "./schemas";
import { reconcilePayments } from "./reconcile";
import { connectPaymentProvider, disconnectPaymentProvider, generatePayment, type GeneratedPayment } from "./service";

/* As cascas da tela de recebimentos e da conversa (2026-12-15): sessão, teto, zod e revalidação; a regra mora em
   `service.ts`, a mesma da rota `api/v1/integracoes/recebimentos`. */

type ActionError = { ok: false; error: string; field?: string };

const PATH = "/configuracoes/integracoes/recebimentos";

export async function connectPaymentAction(input: unknown): Promise<{ ok: true; connection: PaymentConnectionView } | ActionError> {
  const guard = await guardAction("payment-connect");
  if (!guard.ok) return guard;
  const parsed = connectPaymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const { supabase, organizationId, user } = guard.context;
  const saved = await connectPaymentProvider(supabase, createAdminClient(), organizationId, user.id, parsed.data);
  if (!saved.ok) return saved;
  await revalidateDomain(organizationId, [], [PATH], false);
  return { ok: true, connection: saved.data };
}

export async function disconnectPaymentAction(input: unknown): Promise<{ ok: true } | ActionError> {
  const guard = await guardAction("payment-disconnect");
  if (!guard.ok) return guard;
  const parsed = paymentProviderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const removed = await disconnectPaymentProvider(guard.context.supabase, createAdminClient(), guard.context.organizationId, parsed.data.provider);
  if (!removed.ok) return removed;
  await revalidateDomain(guard.context.organizationId, [], [PATH], false);
  return { ok: true };
}

export async function generatePaymentAction(input: unknown): Promise<{ ok: true; payment: GeneratedPayment } | ActionError> {
  const guard = await guardAction("payment-generate");
  if (!guard.ok) return guard;
  const parsed = generatePaymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  /* Quem só lê a equipe não cobra ninguém. */
  const { data: writes } = await guard.context.supabase.rpc("can_write", { p_organization_id: guard.context.organizationId });
  if (!writes) return { ok: false, error: "Seu acesso nesta equipe é só de leitura." };
  const generated = await generatePayment(createAdminClient(), guard.context.organizationId, parsed.data);
  return generated.ok ? { ok: true, payment: generated.data } : generated;
}

/** Atualiza e concilia os recebimentos pela sessão: baixa das contas a receber pagas e tarifa como despesa. */
export async function reconcilePaymentsAction(): Promise<{ ok: true; updated: number; reconciled: number } | ActionError> {
  const guard = await guardAction("payment-reconcile");
  if (!guard.ok) return guard;
  const { supabase, organizationId, user } = guard.context;
  const { data: writes } = await supabase.rpc("can_write", { p_organization_id: organizationId });
  if (!writes) return { ok: false, error: "Seu acesso nesta equipe é só de leitura." };
  const result = await reconcilePayments(supabase, createAdminClient(), organizationId, user.id);
  if (!result.ok) return result;
  if (result.data.reconciled > 0 || result.data.updated > 0) await revalidateDomain(organizationId, [], [PATH], false);
  return { ok: true, ...result.data };
}
