import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dbMessage } from "@/lib/db/message";
import { houseDay } from "@/lib/utils/day";
import type { Database } from "@/types/database";
import type { SaveGoalsInput } from "./schemas";
import { EMPTY_TARGETS, goalMetricValues, paceOf, type GoalTargets, type GoalsSummary } from "./summary";

/**
 * As metas contra o banco. O alvo é uma linha por equipe em `organization_goals`, que só dono e administrador
 * escrevem (a RLS decide); o que já foi feito é `goals_progress`, que soma com a permissão de quem lê. Serve a
 * web, pela action, e o aplicativo, por `api/v1/metas` e pelo painel.
 */
export type GoalsClient = SupabaseClient<Database>;
export type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: string };

const READ_FAILED = "Não foi possível ler as metas agora. Tente de novo em instantes.";
const SAVE_FAILED = "Não foi possível salvar as metas. Tente de novo em instantes.";
const FORBIDDEN = "Só o dono e os administradores do time ajustam as metas.";

/** O mês em curso no fuso da casa: o primeiro dia, o primeiro do mês seguinte e quantos dias faltam. */
export function currentMonth(today = houseDay()) {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const day = Number(today.slice(8, 10));
  const pad = (value: number) => String(value).padStart(2, "0");
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  return {
    month: today.slice(0, 7),
    from: `${today.slice(0, 7)}-01`,
    to: month === 12 ? `${year + 1}-01-01` : `${year}-${pad(month + 1)}-01`,
    daysLeft: daysInMonth - day + 1,
    daysInMonth,
  };
}

const toTargets = (row: { revenue: number; new_clients: number; approved_quotes: number } | null): GoalTargets =>
  row ? { revenue: row.revenue, newClients: row.new_clients, approvedQuotes: row.approved_quotes } : EMPTY_TARGETS;

/** Dono e administrador ajustam; para o aplicativo, que não tem o contexto da web com o papel pronto. */
export async function canEditGoals(client: GoalsClient, organizationId: string, userId: string) {
  const { data } = await client.from("organization_members").select("role").eq("organization_id", organizationId).eq("user_id", userId).maybeSingle();
  return data?.role === "owner" || data?.role === "admin";
}

export async function getGoalsSummary(client: GoalsClient, organizationId: string, canEdit: boolean): Promise<GoalsSummary> {
  const range = currentMonth();
  const [{ data: row, error }, { data: progress, error: progressError }] = await Promise.all([
    client.from("organization_goals").select("revenue, new_clients, approved_quotes").eq("organization_id", organizationId).maybeSingle(),
    client.rpc("goals_progress", { p_organization_id: organizationId, p_from: range.from, p_to: range.to }),
  ]);

  if (error || progressError) throw new Error(dbMessage(error ?? progressError, READ_FAILED));

  const targets = toTargets(row);
  const done = progress?.[0];
  const current: GoalTargets = {
    revenue: done?.revenue ?? 0,
    newClients: done?.new_clients ?? 0,
    approvedQuotes: done?.approved_quotes ?? 0,
  };

  const goals = goalMetricValues.filter((metric) => targets[metric] > 0).map((metric) => ({ metric, target: targets[metric], current: current[metric] }));

  return {
    month: range.month,
    daysLeft: range.daysLeft,
    goals,
    targets,
    canEdit,
    pace: paceOf(goals, range.daysLeft, range.daysInMonth),
  };
}

export async function saveGoals(client: GoalsClient, organizationId: string, userId: string, input: SaveGoalsInput): Promise<ServiceResult<GoalTargets>> {
  const { data, error } = await client
    .from("organization_goals")
    .upsert(
      { organization_id: organizationId, revenue: input.revenue, new_clients: input.newClients, approved_quotes: input.approvedQuotes, updated_by: userId },
      { onConflict: "organization_id" },
    )
    .select("revenue, new_clients, approved_quotes")
    .single();

  if (error) return { ok: false, error: error.code === "42501" ? FORBIDDEN : dbMessage(error, SAVE_FAILED) };
  return { ok: true, data: toTargets(data) };
}
