"use client";

import type { Route } from "next";
import { CaretLeftIcon, CaretRightIcon, type Icon } from "../icon";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { MetricTray, TrayArrow, TrayFooter, TrayNote, TrayValue } from "./index";
import styles from "./drawings.module.css";

/*
 * Os desenhos das bandejas de métrica, réplica dos do Dashboard do QG do FAST ERP (2026-12-08, a pedido: "quero os
 * gráficos igual os que tem lá, replique para cá com qualidade"; nasceram no fluxo de caixa e vieram para cá no mesmo
 * dia, quando o painel de Satisfação passou a usar os mesmos). De lá vieram, peça por peça: as linhas do bloco
 * "Semana" (`LinhasDeFaturamento`, com uma coluna por ponto, o eixo no pé, a bolinha com halo e o balão do ponto, com
 * a orelha, os números meio a meio e a lista com a barrinha pastel); o desenho de uma série (`DesenhoSerie`: cápsulas,
 * área que acende até o ponto escolhido com a guia tracejada, curva grossa com o ponto de halo e onda); as faixas que
 * trocam o número do bloco ao passar o ponteiro (`ZonasSerie`) e as setas de passar o período (`NavegarSerie`); e a
 * meia rosca fina dos custos, que se desenha ao entrar. SVG à mão, sem biblioteca; as cores vêm por variável de CSS.
 */

const vars = (values: Record<string, string | number>) => values as CSSProperties;

const round = (value: number) => Number(value.toFixed(2));

/**
 * Curva suave pelos pontos, que não passa deles (cúbica monótona). O original usa Catmull-Rom; com dado de caixa, que
 * tem pico e degrau, ela mergulharia abaixo do zero entre dois pontos, então aqui a curva é a mesma à vista, sem o mergulho.
 */
