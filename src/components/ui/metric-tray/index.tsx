import type { Route } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowDownRightIcon, ArrowUpRightIcon, SparkleIcon, type Icon } from "../icon";
import styles from "./metric-tray.module.css";

/*
 * A bandeja de métrica (2026-12-08, a pedido: "pegue do DNV o dashboard, traga o estilo das métricas e UI para cá"),
 * trazida do Dashboard do QG do FAST ERP: a bandeja cinza por fora, o cartão branco por dentro e o nome do bloco
 * numa aba que desce do topo, no meio. No hover a cor do bloco sobe por trás do cartão e pinta a aba. Dentro, sempre
 * a mesma leitura: o número grande com a ação ao lado, a comparação numa linha, o fio, um desenho pequeno (pontos,
 * barra em partes, riscas, colunas) e o pé com o resumo e o atalho. Sem interação própria: é CSS Module e serve a
 * qualquer painel. As laterais da aba são a curva em S da referência, desenhada num SVG pequeno de cada lado (a
 * pedido: "nesse recorte que tem em cima, o border-radius corretamente, igual tem na referência"): o preenchimento
 * leva a cor da bandeja e o traço continua o fio do cartão pela curva.
 */

const vars = (values: Record<string, string | number>) => values as CSSProperties;

export type TrayShape = "4" | "3" | "2" | "8-4" | "7-5" | "5-7";

/**
 * Uma fileira de bandejas: quatro, três ou duas iguais, ou duas em proporção. Quem decide quantas cabem lado a lado
 * é a largura da própria fileira (container query), não a da janela: com o menu aberto ou num painel estreito, elas
 * descem uma embaixo da outra em vez de espremer.
 */
export function TrayRow({ shape, children }: { shape: TrayShape; children: ReactNode }) {
  return (
    <div className={styles.rowBox}>
      <div className={styles.row} data-shape={shape}>
        {children}
      </div>
    </div>
  );
}

export type MetricTrayProps = {
  icon: Icon;
  label: string;
  /** A cor do bloco: o glifo da aba, o tom do hover e o padrão dos desenhos de dentro. */
  hue?: string;
  /** O que o número mede, em uma frase, no `title` da aba. */
  hint?: string;
  className?: string;
  children: ReactNode;
};

/** A lateral inclinada da aba: preenche com a cor da bandeja e risca o fio do cartão na curva. */
function TabFlank({ end = false }: { end?: boolean }) {
  return (
    <svg className={styles.flank} data-end={end || undefined} viewBox="0 0 20 29" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 0L0 0.5C8 0.5 10 28.5 20 28.5L20 0Z" className={styles.flankFill} />
      <path d="M0 0.5C8 0.5 10 28.5 20 28.5" className={styles.flankLine} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function MetricTray({ icon: Glyph, label, hue = "var(--color-label-secondary)", hint, className, children }: MetricTrayProps) {
  return (
    <article className={styles.tray} style={vars({ "--tray-hue": hue })} aria-label={label}>
      <div className={className ? `${styles.card} ${className}` : styles.card}>
        <header className={styles.tab} title={hint}>
          <TabFlank />
          <span className={styles.tabMiddle}>
            <Glyph aria-hidden="true" />
            <h2 className={styles.label}>{label}</h2>
          </span>
          <TabFlank end />
        </header>
        {children}
      </div>
    </article>
  );
}

/** O número principal do bloco, sempre no mesmo tamanho, com a ação à direita. `trend` põe a seta de subiu ou caiu ao lado, na cor do bloco. */
export function TrayValue({ children, unit, actions, tone, trend }: { children: ReactNode; unit?: string; actions?: ReactNode; tone?: "danger"; trend?: "up" | "down" }) {
  const Trend = trend === "down" ? ArrowDownRightIcon : ArrowUpRightIcon;
  return (
    <div className={styles.valueLine}>
      <strong className={styles.value} data-tone={tone}>
        {children}
        {unit && <span className={styles.unit}>{unit}</span>}
        {trend && <Trend className={styles.trend} role="img" aria-label={trend === "up" ? "Subiu" : "Caiu"} />}
      </strong>
      {actions && <span className={styles.valueActions}>{actions}</span>}
    </div>
  );
}

/** A linha de comparação, logo abaixo do número. */
export function TrayNote({ children }: { children: ReactNode }) {
  return <p className={styles.note}>{children}</p>;
}

/** Um trecho da comparação em verde (bom) ou vermelho (ruim): um valor com sinal, uma palavra. */
export function TrayMark({ good, children }: { good: boolean; children: ReactNode }) {
  return (
    <b className={styles.delta} data-good={good || undefined}>
      {children}
    </b>
  );
}

/** A variação em percentual com sinal. `good` inverte a leitura, como numa saída que caiu. */
export function TrayDelta({ fraction, good = fraction >= 0 }: { fraction: number; good?: boolean }) {
  return (
    <TrayMark good={good}>
      {fraction >= 0 ? "+" : "−"}
      {Math.round(Math.abs(fraction) * 100)}%
    </TrayMark>
  );
}

export function TrayDivider() {
  return <hr className={styles.divider} />;
}

/** O círculo com a seta que abre a página do assunto. */
export function TrayArrow({ href, label }: { href: Route; label: string }) {
  return (
    <Link href={href} className={styles.arrow} aria-label={label} title={label}>
      <ArrowUpRightIcon aria-hidden="true" />
    </Link>
  );
}

/** O pé do bloco: o resumo em uma linha e, quando há para onde ir, o atalho sublinhado. */
export function TrayFooter({ text, href, linkLabel = "Abrir" }: { text: string; href?: Route; linkLabel?: string }) {
  return (
    <footer className={styles.footer}>
      <SparkleIcon aria-hidden="true" />
      <span>{text}</span>
      {href && (
        <Link href={href} className={styles.link}>
          {linkLabel}
        </Link>
      )}
    </footer>
  );
}

/** Um rótulo pequeno com o valor embaixo e um desenho na ponta: a linha logo depois do fio. */
export function TrayFact({ label, value, children }: { label: string; value: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.fact}>
      <span className={styles.factCopy}>
        {label}
        <strong>{value}</strong>
      </span>
      {children}
    </div>
  );
}

/** Colunas de pontos, cada uma da altura do valor (de 0 a 1). */
export function DotMatrix({ values, hue = "var(--tray-hue)", rows = 6 }: { values: number[]; hue?: string; rows?: number }) {
  return (
    <span className={styles.matrix} style={vars({ "--hue": hue, "--rows": rows })} aria-hidden="true">
      {values.map((value, column) => (
        <span key={column} className={styles.matrixColumn}>
          {Array.from({ length: Math.max(1, Math.round(Math.min(1, Math.max(0, value)) * rows)) }, (_, row) => (
            <i key={row} />
          ))}
        </span>
      ))}
    </span>
  );
}

export type SegmentPart = { value: number; hue: string };

/** Barra horizontal em partes, com um vão entre elas. */
export function SegmentBar({ parts }: { parts: SegmentPart[] }) {
  return (
    <span className={styles.segments} aria-hidden="true">
      {parts.map((part, index) => (
        <span key={index} style={vars({ flexGrow: Math.max(part.value, 0.0001), "--hue": part.hue })} />
      ))}
    </span>
  );
}

/** Riscas verticais que enchem da esquerda para a direita, até a fração dada. */
export function Stripes({ fraction, hue = "var(--tray-hue)", total = 32 }: { fraction: number; hue?: string; total?: number }) {
  const filled = Math.round(Math.min(1, Math.max(0, fraction)) * total);
  return (
    <span className={styles.stripes} style={vars({ "--hue": hue })} aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <i key={index} data-on={index < filled || undefined} />
      ))}
    </span>
  );
}

