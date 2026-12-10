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
  /** Se o time está adiantado ou atrasado em relação ao mês; sem meta nenhuma, nulo. */
  pace: GoalsPace | null;
};

export type PaceStatus = "done" | "ahead" | "onTrack" | "behind";

export type GoalsPace = {
  status: PaceStatus;
  /** De 0 a 1: quanto do mês já passou, contando hoje inteiro. */
  elapsed: number;
  /** De 0 a 1: o avanço das metas, o mesmo do selo. */
  progress: number;
  /** O dia de hoje no mês e quantos dias o mês tem. */
  day: number;
  daysInMonth: number;
  /** Quanto falta faturar por dia até o fim do mês, em centavos; nulo sem meta de faturamento ou com ela batida. */
  revenuePerDay: number | null;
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

/**
 * O ritmo do mês (2026-12-10): o avanço das metas contra o pedaço do mês que já passou. Adiantado com cinco pontos
 * à frente do calendário, atrasado com dez atrás; a folga maior para trás é porque venda chega em degrau, e um dia
 * sem fechar nada no começo do mês não é atraso.
 */
export function paceOf(goals: Goal[], daysLeft: number, daysInMonth: number): GoalsPace | null {
  if (goals.length === 0) return null;

  const day = daysInMonth - daysLeft + 1;
  const elapsed = day / daysInMonth;
  const progress = overallRatio(goals);
  const status: PaceStatus = progress >= 1 ? "done" : progress - elapsed >= 0.05 ? "ahead" : elapsed - progress >= 0.1 ? "behind" : "onTrack";
  const revenue = goals.find((goal) => goal.metric === "revenue");
  const missing = revenue ? revenue.target - revenue.current : 0;

  return { status, elapsed, progress, day, daysInMonth, revenuePerDay: missing > 0 ? Math.ceil(missing / Math.max(1, daysLeft)) : null };
}
