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

export type PaceStatus = "done" | "ahead" | "onTrack" | "behind" | "atRisk";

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
  /** A projeção: onde as metas chegam no fim do mês se o ritmo de hoje seguir, de 0 em diante (1 é bater). */
  projection: number;
  /** O faturamento previsto para o fim do mês no ritmo de hoje e a meta dele, em centavos; nulos sem meta de faturamento. */
  revenueProjection: number | null;
  revenueTarget: number | null;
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
 * sem fechar nada no começo do mês não é atraso. Vinte e cinco pontos atrás é risco (2026-12-14). A projeção é o
 * ritmo de hoje levado até o fim do mês: o avanço dividido pelo pedaço do mês que passou.
 */
export function paceOf(goals: Goal[], daysLeft: number, daysInMonth: number): GoalsPace | null {
  if (goals.length === 0) return null;

  const day = daysInMonth - daysLeft + 1;
  const elapsed = day / daysInMonth;
  const progress = overallRatio(goals);
  const behind = elapsed - progress;
  const status: PaceStatus = progress >= 1 ? "done" : progress - elapsed >= 0.05 ? "ahead" : behind >= 0.25 ? "atRisk" : behind >= 0.1 ? "behind" : "onTrack";
  const revenue = goals.find((goal) => goal.metric === "revenue");
  const missing = revenue ? revenue.target - revenue.current : 0;

  return {
    status,
    elapsed,
    progress,
    day,
    daysInMonth,
    revenuePerDay: missing > 0 ? Math.ceil(missing / Math.max(1, daysLeft)) : null,
    projection: progress >= 1 ? progress : progress / elapsed,
    revenueProjection: revenue ? Math.round(revenue.current / elapsed) : null,
    revenueTarget: revenue ? revenue.target : null,
  };
}

/** Sobre o que a comissão é calculada: o dinheiro que entrou no mês ou a venda líquida do mês. */
export const commissionBaseValues = ["revenue", "netSales"] as const;
export type CommissionBase = (typeof commissionBaseValues)[number];

export const commissionBases: Record<CommissionBase, { label: string; hint: string }> = {
  revenue: { label: "Faturamento", hint: "O dinheiro que entrou no caixa no mês, de quem responde pela cobrança." },
  netSales: { label: "Venda líquida", hint: "Os orçamentos aprovados no mês, sem as cortesias e sem o desconto." },
};

/** Um nível da comissão: a partir deste valor no mês (em centavos), a porcentagem passa a ser esta. */
export type CommissionTier = { from: number; rate: number };

/**
 * A regra de comissão. As porcentagens são em centésimos de ponto percentual (550 é 5,50%), que é como o campo de
 * porcentagem da casa trabalha. `rate` vale enquanto nenhum nível foi atingido; atingido um nível, a porcentagem
 * dele vale para o valor inteiro do mês, e não só para o que passou dele.
 */
export type CommissionPlan = { base: CommissionBase; rate: number; tiers: CommissionTier[] };

export const MAX_COMMISSION_TIERS = 6;
export const EMPTY_COMMISSION: CommissionPlan = { base: "revenue", rate: 0, tiers: [] };

/** A comissão do mês por uma regra: sobre quanto foi, qual porcentagem valeu e quanto dá, em centavos. */
export function commissionOf(plan: CommissionPlan, amounts: { revenue: number; netSales: number }) {
  const amount = plan.base === "revenue" ? amounts.revenue : amounts.netSales;
  const reached = [...plan.tiers].sort((a, b) => b.from - a.from).find((tier) => amount >= tier.from);
  const rate = reached?.rate ?? plan.rate;
  return { amount, rate, value: Math.round((amount * rate) / 10_000), tier: reached ?? null };
}

/** `5,50%`, a partir dos centésimos de ponto percentual. */
export const rateLabel = (rate: number) => `${(rate / 100).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%`;

/** A meta de um colaborador: quem é, os alvos dele e o que ele já fez no mês. Zero no alvo é métrica sem meta. */
export type MemberGoal = {
  userId: string;
  name: string;
  avatarUrl: string | null;
  targets: GoalTargets;
  current: GoalTargets;
  /** A venda líquida dele no mês, em centavos: é sobre ela que a comissão por venda é calculada. */
  netSales: number;
  /** A regra de comissão própria; nula quando ele segue a da equipe. */
  commission: CommissionPlan | null;
};

/** O que a janela de metas lê dos colaboradores: cada um, e a regra de comissão da equipe. */
export type MemberGoals = { members: MemberGoal[]; commission: CommissionPlan };

/** Quanto da meta a pessoa já fez, de 0 a 1, na média das métricas que têm alvo; nulo quando ela não tem meta. */
export function memberRatio(member: Pick<MemberGoal, "targets" | "current">) {
  const goals = goalMetricValues.filter((metric) => member.targets[metric] > 0).map((metric) => ({ metric, target: member.targets[metric], current: member.current[metric] }));
  return goals.length === 0 ? null : overallRatio(goals);
}
