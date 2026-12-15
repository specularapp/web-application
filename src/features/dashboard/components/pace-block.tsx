import type { CSSProperties } from "react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { ArrowDownRightIcon, CheckCircleIcon, GaugeIcon, TrendUpIcon, WarningIcon, type Icon } from "@/components/ui/icon";
import type { GoalsSummary, PaceStatus } from "@/features/goals/summary";
import { compactMoney } from "@/lib/utils/format";
import styles from "./pace-block.module.css";

export type PaceBlockProps = { summary: GoalsSummary };

/* Uma cor por estado, a mesma no selo, na barra das metas, na projeção e nos números: verde quando o mês fecha com
   a meta (batida ou adiantado), azul no ritmo, laranja atrasado e vermelho em risco. */
const verdicts: Record<PaceStatus, { label: string; tone: BadgeTone; icon: Icon }> = {
  done: { label: "Metas batidas", tone: "success", icon: CheckCircleIcon },
  ahead: { label: "Adiantado", tone: "success", icon: TrendUpIcon },
  onTrack: { label: "No ritmo", tone: "accent", icon: GaugeIcon },
  behind: { label: "Atrasado", tone: "warning", icon: ArrowDownRightIcon },
  atRisk: { label: "Em risco", tone: "danger", icon: WarningIcon },
};

const percent = (ratio: number) => (ratio >= 10 ? "+999%" : `${Math.round(ratio * 100)}%`);

/**
 * O par do bloco da equipe: o avanço das metas contra o pedaço do mês que já passou, com a projeção do fim do mês
 * (2026-12-14, a pedido: "coloque projeção dentro do ritmo do mês, e melhore a coloração"). Em cima, o veredito e o
 * dia do mês. No meio, duas barras: **Metas**, com o feito na cor do estado e, mais clara, até onde o ritmo de hoje
 * leva no fim do mês; e **Mês**, neutra, a régua do quanto já passou. Embaixo, três números: a projeção das metas,
 * o faturamento previsto e quanto falta faturar por dia.
 */
export function PaceBlock({ summary }: PaceBlockProps) {
  const { pace } = summary;

  if (!pace) {
    return (
      <div className={styles.block}>
        <p className={styles.empty}>Com as metas definidas, aqui aparece se o time está adiantado ou atrasado em relação ao mês, e onde ele fecha.</p>
      </div>
    );
  }

  const verdict = verdicts[pace.status];
  const Glyph = verdict.icon;
  const daysLeft = pace.daysInMonth - pace.day + 1;
  const projected = pace.status === "done" ? pace.progress : pace.projection;
  const style = { "--done": Math.min(1, pace.progress), "--projected": Math.min(1, projected), "--elapsed": Math.min(1, pace.elapsed) } as CSSProperties;

  return (
    <div className={styles.block} data-tone={verdict.tone} style={style}>
      <div className={styles.head}>
        <Badge tone={verdict.tone} size="sm" icon={<Glyph />}>
          {verdict.label}
        </Badge>
        <span className={styles.day}>
          Dia {pace.day} de {pace.daysInMonth}, {daysLeft === 1 ? "último dia" : `faltam ${daysLeft}`}
        </span>
      </div>

      <ul className={styles.bars} aria-label="Metas contra o mês">
        <li className={styles.bar}>
          <span className={styles.barLabel}>Metas</span>
          <span className={styles.barTrack} aria-hidden="true">
            <span className={styles.barProjection} />
            <span className={styles.barDone} />
          </span>
          <span className={styles.barValue}>{percent(pace.progress)}</span>
        </li>
        <li className={styles.bar}>
          <span className={styles.barLabel}>Mês</span>
          <span className={styles.barTrack} aria-hidden="true">
            <span className={styles.barElapsed} />
          </span>
          <span className={styles.barValue}>{percent(pace.elapsed)}</span>
        </li>
      </ul>

      <dl className={styles.facts}>
        <div className={styles.fact} title="Onde as metas chegam no fim do mês se o ritmo de hoje seguir">
          <dt>Projeção</dt>
          <dd data-toned>{percent(projected)}</dd>
        </div>
        <div
          className={styles.fact}
          title={
            pace.revenueProjection !== null && pace.revenueTarget !== null
              ? `No ritmo de hoje, ${compactMoney(pace.revenueProjection)} de faturamento no fim do mês, para uma meta de ${compactMoney(pace.revenueTarget)}`
              : "Sem meta de faturamento no mês"
          }
        >
          <dt>Previsto</dt>
          <dd data-toned={pace.revenueProjection !== null || undefined}>{pace.revenueProjection !== null ? compactMoney(pace.revenueProjection) : "Sem meta"}</dd>
        </div>
        <div className={styles.fact} title="Quanto precisa entrar por dia, até o fim do mês, para bater a meta de faturamento">
          <dt>Por dia</dt>
          <dd>{pace.revenuePerDay !== null ? compactMoney(pace.revenuePerDay) : pace.revenueTarget !== null ? "Batida" : "Sem meta"}</dd>
        </div>
      </dl>
    </div>
  );
}
