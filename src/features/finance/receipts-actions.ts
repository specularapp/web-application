"use server";

import { firstIssue, guardAction, revalidateDomain } from "@/features/organizations/context";
import { cacheTags } from "@/lib/cache/tags";
import { cancelReceipt, createReceipt } from "./receipts-service";
import { cancelReceiptSchema, createReceiptSchema } from "./schemas";

/*
 * As actions do recebimento por cliente (2026-12-09): zod de novo no servidor, a regra na função do banco e o cache
 * do financeiro e da venda derrubados juntos, porque o recebimento muda a parcela, a conta, a nota e o cliente.
 */

type Failure = { ok: false; error: string; field?: string };

const PATHS = ["/financeiro", "/financeiro/recebimentos", "/financeiro/a-receber", "/financeiro/movimentacoes", "/financeiro/contas", "/cobrancas", "/notas-fiscais", "/dashboard"];

export async function createReceiptAction(input: unknown): Promise<{ ok: true; data: { id: string } } | Failure> {
  const guard = await guardAction("finance-receipt");
  if (!guard.ok) return { ok: false, error: guard.error };

  const parsed = createReceiptSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const { supabase, organizationId } = guard.context;
  const result = await createReceipt(supabase, organizationId, parsed.data);
  if (!result.ok) return result;

  await revalidateDomain(organizationId, [cacheTags.finance, cacheTags.sales], PATHS);
  return result;
}

export async function cancelReceiptAction(input: unknown): Promise<{ ok: true } | Failure> {
  const guard = await guardAction("finance-receipt-cancel");
  if (!guard.ok) return { ok: false, error: guard.error };

  const parsed = cancelReceiptSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const { supabase, organizationId } = guard.context;
  const result = await cancelReceipt(supabase, organizationId, parsed.data.id, parsed.data.reason);
  if (!result.ok) return result;

  await revalidateDomain(organizationId, [cacheTags.finance, cacheTags.sales], PATHS);
  return { ok: true };
}
