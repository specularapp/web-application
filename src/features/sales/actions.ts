"use server";

import { firstIssue, guardAction, revalidateDomain } from "@/features/organizations/context";
import { cacheTags } from "@/lib/cache/tags";
import {
  createCreditNoteSchema,
  createDeliverySchema,
  createInvoiceSchema,
  idOnlySchema,
  orderStepSchema,
  quoteToOrderSchema,
  reasonSchema,
  reconcileInvoiceSchema,
  saveOrderSchema,
} from "./schemas";
import {
  cancelDelivery,
  cancelInvoice,
  changeOrder,
  createCreditNote,
  createDelivery,
  createInvoice,
  createOrderFromQuote,
  reconcileInvoice,
  rejectInvoice,
  saveOrder,
  type SalesResult,
} from "./service";

/*
 * As actions da venda (2026-12-09): zod de novo no servidor, a regra nas funções do banco e o cache da venda derrubado
 * a cada escrita, junto do financeiro, do catálogo e do cliente, que a venda também mexe.
 */

type Failure = { ok: false; error: string; field?: string };
type Done<T = undefined> = { ok: true; data: T } | Failure;

const SALES_PATHS = ["/pedidos", "/notas-fiscais", "/financeiro", "/financeiro/a-receber", "/financeiro/recebimentos", "/cobrancas", "/produtos", "/estoque", "/estoque/movimentacoes", "/dashboard"];

async function run<I, T>(operation: string, schema: { safeParse: (value: unknown) => { success: true; data: I } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }, input: unknown, work: (context: { supabase: Parameters<typeof saveOrder>[0]; organizationId: string }, data: I) => Promise<SalesResult<T>>): Promise<Done<T>> {
  const guard = await guardAction(operation);
  if (!guard.ok) return { ok: false, error: guard.error };

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const { supabase, organizationId } = guard.context;
  const result = await work({ supabase, organizationId }, parsed.data);
  if (!result.ok) return result;

  await revalidateDomain(organizationId, [cacheTags.sales], SALES_PATHS);
  return result;
}

export async function saveOrderAction(input: unknown) {
  return run("sales-order-save", saveOrderSchema, input, ({ supabase, organizationId }, data) => saveOrder(supabase, organizationId, data));
}

export async function orderFromQuoteAction(input: unknown) {
  return run("sales-order-quote", quoteToOrderSchema, input, ({ supabase, organizationId }, data) => createOrderFromQuote(supabase, organizationId, data.quoteId));
}

export async function orderStepAction(input: unknown) {
  return run("sales-order-step", orderStepSchema, input, ({ supabase, organizationId }, data) => changeOrder(supabase, organizationId, data));
}

export async function createDeliveryAction(input: unknown) {
  return run("sales-delivery", createDeliverySchema, input, ({ supabase, organizationId }, data) => createDelivery(supabase, organizationId, data));
}

export async function cancelDeliveryAction(input: unknown) {
  return run("sales-delivery-cancel", idOnlySchema, input, ({ supabase, organizationId }, data) => cancelDelivery(supabase, organizationId, data.id));
}

export async function createInvoiceAction(input: unknown) {
  return run("sales-invoice", createInvoiceSchema, input, ({ supabase, organizationId }, data) => createInvoice(supabase, organizationId, data));
}

export async function reconcileInvoiceAction(input: unknown) {
  return run("sales-invoice-reconcile", reconcileInvoiceSchema, input, ({ supabase, organizationId }, data) => reconcileInvoice(supabase, organizationId, data));
}

export async function rejectInvoiceAction(input: unknown) {
  return run("sales-invoice-reject", reasonSchema, input, ({ supabase, organizationId }, data) => rejectInvoice(supabase, organizationId, data.id, data.reason));
}

export async function cancelInvoiceAction(input: unknown) {
  return run("sales-invoice-cancel", reasonSchema, input, ({ supabase, organizationId }, data) => cancelInvoice(supabase, organizationId, data.id, data.reason));
}

export async function createCreditNoteAction(input: unknown) {
  return run("sales-credit-note", createCreditNoteSchema, input, ({ supabase, organizationId }, data) => createCreditNote(supabase, organizationId, data));
}
