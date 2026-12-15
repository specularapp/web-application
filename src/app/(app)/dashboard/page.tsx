import dynamic from "next/dynamic";
import { cookies } from "next/headers";
import { getClientsBlock } from "@/features/clients/queries";
import { DashboardScreen } from "@/features/dashboard/components/dashboard-screen";
import { LAYOUT_COOKIE, parseDashboardLayout } from "@/features/dashboard/layout";
import { parsePeriod, PERIOD_PARAM } from "@/features/dashboard/period";
import { getFinanceBlock } from "@/features/finance/queries";
import { recordDailyAccess } from "@/features/gamification/queries";
import { getGoalsBlock, getMemberGoalsBlock } from "@/features/goals/queries";
import { getOnboardingGate } from "@/features/onboarding/guard";
import { getOrganizationContext } from "@/features/organizations/context";
import { getTeamSummary } from "@/features/organizations/service";
import type { TeamSummary } from "@/features/organizations/summary";
import { getQuotesBlock } from "@/features/quotes/detail";
import { getTasksBlock } from "@/features/tasks/detail";
import { createMetadata } from "@/lib/metadata";
import { first } from "@/lib/utils/search-params";

/* A configuração inicial entra por importação dinâmica (varredura de peso de 2026-09-08): ela só
   aparece na primeira vez que a pessoa entra, mas o import estático punha no pacote de toda visita ao
   painel os quatro passos, o seletor de imagem e os elementos de cartão do Stripe. */
const OnboardingFlow = dynamic(() =>
  import("@/features/onboarding/components/onboarding-flow").then((module) => module.OnboardingFlow),
);

export const metadata = createMetadata({
  title: "Painel",
  description: "Metas do mês e visão geral de clientes, tarefas, orçamentos e finanças",
  path: "/dashboard",
});

const EMPTY_TEAM: TeamSummary = { members: [] };

/**
 * O painel é a única tela que abre sem time: é por cima dele que a configuração inicial aparece, e é nela
 * que o time nasce. Por isso o contexto aqui é opcional, e não exigido: exigir mandava quem acabou de se
 * cadastrar de volta para o próprio painel, sem fim, e a janela que criaria o time nunca chegava a desenhar.
 */
export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const [{ state, needsSetup, billing }, params, cookieStore, context] = await Promise.all([
    getOnboardingGate(),
    searchParams,
    cookies(),
    getOrganizationContext(),
  ]);

  const layout = parseDashboardLayout(cookieStore.get(LAYOUT_COOKIE)?.value);
  const period = parsePeriod(first(params[PERIOD_PARAM]));
  const { viewer } = state;

  /* Os blocos saem juntos: cada um é do domínio dele, e esperar um pelo outro faria o painel abrir no
     tempo da soma em vez de no tempo do mais lento. */
  const [finance, clients, tasks, teamSummary, quotes, goals, memberGoals] = await Promise.all([
    getFinanceBlock(),
    getClientsBlock(),
    getTasksBlock(),
    context ? getTeamSummary(context.supabase, context.organizationId) : EMPTY_TEAM,
    getQuotesBlock(),
    getGoalsBlock(),
    getMemberGoalsBlock(),
    recordDailyAccess(),
  ]);

  /* O bloco de equipe mostra o faturado e a meta de quem está em foco: os dois vêm das metas, pela pessoa. */
  const team = {
    ...teamSummary,
    members: teamSummary.members.map((member) => {
      const goal = memberGoals.members.find((entry) => entry.userId === member.id);
      return goal ? { ...member, goal: { revenue: goal.current.revenue, target: goal.targets.revenue } } : member;
    }),
  };

  return (
    <>
      <DashboardScreen
        user={{ name: viewer.name ?? viewer.email ?? "Você", email: viewer.email, avatarUrl: viewer.avatarUrl }}
        period={period}
        finance={finance}
        clients={clients}
        tasks={tasks}
        team={team}
        quotes={quotes}
        goals={goals}
        layout={layout}
      />

      {needsSetup && billing && (
        <OnboardingFlow
          team={state.team}
          members={state.members}
          invites={state.invites}
          currentUser={viewer}
          billing={billing}
        />
      )}
    </>
  );
}