export type TrayColumn = { id: string; label: string; share: number };

/** Colunas lado a lado, a largura na proporção de cada parte: o fio à esquerda, o nome com o percentual e a barra no pé. */
export function TrayColumns({ items }: { items: TrayColumn[] }) {
  return (
    <div className={styles.columns}>
      {items.map((item, index) => (
        <span key={item.id} className={styles.column} style={vars({ flexGrow: Math.max(item.share, 0.08), "--tone": `${[100, 50, 24][index] ?? 16}%` })}>
          <span>
            {item.label}
            <b>{Math.round(item.share * 100)}%</b>
          </span>
          <i aria-hidden="true" />
        </span>
      ))}
    </div>
  );
}

export type TrayLegendItem = { id: string; label: ReactNode; hue: string; value: ReactNode; detail?: ReactNode };

/** A lista de uma legenda: a bolinha, o nome, um detalhe e o valor na ponta. */
export function TrayLegend({ items }: { items: TrayLegendItem[] }) {
  return (
    <ul className={styles.legend}>
      {items.map((item) => (
        <li key={item.id} style={vars({ "--hue": item.hue })}>
          <i aria-hidden="true" />
          <span>{item.label}</span>
          <small>{item.detail}</small>
          <strong>{item.value}</strong>
        </li>
      ))}
    </ul>
  );
}

export type TrayBarItem = { id: string; label: ReactNode; share: number; value: ReactNode; hue?: string };

/** Um ranking: o nome com a bolinha, a barrinha em tom pastel na proporção e o valor na ponta. */
export function TrayBars({ items }: { items: TrayBarItem[] }) {
  return (
    <ol className={styles.bars}>
      {items.map((item) => (
        <li key={item.id} style={vars({ "--hue": item.hue ?? "var(--tray-hue)" })}>
          <span className={styles.barName}>
            <i aria-hidden="true" />
            <span>{item.label}</span>
          </span>
          <span className={styles.barTrack} aria-hidden="true">
            <i style={vars({ inlineSize: `${Math.max(2, Math.min(1, item.share) * 100)}%` })} />
          </span>
          <b>{item.value}</b>
        </li>
      ))}
    </ol>
  );
}

/** O aviso de bloco sem dado, no lugar do desenho. */
export function TrayEmpty({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>;
}

export { styles as metricTray };