function smoothPath(points: [number, number][]) {
  const count = points.length;
  if (count === 0) return "";
  if (count === 1) return `M${round(points[0][0])} ${round(points[0][1])}`;
  const slopes = points.slice(0, -1).map(([x, y], index) => (points[index + 1][1] - y) / (points[index + 1][0] - x || 1));
  const tangents = points.map((_, index) => {
    if (index === 0) return slopes[0];
    if (index === count - 1) return slopes[count - 2];
    const [before, after] = [slopes[index - 1], slopes[index]];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  let path = `M${round(points[0][0])} ${round(points[0][1])}`;
  for (let index = 0; index < count - 1; index += 1) {
    const [x0, y0] = points[index];
    const [x1, y1] = points[index + 1];
    const third = (x1 - x0) / 3;
    path += `C${round(x0 + third)} ${round(y0 + tangents[index] * third)} ${round(x1 - third)} ${round(y1 - tangents[index + 1] * third)} ${round(x1)} ${round(y1)}`;
  }
  return path;
}

/* ---------- As linhas do período, com o balão do ponto ---------- */

/** Uma linha do gráfico. Ponto nulo é um trecho sem dado: a linha para e recomeça, em vez de despencar a zero. */
export type LineSeries = { id: string; label: string; hue: string; values: (number | null)[]; area?: boolean };

export type BalloonRow = { id: string; label: string; hue: string; share: number; value: string };

export type BalloonMetric = { id: string; label: string; hue: string; value: string };

export type FlowLinesProps = {
  /** O nome do gráfico para o leitor de tela. */
  label: string;
  /** O rótulo de cada ponto no eixo. */
  labels: string[];
  series: LineSeries[];
  format: (value: number) => string;
  /** O menor e o maior valor do eixo, para o que tem escala própria, como o NPS (de -100 a 100). Sem isso, de zero ao maior ponto. */
  domain?: [number, number];
  /** O que cada ponto diz por extenso, lido pelo leitor de tela. */
  describe: (index: number) => string;
  /** O topo do balão: o nome do ponto e o detalhe pequeno ao lado. */
  heading: (index: number) => { title: string; detail?: string };
  /** Os números do balão, meio a meio; sem isso, um por linha do gráfico. */
  metrics?: (index: number) => BalloonMetric[];
  /** A lista do balão, cada linha com a barrinha da parte dela. */
  rows?: (index: number) => BalloonRow[];
};

/** Com pontos demais os fios entre as colunas e as bolinhas viram ruído: acima disso ficam só a linha e o ponto em foco. */
const DENSE = 14;
const AXIS_LABELS = 8;

/** A orelha do balão, do lado do ponto: o mesmo traçado do original, num SVG pequeno em vez de recorte. */
function Ear() {
  return (
    <svg className={styles.ear} viewBox="0 0 9 14" aria-hidden="true">
      <path d="M0 0.6Q0 0 0.8 0L9 0L9 14Q7.6 6.2 0.4 1.3Q0 1 0 0.6Z" />
    </svg>
  );
}

export function FlowLines({ label, labels, series, format, domain, describe, heading, metrics, rows }: FlowLinesProps) {
  const [focus, setFocus] = useState<number | null>(null);
  const [last, setLast] = useState(0);
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const count = labels.length;
  if (count === 0) return null;

  const known = series.flatMap((entry) => entry.values).filter((value): value is number => value !== null);
  const [floor, ceiling] = domain ?? [0, Math.max(...known, 1) * 1.15];
  const x = (index: number) => ((index + 0.5) / count) * 100;
  // O ponto mais alto fica a 86% da altura, como lá, para a linha não encostar no topo.
  const y = (value: number) => 100 - ((Math.min(Math.max(value, floor), ceiling) - floor) / (ceiling - floor || 1)) * 86;
  const base = y(Math.max(floor, 0));
  const dense = count > DENSE;
  const step = Math.max(1, Math.ceil(count / AXIS_LABELS));
  const shown = Math.min(focus ?? last, count - 1);
  const head = heading(shown);
  const list = rows?.(shown) ?? [];
  const numbers = metrics?.(shown) ?? series.map((entry) => ({ id: entry.id, label: entry.label, hue: entry.hue, value: entry.values[shown] === null ? "Sem dado" : format(entry.values[shown] ?? 0) }));

  const point = (index: number | null) => {
    setFocus(index);
    if (index !== null) setLast(index);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const target = { ArrowLeft: Math.max(0, index - 1), ArrowRight: Math.min(count - 1, index + 1), Home: 0, End: count - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setActive(target);
    buttons.current[target]?.focus();
  };

  return (
    <div className={styles.chart} data-dense={dense || undefined} onPointerLeave={() => point(null)}>
      <div className={styles.columns} style={vars({ "--count": count })} role="group" aria-label={label}>
        {labels.map((text, index) => (
          <button
            key={index}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
            className={styles.column}
            data-focus={index === focus || undefined}
            tabIndex={index === Math.min(active, count - 1) ? 0 : -1}
            aria-label={describe(index)}
            onPointerEnter={() => point(index)}
            onFocus={() => (setActive(index), point(index))}
            onBlur={() => point(null)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {index % step === 0 && (
              <span className={styles.axis} data-edge={dense && index === 0 ? "start" : undefined}>
                {text}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className={styles.plane} aria-hidden="true">
        <svg className={styles.svg} viewBox="0 0 100 100" preserveAspectRatio="none">
          {series.map((entry) => {
            // Cada trecho contínuo vira uma curva; o ponto nulo separa os trechos.
            const stretches = entry.values.reduce<[number, number][][]>((list, value, index) => {
              if (value === null) return list.at(-1)?.length ? [...list, []] : list;
              const open = list.at(-1) ?? [];
              return [...list.slice(0, -1), [...open, [x(index), y(value)] as [number, number]]];
            }, [[]]);
            return (
              <g key={entry.id} style={vars({ "--hue": entry.hue })}>
                {stretches.map((points, part) => {
                  if (points.length === 0) return null;
                  const line = smoothPath(points);
                  return (
                    <g key={part}>
                      {entry.area && points.length > 1 && <path d={`${line}L${round(points.at(-1)![0])} ${round(base)}L${round(points[0][0])} ${round(base)}Z`} className={styles.area} />}
                      <path d={line} className={styles.line} vectorEffect="non-scaling-stroke" />
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>

        {base < 100 && <i className={styles.zero} style={vars({ top: `${base}%` })} />}
        {series.flatMap((entry) =>
          entry.values.map((value, index) =>
            value !== null && (!dense || index === focus) ? <i key={`${entry.id}-${index}`} className={styles.dot} data-focus={index === focus || undefined} style={vars({ left: `${x(index)}%`, top: `${y(value)}%`, "--hue": entry.hue })} /> : null,
          ),
        )}

        <div className={styles.balloon} data-on={focus !== null || undefined} data-side={shown > (count - 1) / 2 ? "left" : "right"} style={vars({ left: `${x(shown)}%` })}>
          <Ear />
          <header className={styles.balloonTop}>
            <strong>{head.title}</strong>
            {head.detail && <small>{head.detail}</small>}
          </header>
          <div className={styles.metrics} data-single={numbers.length === 1 || undefined}>
            {numbers.map((entry) => (
              <span key={entry.id} className={styles.metric} style={vars({ "--hue": entry.hue })}>
                <small>
                  <i />
                  {entry.label}
                </small>
                <b>{entry.value}</b>
              </span>
            ))}
          </div>
          {list.length > 0 && (
            <ul className={styles.balloonList}>
              {list.map((row) => (
                <li key={row.id} style={vars({ "--hue": row.hue })}>
                  <span className={styles.rowName}>
                    <i />
                    {row.label}
                  </span>
                  <span className={styles.rowBar}>
                    <i style={vars({ width: `${Math.max(0, Math.min(1, row.share)) * 100}%` })} />
                  </span>
                  <b>{row.value}</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- O desenho de uma série, com o ponto escolhido em destaque ---------- */

export type DrawingForm = "capsules" | "area" | "curve" | "wave";

/** Uma camada do desenho; com `from` e `to` (em % da largura), só aparece nesse trecho, e o recorte desliza. */
function Layer({ from, to, children }: { from?: number; to?: number; children: ReactNode }) {
  const clip = from !== undefined && to !== undefined ? vars({ clipPath: `polygon(${from}% -50%, ${to}% -50%, ${to}% 150%, ${from}% 150%)` }) : undefined;
  return (
    <svg className={styles.layer} style={clip} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {children}
    </svg>
  );
}

export type SeriesMark = { value: number; text: string; caption: string };

/**
 * Uma série num desenho só, com o ponto escolhido em destaque: cápsulas (a escolhida na cor cheia, com halo), área
 * que acende até o ponto com a guia tracejada, curva grossa que acende até ele com o ponto de halo, ou onda com o
 * trecho do ponto aceso. `mark` risca uma linha tracejada num valor, com o número em cima, como a meta do original;
 * `hues` dá uma cor a cada cápsula, para quando o ponto tem leitura própria (a faixa de uma nota).
 */
export function SeriesDrawing({ form, values, chosen, mark, hues }: { form: DrawingForm; values: number[]; chosen: number; mark?: SeriesMark; hues?: string[] }) {
  const total = values.length;
  if (total === 0) return null;
  const pick = Math.min(Math.max(chosen, 0), total - 1);
  const center = (index: number) => ((index + 0.5) / total) * 100;

  if (form === "capsules") {
    const ceiling = Math.max(...values, 0) * 1.08 || 1;
    return (
      <div className={styles.capsules} style={vars({ "--count": total })} data-compact={total > 10 || undefined} aria-hidden="true">
        {values.map((value, index) => (
          <span key={index} data-chosen={index === pick || undefined} style={hues?.[index] ? vars({ "--tray-hue": hues[index] }) : undefined}>
            {value > 0 && <i style={vars({ height: `${(value / ceiling) * 100}%` })} />}
          </span>
        ))}
      </div>
    );
  }

  const lowest = Math.min(...values, mark?.value ?? Infinity);
  const highest = Math.max(...values, mark?.value ?? -Infinity);
  const span = highest - lowest || Math.abs(highest) || 1;
  const [below, above] = form === "area" ? [0.9, 0.3] : form === "wave" ? [0.5, 0.3] : [0.35, 0.25];
  const [floor, ceiling] = [lowest - span * below, highest + span * above];
  const y = (value: number) => 100 - ((value - floor) / (ceiling - floor)) * 100;
  const points = values.map((value, index) => [center(index), y(value)] as [number, number]);
  const line = smoothPath([[0, points[0][1]], ...points, [100, points[total - 1][1]]]);
  const x = center(pick);
  const spot = vars({ left: `${x}%`, top: `${y(values[pick])}%` });
  const markLine = mark && (
    <span className={styles.mark} style={vars({ top: `${y(mark.value)}%` })}>
      <b>{mark.text}</b>
      {mark.caption}
    </span>
  );

  if (form === "area") {
    const area = `${line}L100 100L0 100Z`;
    return (
      <>
        {markLine}
        <Layer>
          <path d={area} className={styles.areaWeak} />
          <path d={line} className={styles.lineWeak} vectorEffect="non-scaling-stroke" />
        </Layer>
        <Layer from={-5} to={x}>
          <path d={area} className={styles.areaStrong} />
          <path d={line} className={styles.lineStrong} vectorEffect="non-scaling-stroke" />
        </Layer>
        <i className={styles.guide} style={spot} />
        <i className={styles.spotSmall} style={spot} />
      </>
    );
  }

  const wave = form === "wave";
  return (
    <>
      {markLine}
      <Layer>
        <path d={line} className={wave ? styles.waveWeak : styles.curveWeak} vectorEffect="non-scaling-stroke" />
      </Layer>
      <Layer from={wave ? x - 100 / total : -5} to={wave ? x + 100 / total : x}>
        <path d={line} className={wave ? styles.waveStrong : styles.curveStrong} vectorEffect="non-scaling-stroke" />
      </Layer>
      <i className={wave ? styles.spotMedium : styles.spotLarge} style={spot} />
    </>
  );
}

/** O palco de um desenho de série: a altura fixa e as faixas por cima. */
export function SeriesStage({ form, children }: { form: DrawingForm; children: ReactNode }) {
  return (
    <div className={styles.drawing} data-form={form}>
      {children}
    </div>
  );
}

type Choice = { current: number; onChange: (index: number) => void };

/**
 * Uma faixa por ponto por cima do desenho: o ponteiro (ou o foco) nela troca o número do bloco, sem clique. Com
 * `choice` as faixas também escolhem o ponto, e as setas do teclado andam por elas.
 */
export function SeriesZones({ labels, onHover, choice }: { labels: string[]; onHover: (index: number | null) => void; choice?: Choice }) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState(labels.length - 1);
  const roving = Math.min(choice ? choice.current : active, labels.length - 1);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const end = labels.length - 1;
    const target = { ArrowLeft: Math.max(0, index - 1), ArrowUp: Math.max(0, index - 1), ArrowRight: Math.min(end, index + 1), ArrowDown: Math.min(end, index + 1), Home: 0, End: end }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setActive(target);
    buttons.current[target]?.focus();
  };

  return (
    <div className={styles.zones} style={vars({ "--count": labels.length })} role="group" aria-label="Pontos do gráfico" data-selectable={choice ? "" : undefined} onPointerLeave={() => onHover(null)}>
      {labels.map((label, index) => (
        <button
          key={index}
          ref={(node) => {
            buttons.current[index] = node;
          }}
          type="button"
          aria-label={label}
          aria-pressed={choice ? choice.current === index : undefined}
          tabIndex={roving === index ? 0 : -1}
          onPointerEnter={() => onHover(index)}
          onFocus={() => (setActive(index), choice ? choice.onChange(index) : onHover(index))}
          onBlur={() => onHover(null)}
          onClick={choice ? () => choice.onChange(index) : undefined}
          onKeyDown={(event) => onKeyDown(event, index)}
        />
      ))}
    </div>
  );
}

/** As duas setas de passar o ponto, com o nome dele no meio. */
export function SeriesNav({ label, choice, total, previous, next }: { label: string; choice: Choice; total: number; previous: string; next: string }) {
  return (
    <div className={styles.nav}>
      <button type="button" className={styles.navButton} disabled={choice.current === 0} onClick={() => choice.onChange(choice.current - 1)} aria-label={previous}>
        <CaretLeftIcon aria-hidden="true" />
      </button>
      <span aria-live="polite" title={label}>
        {label}
      </span>
      <button type="button" className={styles.navButton} disabled={choice.current === total - 1} onClick={() => choice.onChange(choice.current + 1)} aria-label={next}>
        <CaretRightIcon aria-hidden="true" />
      </button>
    </div>
  );
}

export type SeriesTrayProps = {
  icon: Icon;
  label: string;
  hue: string;
  hint: string;
  form: DrawingForm;
  values: number[];
  /** O nome de cada ponto, por extenso: é o que o leitor de tela ouve e o que as setas mostram. */
  titles: string[];
  format: (value: number) => string;
  unit?: (value: number) => string;
  note: (index: number) => ReactNode;
  footer: string;
  href: Route;
  hrefLabel: string;
  mark?: SeriesMark;
  /** A cor de cada cápsula, quando cada ponto tem a sua. */
  hues?: string[];
  /** O rótulo curto de cada ponto, embaixo do desenho. */
  axis?: string[];
  /** O ponto mostrado enquanto ninguém passa o ponteiro; sem isso, o último. */
  initial?: number;
  /** Com as setas de passar o ponto, que também fica escolhido ao clicar numa faixa. */
  nav?: { previous: string; next: string };
};

/**
 * Um bloco de série, como os de tendência do QG: o número do ponto escolhido com a seta de subiu ou caiu, a
 * comparação, o desenho e, quando há, as setas de passar o ponto. O ponteiro numa faixa troca o número do bloco.
 */
export function SeriesTray({ icon, label, hue, hint, form, values, titles, format, unit, note, footer, href, hrefLabel, mark, hues, axis, initial, nav }: SeriesTrayProps) {
  const [hover, setHover] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const end = values.length - 1;
  const chosen = Math.min(picked ?? initial ?? end, end);
  const index = Math.min(hover ?? chosen, end);
  const value = values[index] ?? 0;
  const before = index > 0 ? values[index - 1] : null;
  const choice = { current: chosen, onChange: setPicked };

  return (
    <MetricTray icon={icon} label={label} hue={hues?.[index] ?? hue} hint={hint}>
      <TrayValue unit={unit?.(value)} trend={axis ? undefined : before === null || value >= before ? "up" : "down"} actions={<TrayArrow href={href} label={hrefLabel} />}>
        {format(value)}
      </TrayValue>
      <TrayNote>{note(index)}</TrayNote>
      <SeriesStage form={form}>
        <SeriesDrawing form={form} values={values} chosen={index} mark={mark} hues={hues} />
        <SeriesZones labels={values.map((item, position) => `${titles[position]}: ${format(item)}`)} onHover={setHover} choice={nav ? choice : undefined} />
      </SeriesStage>
      {axis && (
        <ol className={styles.seriesAxis} style={vars({ "--count": axis.length })} aria-hidden="true">
          {axis.map((text, position) => (
            <li key={position} data-chosen={position === index || undefined}>
              {text}
            </li>
          ))}
        </ol>
      )}
      {nav && <SeriesNav label={titles[index]} choice={choice} total={values.length} previous={nav.previous} next={nav.next} />}
      <TrayFooter text={footer} />
    </MetricTray>
  );
}

/* ---------- A meia rosca ---------- */

export type ArcItem = { id: string; label: string; amount: number; hue: string };

const RADIUS = 88;
const CENTER = { x: 100, y: 96 };
/** Graus livres entre duas partes, já contando as pontas redondas do traço. */
const GAP = 7;

const arcPoint = (degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  return `${(CENTER.x - RADIUS * Math.cos(angle)).toFixed(2)} ${(CENTER.y - RADIUS * Math.sin(angle)).toFixed(2)}`;
};

/** O arco de `from` a `to` graus, contados da esquerda (0) para a direita (180) por cima. */
const arcPath = (from: number, to: number) => `M${arcPoint(from)}A${RADIUS} ${RADIUS} 0 0 1 ${arcPoint(to)}`;

/**
 * A meia rosca fina dos custos: cada parte num traço de ponta redonda que se desenha ao entrar, uma depois da outra,
 * o percentual no meio e a lista ao lado. Passar o ponteiro ou o foco numa parte (ou na linha dela) apaga as outras e
 * avisa quem chama, que troca o número grande do bloco.
 */
export function HalfDonut({ items, focus, onFocus, format, caption, lead }: { items: ArcItem[]; focus: number | null; onFocus: (index: number | null) => void; format: (value: number) => string; caption: string; lead: number }) {
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const share = (amount: number) => (total > 0 ? Math.round((amount / total) * 100) : 0);
  const chosen = focus === null ? null : (items[focus] ?? null);

  const arcs = items.reduce<{ path: string; end: number }[]>((list, item) => {
    const start = list.at(-1)?.end ?? 0;
    const angle = total > 0 ? (item.amount / total) * 180 : 0;
    const pad = Math.min(GAP / 2, angle / 2.5);
    return [...list, { path: arcPath(start + pad, start + angle - pad), end: start + angle }];
  }, []);

  return (
    <div className={styles.donutBox}>
      <div className={styles.donut} data-focus={focus !== null || undefined} onPointerLeave={() => onFocus(null)}>
        <div className={styles.donutChart}>
          <svg viewBox="0 0 200 104" aria-hidden="true">
            {arcs.map((arc, index) => (
              <path key={`part-${items[index].id}`} d={arc.path} pathLength={1} className={styles.donutPart} data-focus={focus === index || undefined} style={vars({ "--hue": items[index].hue, "--delay": `${index * 110}ms` })} />
            ))}
            {arcs.map((arc, index) => (
              <path key={`hit-${items[index].id}`} d={arc.path} className={styles.donutHit} onPointerEnter={() => onFocus(index)} />
            ))}
          </svg>
          <span className={styles.donutCenter}>
            <b>{chosen ? share(chosen.amount) : lead}%</b>
            <small>{chosen ? chosen.label : caption}</small>
          </span>
        </div>

        <ul className={styles.donutList}>
          {items.map((item, index) => (
            <li key={item.id}>
              <button type="button" data-focus={focus === index || undefined} style={vars({ "--hue": item.hue })} onPointerEnter={() => onFocus(index)} onFocus={() => onFocus(index)} onBlur={() => onFocus(null)}>
                <i aria-hidden="true" />
                <span>{item.label}</span>
                <b>{format(item.amount)}</b>
                <small>{share(item.amount)}%</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
