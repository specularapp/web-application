"use server";

import { z } from "zod";
import { firstIssue, guardAction, revalidateDomain } from "@/features/organizations/context";
import { createFlowSchema, flowIdSchema, flowRunSchema, flowStatusSchema, saveFlowSchema } from "./flow-schemas";
import { createFlow, deleteFlows, duplicateFlow, publishFlow, recordFlowRun, saveFlow, setFlowStatus } from "./flow-service";
import type { FlowRecord, FlowRun } from "./types";

/**
 * As actions dos fluxos de conversa (2026-12-06): cada uma valida com zod, mesmo já validada na tela, e chama a
 * regra de `flow-service.ts`. A RLS decide o acesso.
 */
export type ActionError = { ok: false; error: string; field?: string };

const BASE = "/marketing/fluxos";

const author = (user: { id: string; fullName: string | null; email: string | null }) => ({ id: user.id, name: user.fullName || user.email || "Equipe" });

export async function createFlowAction(input: unknown): Promise<{ ok: true; id: string } | ActionError> {
  const guard = await guardAction("flow-create");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = createFlowSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const created = await createFlow(guard.context.supabase, guard.context.organizationId, author(guard.context.user), parsed.data.starter);
  if (!created.ok) return created;
  await revalidateDomain(guard.context.organizationId, [], [BASE]);
  return created;
}

export async function saveFlowAction(input: unknown): Promise<{ ok: true; unpublished: boolean; updatedAt: string } | ActionError> {
  const guard = await guardAction("flow-save");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = saveFlowSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return saveFlow(guard.context.supabase, guard.context.organizationId, parsed.data);
}

export async function publishFlowAction(input: unknown): Promise<{ ok: true; flow: FlowRecord } | ActionError> {
  const guard = await guardAction("flow-publish");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = flowIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await publishFlow(guard.context.supabase, guard.context.organizationId, parsed.data.id);
  if (result.ok) await revalidateDomain(guard.context.organizationId, [], [BASE]);
  return result;
}

export async function setFlowStatusAction(input: unknown): Promise<{ ok: true } | ActionError> {
  const guard = await guardAction("flow-status");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = flowStatusSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await setFlowStatus(guard.context.supabase, guard.context.organizationId, parsed.data.id, parsed.data.status);
  if (result.ok) await revalidateDomain(guard.context.organizationId, [], [BASE]);
  return result;
}

export async function duplicateFlowAction(input: unknown): Promise<{ ok: true; id: string } | ActionError> {
  const guard = await guardAction("flow-duplicate");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = flowIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await duplicateFlow(guard.context.supabase, guard.context.organizationId, author(guard.context.user), parsed.data.id);
  if (result.ok) await revalidateDomain(guard.context.organizationId, [], [BASE]);
  return result;
}

export async function deleteFlowsAction(input: unknown): Promise<{ ok: true } | ActionError> {
  const guard = await guardAction("flow-delete");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = z.object({ ids: z.array(z.uuid()).min(1).max(100) }).safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await deleteFlows(guard.context.supabase, guard.context.organizationId, parsed.data.ids);
  if (result.ok) await revalidateDomain(guard.context.organizationId, [], [BASE]);
  return result;
}

/** Guarda a conversa do simulador como execução de teste do fluxo. */
export async function recordFlowRunAction(input: unknown): Promise<{ ok: true; run: FlowRun } | ActionError> {
  const guard = await guardAction("flow-run");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = flowRunSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return recordFlowRun(guard.context.supabase, guard.context.organizationId, author(guard.context.user), parsed.data);
}
