import { CheckCircleIcon } from "@/components/ui/icon";
import { useId } from "react";
import { Progress } from "@/components/ui/progress";
import { Text } from "@/components/ui/text";
import { GoalSeal } from "@/features/goals/components/goal-seal";
import { GoalsButton } from "@/features/goals/components/goals-button";
import { goalMetrics, goalRatio, monthName, overallRatio, type Goal, type GoalsSummary } from "@/features/goals/summary";
import { roundedAuto } from "@/lib/corners";
import { compactMoney } from "@/lib/utils/format";
import styles from "./goals-block.module.css";

export type GoalsBlockProps = { summary: GoalsSummary };

const number = new Intl.NumberFormat("pt-BR");

const amount = (goal: Goal, value: number) => (goalMetrics[goal.metric].money ? compactMoney(value) : number.format(value));

/** A frase do avanço: o que o selo está dizendo, em palavras. */
function moodOf(ratio: number) {
  if (ratio >= 1) return "Selo conquistado";
  if (ratio >= 0.7) return "Quase lá";
  if (ratio >= 0.35) return "No ritmo";
  if (ratio > 0) return "Bom começo";
  return "Começando";
}

// O bloco alto que abre o painel (2026-12-10, no lugar dos pontos e das missões, a pedido): as metas do mês da
// equipe, para o time ver o negócio andar. As três partes e as medidas do bloco de conquistas que ele substituiu, a
// pedido de manter a altura de antes: em cima, meio a meio, o selo em 96px e os números (o avanço do mês grande, e
// quantas metas foram batidas e quantos dias faltam em duas colunas); no meio, o título com a frase do momento e a
// caixa de 120px com uma linha de 32px por meta; embaixo, na altura da antiga barra de arrastar, o ajuste das metas
// para quem administra, ou o aviso de quem define, para o resto do time.
export function GoalsBlock({ summary }: GoalsBlockProps) {
  const titleId = useId();
  const ratio = overallRatio(summary.goals);
  const reached = summary.goals.filter((goal) => goalRatio(goal) >= 1).length;
  const empty = summary.goals.length === 0;

  return (
    <section className={styles.block} aria-label="Metas do mês" {...roundedAuto({ clip: true })}>
      <div className={styles.top}>
        <div className={styles.art}>
          <GoalSeal progress={ratio} className={styles.seal} />
        </div>

        <div className={styles.numbers}>
          <p className={styles.total}>
            <Text as="span" variant="title1" weight="semibold" numeric>
              {Math.round(ratio * 100)}%
            </Text>
            <Text as="span" variant="subheadline" tone="secondary">
              do mês
            </Text>
          </p>
          <dl className={styles.facts}>
            <div className={styles.fact}>
              <dt>Batidas</dt>
              <dd>{empty ? "0" : `${reached} de ${summary.goals.length}`}</dd>
            </div>
            <div className={styles.fact}>
              <dt>Faltam</dt>
              <dd>{summary.daysLeft === 1 ? "Hoje" : `${summary.daysLeft} dias`}</dd>
            </div>
          </dl>
        </div>
      </div>

      <section className={styles.goals} aria-labelledby={titleId}>
        <div className={styles.goalsHead}>
          <Text as="h2" id={titleId} variant="caption1" weight="medium" tone="secondary">
            Metas de {monthName(summary.month)}
          </Text>
          <Text as="span" variant="caption1" tone="secondary" className={styles.mood} data-complete={ratio >= 1 || undefined}>
            {empty ? "Sem metas" : moodOf(ratio)}
          </Text>
        </div>

        {empty ? (
          <div className={styles.empty}>
            <Text variant="footnote" tone="secondary">
              Defina quanto o time quer faturar, quantos clientes novos e quantos orçamentos aprovados no mês. O selo ganha cor a
              cada avanço.
            </Text>
          </div>
        ) : (
          <ul className={styles.goalList}>
            {summary.goals.map((goal) => {
              const done = goalRatio(goal) >= 1;
              const { label } = goalMetrics[goal.metric];
              return (
                <li key={goal.metric} className={styles.goal} data-done={done || undefined}>
                  <div className={styles.goalRow}>
                    {done && <CheckCircleIcon weight="fill" className={styles.check} aria-hidden="true" />}
                    <Text as="span" variant="footnote" weight="medium" truncate className={styles.goalTitle}>
                      {label}
                    </Text>
                    <Text as="span" variant="caption1" tone="secondary" numeric className={styles.goalValue}>
                      {amount(goal, goal.current)} de {amount(goal, goal.target)}
                    </Text>
                  </div>
                  <Progress value={Math.min(goal.current, goal.target)} max={goal.target} variant="bar" size="xs" tone={done ? "success" : "accent"} aria-label={label} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {summary.canEdit ? (
        <GoalsButton summary={summary} />
      ) : (
        <p className={styles.note}>
          <Text as="span" variant="footnote" tone="secondary" truncate>
            As metas são definidas por quem administra o time
          </Text>
        </p>
      )}
    </section>
  );
}
