"use server";

import { refresh, revalidatePath } from "next/cache";
import { inboxAuthor } from "@/features/inbox/service";
import { firstIssue, guardAction } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { createBroadcastSchema, idSchemaInput, previewSegmentSchema, saveSegmentSchema, saveTemplateSchema } from "./schemas";
import { createBroadcast, deleteSegment, deleteTemplate, listBroadcastRecipients, previewSegment, saveSegment, saveTemplate, syncTemplates } from "./service";
import type { BroadcastRecipient, SegmentContact } from "./types";

/*
 * As actions do módulo do WhatsApp (2026-12-09): zod de novo no servidor, a regra no `service.ts`, a RLS decidindo
 * quem escreve e a Meta chamada só pelo servidor, com o token que a pessoa nunca vê.
 */

type Failure = { ok: false; error: string; field?: string };

const PATHS = ["/whatsapp", "/whatsapp/modelos", "/whatsapp/segmentos", "/whatsapp/transmissoes"];

function done() {
  for (const path of PATHS) revalidatePath(path);
  refresh();
}

export async function saveTemplateAction(input: unknown): Promise<{ ok: true; data: { id: string; status: string } } | Failure> {
  const guard = await guardAction("whatsapp-template");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = saveTemplateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const { supabase, organizationId, user } = guard.context;
  const result = await saveTemplate(supabase, createAdminClient(), organizationId, user.id, parsed.data);
  done();
  return result;
}

export async function syncTemplatesAction(): Promise<{ ok: true; data: { updated: number } } | Failure> {
  const guard = await guardAction("whatsapp-template-sync");
  if (!guard.ok) return { ok: false, error: guard.error };
  const result = await syncTemplates(guard.context.supabase, createAdminClient(), guard.context.organizationId);
  if (result.ok) done();
  return result;
}

export async function deleteTemplateAction(input: unknown): Promise<{ ok: true } | Failure> {
  const guard = await guardAction("whatsapp-template-delete");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = idSchemaInput.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await deleteTemplate(guard.context.supabase, createAdminClient(), guard.context.organizationId, parsed.data.id);
  if (!result.ok) return result;
  done();
  return { ok: true };
}

export async function saveSegmentAction(input: unknown): Promise<{ ok: true; data: { id: string } } | Failure> {
  const guard = await guardAction("whatsapp-segment");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = saveSegmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const { supabase, organizationId, user } = guard.context;
  const result = await saveSegment(supabase, organizationId, user.id, parsed.data);
  if (result.ok) done();
  return result;
}

export async function deleteSegmentAction(input: unknown): Promise<{ ok: true } | Failure> {
  const guard = await guardAction("whatsapp-segment-delete");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = idSchemaInput.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await deleteSegment(guard.context.supabase, guard.context.organizationId, parsed.data.id);
  if (!result.ok) return result;
  done();
  return { ok: true };
}

/** A contagem e uma amostra de quem a regra escolhe, ao vivo enquanto a pessoa monta o segmento. */
export async function previewSegmentAction(input: unknown): Promise<{ ok: true; data: { count: number; sample: SegmentContact[] } } | Failure> {
  const guard = await guardAction("whatsapp-segment-preview");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = previewSegmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return { ok: true, data: await previewSegment(guard.context.supabase, guard.context.organizationId, parsed.data.rules) };
}

export async function createBroadcastAction(input: unknown): Promise<{ ok: true; data: { id: string; total: number } } | Failure> {
  const guard = await guardAction("whatsapp-broadcast");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = createBroadcastSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const { supabase, organizationId, user } = guard.context;
  const author = await inboxAuthor(supabase, user.id);
  const result = await createBroadcast(supabase, createAdminClient(), organizationId, author, parsed.data);
  if (result.ok) done();
  return result;
}

export async function broadcastRecipientsAction(input: unknown): Promise<{ ok: true; data: BroadcastRecipient[] } | Failure> {
  const guard = await guardAction("whatsapp-broadcast-read");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = idSchemaInput.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return { ok: true, data: await listBroadcastRecipients(guard.context.supabase, guard.context.organizationId, parsed.data.id) };
}
