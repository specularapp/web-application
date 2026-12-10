import type { CSSProperties } from "react";
import { Progress } from "@/components/ui/progress";
import { Text } from "@/components/ui/text";
import type { GoalsSummary, PaceStatus } from "@/features/goals/summary";
import { compactMoney } from "@/lib/utils/format";
import styles from "./pace-block.module.css";

export type PaceBlockProps = { summary: GoalsSummary };

const labels: Record<PaceStatus, string> = {
  done: "Metas batidas",
  ahead: "Adiantado",
  onTrack: "No ritmo",
  behind: "Atrasado",
};

const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

// O par do bloco da equipe (2026-12-10, no lugar do desafio diário): o avanço das metas contra o pedaço do mês
// que já passou. Em cima, o veredito na cor do momento e o dia do mês na outra ponta; no meio, a barra das metas
// com a marca de hoje; embaixo, a frase que diz os dois números e, quando há meta de faturamento em aberto,
// quanto falta entrar por dia.
export function PaceBlock({ summary }: PaceBlockProps) {
  const { pace } = summary;

  if (!pace) {
    return (
      <div className={styles.block}>
        <Text variant="footnote" tone="secondary">
          Com as metas definidas, aqui aparece se o time está adiantado ou atrasado em relação ao mês.
        </Text>
      </div>
    );
  }

  const status = labels[pace.status];

  return (
    <div className={styles.block} data-status={pace.status}>
      <div className={styles.head}>
        <Text as="p" variant="headline" weight="semibold" className={styles.status}>
          {status}
        </Text>
        <Text as="span" variant="caption1" tone="secondary" numeric>
          Dia {pace.day} de {pace.daysInMonth}
        </Text>
      </div>

      <div className={styles.track} style={{ "--elapsed": pace.elapsed } as CSSProperties}>
        <Progress value={pace.progress * 100} max={100} variant="bar" size="sm" tone={pace.status === "behind" ? "warning" : pace.status === "onTrack" ? "accent" : "success"} aria-label="Avanço das metas do mês" />
        <span className={styles.today} aria-hidden="true" />
      </div>

      <Text variant="footnote" tone="secondary" className={styles.note}>
        O mês passou {percent(pace.elapsed)} e as metas estão em {percent(pace.progress)}.
        {pace.revenuePerDay !== null && ` Faltam ${compactMoney(pace.revenuePerDay)} por dia para o faturamento.`}
      </Text>
    </div>
  );
}
