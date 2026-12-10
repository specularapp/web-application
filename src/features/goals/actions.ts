"use server";

import { firstIssue, guardAction, revalidateDomain } from "@/features/organizations/context";
import { cacheTags } from "@/lib/cache/tags";
import { saveGoalsSchema } from "./schemas";
import { saveGoals } from "./service";

export async function saveGoalsAction(input: unknown) {
  const guard = await guardAction("goals-save");
  if (!guard.ok) return { ok: false as const, error: guard.error };
  const parsed = saveGoalsSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, ...firstIssue(parsed.error) };
  const result = await saveGoals(guard.context.supabase, guard.context.organizationId, guard.context.user.id, parsed.data);
  if (!result.ok) return { ok: false as const, error: result.error };
  await revalidateDomain(guard.context.organizationId, [cacheTags.goals], ["/dashboard"]);
  return { ok: true as const, targets: result.data };
}
