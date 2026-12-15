import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dbMessage } from "@/lib/db/message";
import { houseDay } from "@/lib/utils/day";
import type { Database } from "@/types/database";
import { listTeamMembers } from "@/features/organizations/service";
import type { SaveGoalsInput, SaveMemberGoalsInput } from "./schemas";
import type { Json } from "@/types/database";
import { EMPTY_COMMISSION, EMPTY_TARGETS, goalMetricValues, paceOf, type CommissionBase, type CommissionPlan, type GoalTargets, type GoalsSummary, type MemberGoals } from "./summary";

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

/* A regra de comissão como o banco a guarda: a base em texto, a porcentagem e os níveis em jsonb. O jsonb devolve
   o que estiver lá, então só entra nível com a forma certa. */
const baseOf = (value: string | null | undefined): CommissionBase => (value === "net_sales" ? "netSales" : "revenue");
const baseColumn = (base: CommissionBase) => (base === "netSales" ? "net_sales" : "revenue");

function tiersOf(value: Json | undefined) {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return [];
      const { from, rate } = item;
      return typeof from === "number" && typeof rate === "number" ? [{ from, rate }] : [];
    })
    .sort((a, b) => a.from - b.from);
}

const planOf = (row: { commission_base?: string | null; commission_rate?: number; commission_tiers?: Json } | null): CommissionPlan =>
  row ? { base: baseOf(row.commission_base), rate: row.commission_rate ?? 0, tiers: tiersOf(row.commission_tiers) } : EMPTY_COMMISSION;

const planColumns = (plan: CommissionPlan) => ({ commission_base: baseColumn(plan.base), commission_rate: plan.rate, commission_tiers: plan.tiers });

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
      {
        organization_id: organizationId,
        revenue: input.revenue,
        new_clients: input.newClients,
        approved_quotes: input.approvedQuotes,
        updated_by: userId,
        ...(input.commission ? planColumns(input.commission) : {}),
      },
      { onConflict: "organization_id" },
    )
    .select("revenue, new_clients, approved_quotes")
    .single();

  if (error) return { ok: false, error: error.code === "42501" ? FORBIDDEN : dbMessage(error, SAVE_FAILED) };
  return { ok: true, data: toTargets(data) };
}

/**
 * A meta de cada colaborador da equipe, com o que cada um já fez no mês, e as regras de comissão: a da equipe e a
 * própria de quem tem. A equipe vem de `team_members`, os alvos e as regras de `organization_goals` e
 * `organization_member_goals`, e o feito de `member_goals_progress` (o dinheiro vai para quem responde pela cobrança
 * ou para quem lançou, o cliente novo para quem cadastrou, o orçamento aprovado para quem responde por ele) e de
 * `member_sales_progress` (a venda líquida: os orçamentos aprovados de cada um, sem cortesia e sem desconto).
 */
export async function getMemberGoals(client: GoalsClient, organizationId: string): Promise<MemberGoals> {
  const range = currentMonth();
  const period = { p_organization_id: organizationId, p_from: range.from, p_to: range.to };
  const [members, { data: team }, { data: rows, error }, { data: progress, error: progressError }, { data: sales, error: salesError }] = await Promise.all([
    listTeamMembers(client, organizationId),
    client.from("organization_goals").select("*").eq("organization_id", organizationId).maybeSingle(),
    client.from("organization_member_goals").select("*").eq("organization_id", organizationId),
    client.rpc("member_goals_progress", period),
    client.rpc("member_sales_progress", period),
  ]);

  if (error || progressError || salesError) throw new Error(dbMessage(error ?? progressError ?? salesError, READ_FAILED));

  return {
    commission: planOf(team),
    members: members.map((member) => {
      const row = rows?.find((entry) => entry.user_id === member.userId) ?? null;
      const done = progress?.find((entry) => entry.user_id === member.userId);
      return {
        userId: member.userId,
        name: member.name || member.email || "Equipe",
        avatarUrl: member.avatarUrl,
        targets: toTargets(row),
        current: { revenue: done?.revenue ?? 0, newClients: done?.new_clients ?? 0, approvedQuotes: done?.approved_quotes ?? 0 },
        netSales: sales?.find((entry) => entry.user_id === member.userId)?.net_sales ?? 0,
        /* Base nula é "segue a equipe": a regra própria só existe quando a pessoa tem uma base escolhida. */
        commission: row?.commission_base ? planOf(row) : null,
      };
    }),
  };
}

/** Grava as metas dos colaboradores de uma vez. Só dono e administrador passam pela RLS; pessoa de fora da equipe é recusada pelo banco. */
export async function saveMemberGoals(client: GoalsClient, organizationId: string, userId: string, input: SaveMemberGoalsInput): Promise<ServiceResult<{ saved: number }>> {
  const { error } = await client.from("organization_member_goals").upsert(
    input.members.map((member) => ({
      organization_id: organizationId,
      user_id: member.userId,
      revenue: member.revenue,
      new_clients: member.newClients,
      approved_quotes: member.approvedQuotes,
      updated_by: userId,
      /* Ausente não mexe na regra; nula volta a pessoa para a regra da equipe. */
      ...(member.commission === undefined ? {} : member.commission === null ? { commission_base: null, commission_rate: 0, commission_tiers: [] } : planColumns(member.commission)),
    })),
    { onConflict: "organization_id,user_id" },
  );

  if (error) return { ok: false, error: error.code === "42501" ? FORBIDDEN : dbMessage(error, SAVE_FAILED) };
  return { ok: true, data: { saved: input.members.length } };
}
