"use server";

import { headers } from "next/headers";
import { refresh, revalidatePath } from "next/cache";
import { firstIssue, guardAction } from "@/features/organizations/context";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/server";
import {
  createSendSchema,
  idSchema,
  openTreatmentSchema,
  saveRuleSchema,
  saveSurveySchema,
  submitResponseSchema,
  surveyStatusSchema,
  treatmentEventSchema,
  treatmentOwnerSchema,
  treatmentStatusSchema,
} from "./schemas";
import {
  addTreatmentEvent,
  cancelSend,
  createSend,
  deleteRule,
  deleteSurvey,
  duplicateSurvey,
  openTreatment,
  resendSend,
  saveRule,
  saveSurvey,
  sendLink,
  setRuleActive,
  setSurveyStatus,
  setTreatmentOwner,
  setTreatmentStatus,
  submitPublicResponse,
  type NpsResult,
} from "./service";
import type { NpsGroup } from "./types";

/*
 * As actions do NPS (2026-12-09): zod de novo no servidor, a regra no `service.ts`, a RLS decidindo quem escreve e a
 * entrega (Resend, WhatsApp) só pelo servidor. Cada escrita refaz as telas do NPS na mesma resposta.
 */

type Failure = { ok: false; error: string; field?: string };
type Done<T = undefined> = { ok: true; data: T } | Failure;

const PATHS = ["/nps/pesquisas", "/nps/respostas", "/nps/resultados", "/nps/tratativas", "/nps/disparos", "/nps/envios"];

function done() {
  for (const path of PATHS) revalidatePath(path);
  refresh();
}

async function run<I, T>(
  operation: string,
  schema: { safeParse: (value: unknown) => { success: true; data: I } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } },
  input: unknown,
  work: (context: { supabase: Parameters<typeof saveSurvey>[0]; organizationId: string; userId: string }, data: I) => Promise<NpsResult<T>>,
): Promise<Done<T>> {
  const guard = await guardAction(operation);
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const { supabase, organizationId, user } = guard.context;
  const result = await work({ supabase, organizationId, userId: user.id }, parsed.data);
  if (result.ok) done();
  return result;
}

export async function saveSurveyAction(input: unknown) {
  return run("nps-survey-save", saveSurveySchema, input, ({ supabase, organizationId, userId }, data) => saveSurvey(supabase, organizationId, userId, data));
}

export async function setSurveyStatusAction(input: unknown) {
  return run("nps-survey-status", surveyStatusSchema, input, ({ supabase, organizationId, userId }, data) => setSurveyStatus(supabase, organizationId, userId, data.id, data.status));
}

export async function duplicateSurveyAction(input: unknown) {
  return run("nps-survey-duplicate", idSchema, input, ({ supabase, organizationId, userId }, data) => duplicateSurvey(supabase, organizationId, userId, data.id));
}

export async function deleteSurveyAction(input: unknown) {
  return run("nps-survey-delete", idSchema, input, ({ supabase, organizationId }, data) => deleteSurvey(supabase, organizationId, data.id));
}

export async function saveRuleAction(input: unknown) {
  return run("nps-rule-save", saveRuleSchema, input, ({ supabase, organizationId, userId }, data) => saveRule(supabase, organizationId, userId, data));
}

export async function setRuleActiveAction(input: unknown) {
  return run("nps-rule-toggle", idSchema.extend({ active: saveRuleSchema.shape.active }), input, ({ supabase, organizationId }, data) => setRuleActive(supabase, organizationId, data.id, data.active));
}

export async function deleteRuleAction(input: unknown) {
  return run("nps-rule-delete", idSchema, input, ({ supabase, organizationId }, data) => deleteRule(supabase, organizationId, data.id));
}

export async function createSendAction(input: unknown) {
  return run("nps-send", createSendSchema, input, ({ supabase, organizationId, userId }, data) => createSend(supabase, createAdminClient(), organizationId, userId, data));
}

export async function cancelSendAction(input: unknown) {
  return run("nps-send-cancel", idSchema, input, ({ supabase, organizationId }, data) => cancelSend(supabase, organizationId, data.id));
}

export async function resendSendAction(input: unknown) {
  return run("nps-send-resend", idSchema, input, ({ supabase, organizationId }, data) => resendSend(supabase, createAdminClient(), organizationId, data.id));
}

/** O link pessoal de um envio, para copiar: não muda nada, então não refaz a tela. */
export async function sendLinkAction(input: unknown): Promise<Done<{ url: string }>> {
  const guard = await guardAction("nps-send-link");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return sendLink(guard.context.supabase, guard.context.organizationId, parsed.data.id);
}

export async function openTreatmentAction(input: unknown) {
  return run("nps-treatment-open", openTreatmentSchema, input, ({ supabase, organizationId, userId }, data) => openTreatment(supabase, organizationId, userId, data.responseId));
}

export async function addTreatmentEventAction(input: unknown) {
  return run("nps-treatment-event", treatmentEventSchema, input, ({ supabase, organizationId, userId }, data) => addTreatmentEvent(supabase, organizationId, userId, data.id, data.kind, data.text));
}

export async function setTreatmentStatusAction(input: unknown) {
  return run("nps-treatment-status", treatmentStatusSchema, input, ({ supabase, organizationId, userId }, data) => setTreatmentStatus(supabase, organizationId, userId, data.id, data.status, data.recovered));
}

export async function setTreatmentOwnerAction(input: unknown) {
  return run("nps-treatment-owner", treatmentOwnerSchema, input, ({ supabase, organizationId, userId }, data) => setTreatmentOwner(supabase, organizationId, userId, data.id, data.ownerId));
}

/** A resposta do cliente pela página pública: teto por link e por endereço, sem sessão. */
export async function submitSurveyResponseAction(token: string, input: unknown): Promise<Done<{ group: NpsGroup }>> {
  const parsed = submitResponseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const ip = clientIp(await headers());
  const limit = await checkRateLimit("publicForm", `nps:${token.slice(0, 12)}:${ip}`, crypto.randomUUID());
  if (!limit.allowed) return { ok: false, error: "Muitas tentativas. Aguarde alguns minutos." };
  const result = await submitPublicResponse(createAdminClient(), token, parsed.data);
  if (result.ok) for (const path of PATHS) revalidatePath(path);
  return result;
}
