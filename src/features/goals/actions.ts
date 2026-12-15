"use server";

import { firstIssue, guardAction, revalidateDomain } from "@/features/organizations/context";
import { cacheTags } from "@/lib/cache/tags";
import { saveGoalsSchema, saveMemberGoalsSchema } from "./schemas";
import { getMemberGoals, saveGoals, saveMemberGoals } from "./service";
import type { MemberGoals } from "./summary";

/* Onde as metas aparecem: o painel, a página de metas e a tela de membros. */
const GOAL_PATHS = ["/dashboard", "/metas", "/configuracoes/equipe"];

export async function saveGoalsAction(input: unknown) {
  const guard = await guardAction("goals-save");
  if (!guard.ok) return { ok: false as const, error: guard.error };
  const parsed = saveGoalsSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, ...firstIssue(parsed.error) };
  const result = await saveGoals(guard.context.supabase, guard.context.organizationId, guard.context.user.id, parsed.data);
  if (!result.ok) return { ok: false as const, error: result.error };
  await revalidateDomain(guard.context.organizationId, [cacheTags.goals], GOAL_PATHS);
  return { ok: true as const, targets: result.data };
}

/** As metas dos colaboradores com o que cada um já fez no mês, para a janela de metas. */
export async function loadMemberGoalsAction(): Promise<({ ok: true } & MemberGoals) | { ok: false; error: string }> {
  const guard = await guardAction("goals-members-read");
  if (!guard.ok) return { ok: false, error: guard.error };
  try {
    return { ok: true, ...(await getMemberGoals(guard.context.supabase, guard.context.organizationId)) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Não foi possível ler as metas dos colaboradores." };
  }
}

export async function saveMemberGoalsAction(input: unknown) {
  const guard = await guardAction("goals-members-save");
  if (!guard.ok) return { ok: false as const, error: guard.error };
  const parsed = saveMemberGoalsSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, ...firstIssue(parsed.error) };
  const result = await saveMemberGoals(guard.context.supabase, guard.context.organizationId, guard.context.user.id, parsed.data);
  if (!result.ok) return { ok: false as const, error: result.error };
  await revalidateDomain(guard.context.organizationId, [cacheTags.goals], GOAL_PATHS);
  return { ok: true as const, saved: result.data.saved };
}
