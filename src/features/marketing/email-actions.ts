"use server";

import { after } from "next/server";
import { refresh, revalidatePath } from "next/cache";
import { firstIssue, guardAction } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { campaignIdSchema, campaignIdsSchema, saveCampaignSchema, saveEmailTemplateSchema, scheduleCampaignSchema } from "./email-schemas";
import {
  cancelSchedules,
  deleteCampaigns,
  deleteEmailTemplate,
  deliverCampaign,
  duplicateCampaigns,
  saveCampaign,
  saveEmailTemplate,
  scheduleCampaign,
  startCampaign,
  type EmailResult,
} from "./email-service";

/*
 * As actions do e-mail marketing (2026-12-09): zod de novo no servidor, a RLS decidindo quem escreve e a entrega pelo
 * Resend só no servidor, depois da resposta, para a tela não esperar os lotes.
 */

type Failure = { ok: false; error: string; field?: string };
type Done<T = undefined> = { ok: true; data: T } | Failure;

function done() {
  revalidatePath("/marketing/email");
  refresh();
}

async function run<I, T>(
  operation: string,
  schema: { safeParse: (value: unknown) => { success: true; data: I } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } },
  input: unknown,
  work: (context: { supabase: Parameters<typeof saveCampaign>[0]; organizationId: string; userId: string }, data: I) => Promise<EmailResult<T>>,
  refreshAfter = true,
): Promise<Done<T>> {
  const guard = await guardAction(operation);
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const { supabase, organizationId, user } = guard.context;
  const result = await work({ supabase, organizationId, userId: user.id }, parsed.data);
  if (result.ok && refreshAfter) done();
  return result;
}

/** Salvar não refaz a tela: o editor segue aberto com o que a pessoa está escrevendo. */
export async function saveCampaignAction(input: unknown) {
  return run("email-save", saveCampaignSchema, input, ({ supabase, organizationId, userId }, data) => saveCampaign(supabase, organizationId, userId, data), false);
}

export async function scheduleCampaignAction(input: unknown) {
  return run("email-schedule", scheduleCampaignSchema, input, ({ supabase, organizationId, userId }, data) => scheduleCampaign(supabase, organizationId, userId, data.id, data.at));
}

export async function sendCampaignAction(input: unknown) {
  return run("email-send", campaignIdSchema, input, async ({ supabase, organizationId, userId }, data) => {
    const admin = createAdminClient();
    const started = await startCampaign(supabase, admin, organizationId, userId, data.id);
    if (started.ok) after(() => deliverCampaign(admin, data.id).catch((error) => console.error("campanha falhou:", error)));
    return started;
  });
}

export async function cancelSchedulesAction(input: unknown) {
  return run("email-unschedule", campaignIdsSchema, input, ({ supabase, organizationId, userId }, data) => cancelSchedules(supabase, organizationId, userId, data.ids));
}

export async function duplicateCampaignsAction(input: unknown) {
  return run("email-duplicate", campaignIdsSchema, input, ({ supabase, organizationId, userId }, data) => duplicateCampaigns(supabase, organizationId, userId, data.ids));
}

export async function deleteCampaignsAction(input: unknown) {
  return run("email-delete", campaignIdsSchema, input, ({ supabase, organizationId }, data) => deleteCampaigns(supabase, organizationId, data.ids));
}

export async function saveEmailTemplateAction(input: unknown) {
  return run("email-template", saveEmailTemplateSchema, input, ({ supabase, organizationId, userId }, data) => saveEmailTemplate(supabase, organizationId, userId, data));
}

export async function deleteEmailTemplateAction(input: unknown) {
  return run("email-template-delete", campaignIdSchema, input, ({ supabase, organizationId }, data) => deleteEmailTemplate(supabase, organizationId, data.id));
}
