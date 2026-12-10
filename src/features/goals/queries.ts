import "server-only";
import { getOrganizationContext } from "@/features/organizations/context";
import { cacheKey, cacheTtl, cached } from "@/lib/cache";
import { cacheTags } from "@/lib/cache/tags";
import { currentMonth, getGoalsSummary } from "./service";
import { EMPTY_TARGETS, type GoalsSummary } from "./summary";

/**
 * O bloco de metas do painel. O que já foi feito vem do financeiro, dos clientes e dos orçamentos, então a
 * escrita em qualquer um dos três derruba este cache junto com o da própria meta.
 */
export async function getGoalsBlock(): Promise<GoalsSummary> {
  const context = await getOrganizationContext();
  const { month, daysLeft } = currentMonth();
  if (!context) return { month, daysLeft, goals: [], targets: EMPTY_TARGETS, canEdit: false, pace: null };

  const { supabase, organizationId, role } = context;
  const canEdit = role === "owner" || role === "admin";

  return cached(
    cacheKey(organizationId, "goals:block", month, canEdit),
    { organizationId, tags: [cacheTags.goals, cacheTags.finance, cacheTags.clients, cacheTags.quotes], ttl: cacheTtl.summary },
    () => getGoalsSummary(supabase, organizationId, canEdit),
  );
}
