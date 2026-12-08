import type { ReactNode } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { ArrowDownLeftIcon, ArrowUpRightIcon, CalendarCheckIcon, CalendarDotsIcon, ChartBarIcon, ChartDonutIcon, ChartLineUpIcon, ScalesIcon, StackIcon, TrendUpIcon, WalletIcon, WarningCircleIcon, type Icon } from "@/components/ui/icon";
import { MetricTray, TrayRow } from "@/components/ui/metric-tray";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./finance-skeletons.module.css";

/**
 * Os esqueletos das telas do financeiro que não são lista (2026-10-29, a pedido: "faça refletir o que será
 * exibido certinho em cada página"): o fluxo de caixa e as contas bancárias, no desenho de cada uma, dentro da
 * moldura e da barra do `PageSkeleton`.
 */

/** Uma bandeja de verdade, com a aba e o nome dela, e os blocos no lugar do número e da comparação. */
function TraySkeleton({ icon, label, value = "9rem", children }: { icon: Icon; label: string; value?: string; children?: ReactNode }) {
  return (
    <MetricTray icon={icon} label={label}>
      <Skeleton width={value} height="1.75rem" />
      <Skeleton width="70%" height="0.75rem" />
      {children}
    </MetricTray>
  );
}

const TOP: [Icon, string][] = [
  [ScalesIcon, "Resultado"],
  [ArrowDownLeftIcon, "Entradas"],
  [ArrowUpRightIcon, "Saídas"],
  [WalletIcon, "Saldo"],
];

const SERIES: [Icon, string][] = [
  [TrendUpIcon, "Projeção"],
  [StackIcon, "Acumulado"],
  [ChartBarIcon, "Lançamentos"],
];

const DUES: [Icon, string][] = [
  [WarningCircleIcon, "Atrasadas"],
  [CalendarCheckIcon, "A vencer"],
];

/** O fluxo de caixa: os controles, os quatro números, o movimento com o que vence, as três séries e as categorias com os vencimentos. */
export function CashFlowSkeleton() {
  return (
    <PageSkeleton label="Carregando o fluxo de caixa" toolbar={{ search: true, filter: true, outlines: 1, action: true }}>
      <div className={styles.flow}>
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
          <TraySkeleton icon={ChartLineUpIcon} label="Movimento">
            <Skeleton shape="rect" className={styles.plot} />
          </TraySkeleton>
          <TraySkeleton icon={CalendarDotsIcon} label="Próximos 30 dias" value="10rem">
            <Skeleton shape="rect" className={styles.rule} />
            {[0, 1].map((index) => (
              <div key={index} className={styles.gauge}>
                <Skeleton width="8rem" height="0.625rem" />
                <Skeleton width="6rem" height="0.875rem" />
                <Skeleton shape="rect" className={styles.stripes} />
              </div>
            ))}
          </TraySkeleton>
        </TrayRow>

        <TrayRow shape="3">
          {SERIES.map(([icon, label]) => (
            <TraySkeleton key={label} icon={icon} label={label}>
              <Skeleton shape="rect" className={styles.drawing} />
              <Skeleton width="55%" height="0.625rem" />
            </TraySkeleton>
          ))}
        </TrayRow>

        <TrayRow shape="3">
          <TraySkeleton icon={ChartDonutIcon} label="Categorias">
            <Skeleton shape="rect" className={styles.arc} />
            {[0, 1, 2].map((index) => (
              <div key={index} className={styles.line}>
                <Skeleton width={["9rem", "7rem", "8rem"][index]} height="0.75rem" />
                <span className={styles.spacer} />
                <Skeleton width="4rem" height="0.75rem" />
              </div>
            ))}
          </TraySkeleton>
          {DUES.map(([icon, label]) => (
            <TraySkeleton key={label} icon={icon} label={label} value="5rem">
              <Skeleton shape="rect" className={styles.rule} />
              {[0, 1, 2].map((row) => (
                <div key={row} className={styles.line}>
                  <Skeleton shape="circle" width="1.5rem" height="1.5rem" />
                  <Skeleton width={["9rem", "7rem", "8rem"][row]} height="0.75rem" />
                  <span className={styles.spacer} />
                  <Skeleton width="4rem" height="0.75rem" />
                </div>
              ))}
            </TraySkeleton>
          ))}
        </TrayRow>
      </div>
    </PageSkeleton>
  );
}

/** As contas bancárias: os cartões com a face no véu, o saldo e a curva, os detalhes e os dois botões. */
export function AccountsSkeleton() {
  return (
    <PageSkeleton label="Carregando as contas bancárias" toolbar={{ search: true, filter: true, view: true, outlines: 1, action: true }}>
      <div className={styles.accounts}>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={styles.account}>
            <div className={styles.face}>
              <div className={styles.line}>
                <Skeleton shape="rect" width="2.5rem" height="2.5rem" />
                <div className={styles.stack}>
                  <Skeleton width="7rem" height="0.875rem" />
                  <Skeleton width="4.5rem" height="0.625rem" />
                </div>
                <Skeleton shape="rect" width="1.5rem" height="1.5rem" />
              </div>
              <div className={styles.stack}>
                <Skeleton width="4.5rem" height="0.625rem" />
                <Skeleton width="10rem" height="1.75rem" />
              </div>
              <Skeleton shape="rect" className={styles.curve} />
            </div>
            <div className={styles.details}>
              <div className={styles.line}>
                <Skeleton shape="rect" className={styles.pill} width="6rem" />
                <Skeleton shape="rect" className={styles.pill} width="3.5rem" />
                <span className={styles.spacer} />
                <Skeleton width="6rem" height="0.6875rem" />
              </div>
              <div className={styles.halves}>
                {[0, 1].map((half) => (
                  <div key={half} className={styles.line}>
                    <Skeleton shape="rect" width="1.75rem" height="1.75rem" />
                    <div className={styles.stack}>
                      <Skeleton width="5.5rem" height="0.625rem" />
                      <Skeleton width="4.5rem" height="0.875rem" />
                    </div>
                  </div>
                ))}
              </div>
              <Skeleton shape="rect" className={styles.thin} />
            </div>
            <div className={styles.buttons}>
              <span className={styles.outline} />
              <span className={styles.outline} />
            </div>
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
