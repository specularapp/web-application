import "server-only";
import { getOrganizationContext, requireOrganization } from "@/features/organizations/context";
import { cacheKey, cacheTtl, cached } from "@/lib/cache";
import { cacheTags } from "@/lib/cache/tags";
import { currentMonth, getGoalsSummary, getMemberGoals } from "./service";
import { EMPTY_COMMISSION, EMPTY_TARGETS, type GoalsSummary, type MemberGoals } from "./summary";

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
    /* "v2" (2026-12-14): o ritmo ganhou a projeção, e o resumo guardado antes dela não a tem. */
    cacheKey(organizationId, "goals:block:v2", month, canEdit),
    { organizationId, tags: [cacheTags.goals, cacheTags.finance, cacheTags.clients, cacheTags.quotes], ttl: cacheTtl.summary },
    () => getGoalsSummary(supabase, organizationId, canEdit),
  );
}

const NO_MEMBERS: MemberGoals = { members: [], commission: EMPTY_COMMISSION };

/**
 * A meta e o feito de cada colaborador no mês, para quem só mostra (o painel e a tela de membros). Sai do mesmo
 * cache das metas, que cai quando o financeiro, os clientes ou os orçamentos mudam. Falha de leitura não derruba a
 * tela que pediu: ela segue sem a coluna de meta.
 */
export async function getMemberGoalsBlock(): Promise<MemberGoals> {
  const context = await getOrganizationContext();
  if (!context) return NO_MEMBERS;
  const { supabase, organizationId } = context;
  try {
    return await cached(
      cacheKey(organizationId, "goals:members", currentMonth().month),
      { organizationId, tags: [cacheTags.goals, cacheTags.finance, cacheTags.clients, cacheTags.quotes, cacheTags.organization], ttl: cacheTtl.summary },
      () => getMemberGoals(supabase, organizationId),
    );
  } catch {
    return NO_MEMBERS;
  }
}

/** A página de metas: a meta da equipe no mês e a de cada colaborador, com o que cada um já fez. */
export async function getGoalsPage(): Promise<{ summary: GoalsSummary; team: MemberGoals }> {
  const { supabase, organizationId, role } = await requireOrganization("/metas");
  const [summary, team] = await Promise.all([getGoalsSummary(supabase, organizationId, role === "owner" || role === "admin"), getMemberGoals(supabase, organizationId)]);
  return { summary, team };
}
