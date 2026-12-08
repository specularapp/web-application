import type { ReactNode } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { ChartBarIcon, ChartLineUpIcon, ChatCircleTextIcon, ChatTextIcon, GaugeIcon, LifebuoyIcon, ListChecksIcon, PaperPlaneTiltIcon, SquaresFourIcon, StarIcon, TagIcon, type Icon } from "@/components/ui/icon";
import { MetricTray, TrayRow } from "@/components/ui/metric-tray";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./results.module.css";

/** Uma bandeja de verdade, com a aba e o nome dela, e os blocos no lugar do número e da comparação. */
function TraySkeleton({ icon, label, value = "7rem", children }: { icon: Icon; label: string; value?: string; children?: ReactNode }) {
  return (
    <MetricTray icon={icon} label={label}>
      <Skeleton width={value} height="1.75rem" />
      <Skeleton width="70%" height="0.75rem" />
      {children}
    </MetricTray>
  );
}

const TOP: [Icon, string][] = [
  [GaugeIcon, "NPS"],
  [ChatTextIcon, "Respostas"],
  [PaperPlaneTiltIcon, "Taxa de resposta"],
  [LifebuoyIcon, "Tratativas"],
];

const RANKS: [Icon, string][] = [
  [SquaresFourIcon, "Serviços"],
  [StarIcon, "Aspectos"],
  [TagIcon, "Assuntos"],
];

const rows = (count: number, media = false) =>
  Array.from({ length: count }, (_, index) => (
    <div key={index} className={styles.line}>
      {media && <Skeleton shape="rect" width="2rem" height="2rem" />}
      <Skeleton width={["9rem", "7rem", "8rem", "6rem"][index % 4]} height="0.75rem" />
      <span className={styles.spacer} />
      <Skeleton width="3rem" height="0.75rem" />
    </div>
  ));

/** Os resultados do NPS na forma da tela: a barra, os quatro números, a evolução com a dispersão, os três rankings e as listas do pé. */
export function ResultsSkeleton() {
  return (
    <PageSkeleton label="Carregando os resultados do NPS" toolbar={{ search: true, filter: true }}>
      <div className={styles.content}>
        <TrayRow shape="4">
          {TOP.map(([icon, label]) => (
            <TraySkeleton key={label} icon={icon} label={label}>
              <Skeleton shape="rect" className={styles.rule} />
              <Skeleton shape="rect" className={styles.mini} />
              <Skeleton width="55%" height="0.625rem" />
            </TraySkeleton>
          ))}
        </TrayRow>

        <TrayRow shape="8-4">
          <TraySkeleton icon={ChartLineUpIcon} label="Evolução">
            <Skeleton shape="rect" className={styles.plot} />
          </TraySkeleton>
          <TraySkeleton icon={ChartBarIcon} label="Dispersão">
            <Skeleton shape="rect" className={styles.drawing} />
            <Skeleton width="55%" height="0.625rem" />
          </TraySkeleton>
        </TrayRow>

        <TrayRow shape="3">
          {RANKS.map(([icon, label]) => (
            <TraySkeleton key={label} icon={icon} label={label} value="5rem">
              <Skeleton shape="rect" className={styles.rule} />
              {rows(4)}
            </TraySkeleton>
          ))}
        </TrayRow>

        <TrayRow shape="8-4">
          <TraySkeleton icon={ChatCircleTextIcon} label="Últimas respostas">
            <Skeleton shape="rect" className={styles.rule} />
            {rows(4, true)}
          </TraySkeleton>
          <TraySkeleton icon={ListChecksIcon} label="Pesquisas" value="5rem">
            <Skeleton shape="rect" className={styles.rule} />
            {rows(3, true)}
          </TraySkeleton>
        </TrayRow>
      </div>
    </PageSkeleton>
  );
}
