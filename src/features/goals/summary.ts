/**
 * As metas do mês da equipe (2026-12-10), no lugar dos pontos e do desafio diário do painel: o alvo de cada
 * métrica é gravado, e o que já foi feito sai do financeiro, dos clientes e dos orçamentos do mês em curso.
 */
export const goalMetricValues = ["revenue", "newClients", "approvedQuotes"] as const;

export type GoalMetric = (typeof goalMetricValues)[number];

/** O alvo de cada métrica; zero é métrica sem meta. Faturamento em centavos. */
export type GoalTargets = Record<GoalMetric, number>;

export type Goal = {
  metric: GoalMetric;
  target: number;
  /** O que já foi feito no mês, na mesma unidade do alvo. */
  current: number;
};

export type GoalsSummary = {
  /** O mês medido, `yyyy-MM`, no fuso da casa. */
  month: string;
  /** Dias que faltam para o mês acabar, contando hoje. */
  daysLeft: number;
  /** Só as métricas com meta, na ordem de `goalMetricValues`. */
  goals: Goal[];
  /** Todos os alvos, para a janela de ajuste abrir preenchida. */
  targets: GoalTargets;
  /** Dono e administrador ajustam as metas; o resto da equipe acompanha. */
  canEdit: boolean;
};

export const goalMetrics: Record<GoalMetric, { label: string; hint: string; money?: boolean }> = {
  revenue: { label: "Faturamento", hint: "Tudo o que entrou no caixa no mês", money: true },
  newClients: { label: "Novos clientes", hint: "Clientes cadastrados no mês" },
  approvedQuotes: { label: "Orçamentos aprovados", hint: "Aprovados pelo cliente no mês" },
};

export const EMPTY_TARGETS: GoalTargets = { revenue: 0, newClients: 0, approvedQuotes: 0 };

/** De 0 a 1: passar da meta não conta mais que bater. */
export function goalRatio(goal: Goal) {
  return goal.target > 0 ? Math.min(1, goal.current / goal.target) : 0;
}

/** O avanço do mês, a média das metas: é o que o selo mostra. Sem meta nenhuma, zero. */
export function overallRatio(goals: Goal[]) {
  if (goals.length === 0) return 0;
  return goals.reduce((sum, goal) => sum + goalRatio(goal), 0) / goals.length;
}

const monthFormat = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });

/** "2026-12" vira "dezembro". */
export function monthName(month: string) {
  return monthFormat.format(new Date(`${month}-15T12:00:00Z`));
}
