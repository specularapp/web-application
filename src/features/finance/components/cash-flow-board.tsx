"use client";

import {
  ArrowDownLeftIcon,
  ArrowCounterClockwiseIcon,
  ArrowUpRightIcon,
  BankIcon,
  CalendarBlankIcon,
  CalendarCheckIcon,
  CalendarDotsIcon,
  ChartBarIcon,
  ChartDonutIcon,
  ChartLineUpIcon,
  DownloadSimpleIcon,
  ScalesIcon,
  SlidersHorizontalIcon,
  StackIcon,
  TrendUpIcon,
  WalletIcon,
  WarningCircleIcon,
  type Icon,
} from "@/components/ui/icon";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type CSSProperties } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { PageToolbar, type PageToolbarFilterSection } from "@/components/layout/page-toolbar";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { FlowLines, HalfDonut, SeriesTray, type ArcItem } from "@/components/ui/metric-tray/drawings";
import { DotMatrix, MetricTray, SegmentBar, Stripes, TrayArrow, TrayColumns, TrayDelta, TrayDivider, TrayEmpty, TrayFact, TrayFooter, TrayLegend, TrayMark, TrayNote, TrayRow, TrayValue } from "@/components/ui/metric-tray";
import { formatMoney } from "@/lib/utils/format";
import { cashFlowReport, cashPeriods, changeOf, PROJECTION_DAYS, type CashPeriod, type FlowPoint, type RankItem } from "../cash-flow";
import { installmentLabelOf, type InstallmentEntry } from "../installments";
import { chargeMethods, dueLabel, dueTone } from "../labels";
import type { CashFlowData } from "../movements";
import { AccountMark } from "./account-mark";
import { dateBr, signedMoney } from "./money";
import { TransactionFormDialog } from "./transaction-form-dialog";
import styles from "./cash-flow-board.module.css";

const ALL = "todas";

const periodValues = Object.keys(cashPeriods) as CashPeriod[];

const DEFAULT_PERIOD: CashPeriod = "mes";

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

const hues = { result: "var(--sys-indigo)", income: "var(--sys-green)", expense: "var(--sys-red)", balance: "var(--sys-blue)", due: "var(--sys-teal)", category: "var(--sys-orange)", rest: "var(--sys-gray-3)" };

const MOVEMENTS = "/financeiro/movimentacoes" as Route;
const RECEIVABLE = "/financeiro/a-receber" as Route;
const PAYABLE = "/financeiro/a-pagar" as Route;
const ACCOUNTS = "/financeiro/contas" as Route;

const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

const plural = (count: number, one: string, many: string) => (count === 1 ? `1 ${one}` : `${count} ${many}`);

/** Quantas parcelas cada bandeja de vencimento lista: o bastante para fechar na altura da vizinha. */
const DUE_ROWS = 4;

const sumOf = (entries: InstallmentEntry[]) => entries.reduce((total, entry) => total + entry.amount, 0);

/** Junta os pontos em até `columns` colunas e devolve cada uma de 0 a 1, para a matriz de pontos caber no bloco. */
function compress(values: number[], columns = 14) {
  const size = Math.max(1, Math.ceil(values.length / columns));
  const grouped: number[] = [];
  for (let index = 0; index < values.length; index += size) grouped.push(values.slice(index, index + size).reduce((sum, value) => sum + Math.abs(value), 0));
  const max = Math.max(...grouped, 0);
  return grouped.map((value) => (max > 0 ? value / max : 0));
}

/** Os `keep` maiores e o resto junto em "Outros", para a soma continuar sendo o total. */
function topWithRest(items: RankItem[], keep: number, hueOf: (item: RankItem, index: number) => string): ArcItem[] {
  const rest = items.slice(keep).reduce((sum, item) => sum + item.amount, 0);
  return [...items.slice(0, keep).map((item, index) => ({ id: item.id, label: item.label, amount: item.amount, hue: hueOf(item, index) })), ...(rest > 0 ? [{ id: "outros", label: "Outros", amount: rest, hue: hues.rest }] : [])];
}

const tone = (hue: string, index: number) => `color-mix(in oklab, ${hue} ${[100, 55, 28][index] ?? 20}%, var(--color-bg))`;

/** "+12% contra o período anterior", ou a frase de quando não há com o que comparar. */
function Compare({ current, previous, inverse = false }: { current: number; previous: number; inverse?: boolean }) {
  const change = changeOf(current, previous);
  if (change === null) return <>Sem período anterior</>;
  return (
    <>
      <TrayDelta fraction={change} good={inverse ? change <= 0 : change >= 0} /> contra o anterior
    </>
  );
}

type Stretch = { title: string; income: number; expense: number; result: number; count: number };

/** Junta os trechos vizinhos do período até caberem em `max` pontos: é o que deixa cápsula e curva legíveis num mês de 31 dias. */
function regroup(points: FlowPoint[], max = 12): Stretch[] {
  const size = Math.max(1, Math.ceil(points.length / max));
  const groups: Stretch[] = [];
  for (let index = 0; index < points.length; index += size) {
    const slice = points.slice(index, index + size);
    const [first, last] = [slice[0], slice.at(-1)!];
    groups.push({
      title: first === last ? first.label : `${first.label} a ${last.label}`,
      income: slice.reduce((sum, point) => sum + point.income, 0),
      expense: slice.reduce((sum, point) => sum + point.expense, 0),
      result: slice.reduce((sum, point) => sum + point.result, 0),
      count: slice.reduce((sum, point) => sum + point.countIn + point.countOut, 0),
    });
  }
  return groups;
}

function DueTray({ icon, label, hue, hint, entries, today, empty, footer }: { icon: Icon; label: string; hue: string; hint: string; entries: InstallmentEntry[]; today: string; empty: string; footer: string }) {
  const incoming = entries.filter((entry) => entry.direction === "incoming");
  const outgoing = entries.filter((entry) => entry.direction === "outgoing");
  return (
    <MetricTray icon={icon} label={label} hue={hue} hint={hint}>
      <TrayValue unit={entries.length === 1 ? "parcela" : "parcelas"} actions={<TrayArrow href={RECEIVABLE} label={`Abrir ${label.toLocaleLowerCase("pt-BR")}`} />}>
        {entries.length}
      </TrayValue>
      <TrayNote>{entries.length === 0 ? empty : `${formatMoney(sumOf(incoming))} a receber e ${formatMoney(sumOf(outgoing))} a pagar`}</TrayNote>
      {entries.length > 0 && (
        <>
          <TrayDivider />
          <ul className={styles.dues}>
            {entries.slice(0, DUE_ROWS).map((entry) => (
              <li key={entry.id}>
                <Link href={entry.direction === "outgoing" ? PAYABLE : RECEIVABLE} className={styles.due}>
                  <Avatar name={entry.party.name} src={entry.party.avatarUrl ?? undefined} size="xs" />
                  <span className={styles.dueCopy}>
                    <strong>{entry.party.standalone ? entry.title : (entry.party.company ?? entry.party.name)}</strong>
                    <small>
                      {entry.title}, {installmentLabelOf(entry).toLocaleLowerCase("pt-BR")}
                    </small>
                  </span>
                  <span className={styles.dueEnd}>
                    <strong data-kind={entry.direction}>{signedMoney(entry.direction === "incoming" ? entry.amount : -entry.amount)}</strong>
                    <Badge tone={dueTone(entry.dueDate, today)} size="sm">
                      {dueLabel(entry.dueDate, today)}
                    </Badge>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <TrayFooter text={entries.length > DUE_ROWS ? `As ${DUE_ROWS} primeiras de ${entries.length}` : footer} href={RECEIVABLE} linkLabel="Ver todas" />
    </MetricTray>
  );
}

const csvCell = (value: string) => (/[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
const csvMoney = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/**
 * O fluxo de caixa (2026-10-27, da Le Ange; redesenhado em 2026-12-08, a pedido: "reconstrua a interface de
 * dashboard, pegue do DNV o dashboard, traga o estilo das métricas e UI para cá"), no desenho do Dashboard do QG do
 * FAST ERP: cada número numa bandeja com a aba no topo, a comparação, um desenho e o pé. Quatro números em cima
 * (resultado, entradas, saídas e saldo); o movimento do período em linhas, de ponta a ponta do cartão, com o balão
 * do ponto, ao lado do que vence em 30 dias; três séries no desenho das tendências de lá (a projeção do saldo em área,
 * o resultado acumulado em curva e os lançamentos em cápsulas), em que o ponteiro troca o número do bloco; e, no pé,
 * as categorias numa meia rosca, o que está atrasado e o que vence. As fileiras se arrumam pela largura que têm
 * (container query), e o miolo de cada bloco foi medido para os vizinhos fecharem na mesma altura sem vazio. Tudo é calculado aqui, no navegador: trocar o
 * período ou a conta não volta ao servidor.
 */
export function CashFlowBoard(data: CashFlowData) {
  const router = useRouter();
  const [period, setPeriod] = useState<CashPeriod>(DEFAULT_PERIOD);
  const [accountId, setAccountId] = useState<string>(ALL);
  const [creating, setCreating] = useState(false);
  const [category, setCategory] = useState<number | null>(null);
  const [side, setSide] = useState<"out" | "in">("out");
  const [query, setQuery] = useState("");

  // A busca recorta o que alimenta os números: as movimentações e as parcelas que batem com o texto. O saldo das
  // contas é o de agora e não muda com ela.
  const scoped = useMemo(() => {
    const search = normalize(query.trim());
    if (!search) return data;
    return {
      ...data,
      movements: data.movements.filter((entry) => normalize(`${entry.title} ${entry.description} ${entry.reference}`).includes(search)),
      dues: data.dues.filter((entry) => normalize(`${entry.title} ${entry.reference} ${entry.party.name} ${entry.party.company ?? ""}`).includes(search)),
    };
  }, [data, query]);
  const report = useMemo(() => cashFlowReport(scoped, period, accountId === ALL ? null : accountId), [scoped, period, accountId]);

  const { totals, previous, series } = report;
  const periodLabel = cashPeriods[period];
  const periodName = periodLabel.toLocaleLowerCase("pt-BR");
  const flow = totals.inflow + totals.outflow;
  const margin = totals.inflow > 0 ? totals.result / totals.inflow : null;
  const accounts = data.accounts.filter((account) => account.active);
  const account = accounts.find((entry) => entry.id === accountId) ?? null;
  const filtering = period !== DEFAULT_PERIOD || accountId !== ALL;

  const filterSections: PageToolbarFilterSection[] = [
    {
      id: "period",
      label: "Período",
      icon: CalendarBlankIcon,
      items: periodValues.map((value) => ({ id: `period-${value}`, label: cashPeriods[value], selected: period === value, keepOpen: true, onSelect: () => setPeriod(value) })),
    },
    ...(accounts.length > 1
      ? [
          {
            id: "account",
            label: "Conta",
            icon: BankIcon,
            items: [
              { id: "account-all", label: "Todas as contas", selected: accountId === ALL, keepOpen: true, onSelect: () => setAccountId(ALL) },
              ...accounts.map((entry) => ({ id: `account-${entry.id}`, label: entry.name, media: <AccountMark account={entry} />, selected: accountId === entry.id, keepOpen: true, onSelect: () => setAccountId(entry.id) })),
            ],
          },
        ]
      : []),
    ...(filtering ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: ArrowCounterClockwiseIcon, onSelect: () => (setPeriod(DEFAULT_PERIOD), setAccountId(ALL)) }] }] : []),
  ];

  const activeFilters = [
    ...(period !== DEFAULT_PERIOD ? [{ id: "period", label: cashPeriods[period], icon: CalendarBlankIcon, onClear: () => setPeriod(DEFAULT_PERIOD) }] : []),
    ...(account ? [{ id: "account", label: account.name, icon: BankIcon, onClear: () => setAccountId(ALL) }] : []),
  ];

  const methods = report.inByMethod.slice(0, 3).map((item) => ({ id: item.id, label: item.method ? chargeMethods[item.method].label : "Sem forma", share: totals.inflow > 0 ? item.amount / totals.inflow : 0 }));
  const parties = topWithRest(report.outByParty, 2, (_, index) => tone(hues.expense, index));
  // Duas categorias da mesma cor se confundiriam na rosca: a repetida entra num tom mais claro.
  const seenHues = new Map<string, number>();
  const categories = topWithRest(report.outByCategory, 4, (item) => {
    const hue = item.hue ?? "gray";
    const repeats = seenHues.get(hue) ?? 0;
    seenHues.set(hue, repeats + 1);
    return repeats === 0 ? `var(--sys-${hue})` : tone(`var(--sys-${hue})`, repeats);
  });
  const incomeCategories = topWithRest(report.inByCategory, 4, (item) => `var(--sys-${item.hue ?? "gray"})`).map((item, index, list) => ({
    ...item,
    // Sem cor própria ou com cor repetida, as entradas saem em tons do verde, da maior para a menor.
    hue: item.id === "outros" ? item.hue : list.findIndex((other) => other.hue === item.hue) === index && item.hue !== "var(--sys-gray)" ? item.hue : tone(hues.income, index),
  }));
  const slices = side === "out" ? categories : incomeCategories;
  const chosen = category === null ? null : (slices[category] ?? null);
  const sliceTotal = side === "out" ? totals.outflow : totals.inflow;
  const sliceNoun = side === "out" ? "saídas" : "entradas";

  // Os trechos do período em até doze pontos, para os desenhos de série.
  const stretches = regroup(series);
  const running = stretches.reduce<number[]>((list, stretch) => [...list, (list.at(-1) ?? 0) + stretch.result], []);
  const averageCount = stretches.length > 0 ? stretches.reduce((sum, stretch) => sum + stretch.count, 0) / stretches.length : 0;

  // A projeção de semana em semana, de hoje até os 90 dias.
  const weekDays = [...Array.from({ length: Math.floor((PROJECTION_DAYS - 1) / 7) + 1 }, (_, index) => index * 7), PROJECTION_DAYS];
  const weeks = weekDays.map((days) => ({ days, point: report.projection[days] })).filter((week) => week.point);
  const maxBalance = Math.max(...series.map((point) => Math.abs(point.balance)), 1);
  const netDue = report.receivable30 - report.payable30;

  const exportCsv = () => {
    const lines = [
      ["Data", "Movimentação", "Descrição", "Tipo", "Valor"],
      ...report.movements.map((entry) => [dateBr(entry.date), entry.title, entry.description, entry.kind === "income" ? "Entrada" : "Saída", csvMoney(entry.kind === "income" ? entry.amount : -entry.amount)]),
    ];
    const blob = new Blob([`﻿${lines.map((line) => line.map(csvCell).join(";")).join("\n")}`], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `fluxo-de-caixa-${report.range.from}-a-${report.range.to}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className={styles.board}>
      {/* As ações moram no topo fixo da página: exportar o que o período mostra, só com o fio, e a nova movimentação. */}
      <HeaderSlot position="action">
        <HeaderAction variant="secondary" label="Exportar" icon={DownloadSimpleIcon} disabled={report.movements.length === 0} onClick={exportCsv} />
        <HeaderAction label="Nova movimentação" onClick={() => setCreating(true)} />
      </HeaderSlot>

      <div className={styles.content}>
        {/* A barra da casa: a busca recorta os números pelo texto e é a porta dos filtros (período e conta), que
            também abrem na gaveta; as etiquetas dizem o que está aplicado. */}
        <PageToolbar
          search={{ value: query, onChange: setQuery, placeholder: "Buscar movimentação, fornecedor ou código", label: "Buscar no fluxo de caixa por movimentação, fornecedor, cliente ou código" }}
          filters={filterSections}
          activeFilters={activeFilters}
        />

        <TrayRow shape="4">
          <MetricTray icon={ScalesIcon} label="Resultado" hue={hues.result} hint="O que entrou menos o que saiu no período">
            <TrayValue tone={totals.result < 0 ? "danger" : undefined} actions={<TrayArrow href={MOVEMENTS} label="Abrir as movimentações" />}>
              {signedMoney(totals.result)}
            </TrayValue>
            <TrayNote>
              <Compare current={totals.result} previous={previous.result} />
            </TrayNote>
            <TrayDivider />
            <TrayFact label="Margem" value={margin === null ? "Sem entradas" : percent(margin)}>
              <DotMatrix values={compress(series.map((point) => point.result))} />
            </TrayFact>
            <TrayFooter text={periodLabel} href={MOVEMENTS} linkLabel="Ver movimentações" />
          </MetricTray>

          <MetricTray icon={ArrowDownLeftIcon} label="Entradas" hue={hues.income} hint="Tudo o que entrou nas contas no período">
            <TrayValue actions={<TrayArrow href={RECEIVABLE} label="Abrir as contas a receber" />}>{formatMoney(totals.inflow)}</TrayValue>
            <TrayNote>
              <Compare current={totals.inflow} previous={previous.inflow} />
            </TrayNote>
            <TrayDivider />
            {methods.length > 0 ? <TrayColumns items={methods} /> : <TrayEmpty>Nenhuma entrada {periodName}.</TrayEmpty>}
            <TrayFooter text={`${plural(totals.countIn, "recebimento", "recebimentos")}, por forma`} />
          </MetricTray>

          <MetricTray icon={ArrowUpRightIcon} label="Saídas" hue={hues.expense} hint="Tudo o que saiu das contas no período">
            <TrayValue actions={<TrayArrow href={PAYABLE} label="Abrir as contas a pagar" />}>{formatMoney(totals.outflow)}</TrayValue>
            <TrayNote>
              <Compare current={totals.outflow} previous={previous.outflow} inverse />
            </TrayNote>
            <TrayDivider />
            {parties.length > 0 ? (
              <>
                <SegmentBar parts={parties.map((item) => ({ value: item.amount, hue: item.hue }))} />
                <TrayLegend items={parties.map((item) => ({ id: item.id, label: item.label, hue: item.hue, detail: percent(item.amount / Math.max(1, totals.outflow)), value: formatMoney(item.amount) }))} />
              </>
            ) : (
              <TrayEmpty>Nenhuma saída {periodName}.</TrayEmpty>
            )}
            <TrayFooter text={`${plural(totals.countOut, "pagamento", "pagamentos")}, por fornecedor`} />
          </MetricTray>

          <MetricTray icon={WalletIcon} label="Saldo" hue={hues.balance} hint="A soma do saldo de agora das contas ativas">
            <TrayValue tone={report.balance < 0 ? "danger" : undefined} actions={<TrayArrow href={ACCOUNTS} label="Abrir as contas bancárias" />}>
              {formatMoney(report.balance)}
            </TrayValue>
            <TrayNote>{accountId === ALL ? `em ${plural(accounts.length, "conta ativa", "contas ativas")}` : "nesta conta"}</TrayNote>
            <TrayDivider />
            <TrayFact label="Previsto em 30 dias" value={formatMoney(report.projectionAt[0]?.balance ?? report.balance)}>
              <DotMatrix values={compress(series.map((point) => Math.max(0, point.balance)))} />
            </TrayFact>
            <TrayFooter text="Hoje" href={ACCOUNTS} linkLabel="Ver contas" />
          </MetricTray>
        </TrayRow>

        <TrayRow shape="8-4">
          <MetricTray icon={ChartLineUpIcon} label="Movimento" hue={hues.income} hint="O que entrou e o que saiu em cada trecho do período">
            <TrayValue
              actions={
                <>
                  <ul className={styles.legend}>
                    <li style={{ "--hue": hues.income } as CSSProperties}>
                      <i aria-hidden="true" />
                      Entradas
                    </li>
                    <li style={{ "--hue": hues.expense } as CSSProperties}>
                      <i aria-hidden="true" />
                      Saídas
                    </li>
                  </ul>
                  <TrayArrow href={MOVEMENTS} label="Abrir as movimentações" />
                </>
              }
            >
              {formatMoney(flow)}
            </TrayValue>
            <TrayNote>
              movimentados {periodName}, em {plural(totals.countIn + totals.countOut, "lançamento", "lançamentos")}
            </TrayNote>
            <FlowLines
              label="Entradas e saídas do período"
              labels={series.map((point) => point.label)}
              series={[
                { id: "income", label: "Entrou", hue: hues.income, values: series.map((point) => point.income), area: true },
                { id: "expense", label: "Saiu", hue: hues.expense, values: series.map((point) => point.expense) },
              ]}
              format={formatMoney}
              describe={(index) => `${series[index].label}: entrou ${formatMoney(series[index].income)} e saiu ${formatMoney(series[index].expense)}`}
              heading={(index) => ({ title: series[index].label, detail: plural(series[index].countIn + series[index].countOut, "lançamento", "lançamentos") })}
              rows={(index) => [
                { id: "result", label: "Resultado", hue: hues.result, share: Math.abs(series[index].result) / Math.max(series[index].income, series[index].expense, 1), value: signedMoney(series[index].result) },
                { id: "balance", label: "Saldo", hue: hues.balance, share: Math.abs(series[index].balance) / maxBalance, value: formatMoney(series[index].balance) },
              ]}
            />
          </MetricTray>

          <MetricTray icon={CalendarDotsIcon} label="Próximos 30 dias" hue={hues.due} hint="O que vence a receber menos o que vence a pagar nos próximos 30 dias, com o atrasado junto">
            <TrayValue tone={netDue < 0 ? "danger" : undefined} actions={<TrayArrow href={RECEIVABLE} label="Abrir as contas a receber" />}>
              {signedMoney(netDue)}
            </TrayValue>
            <TrayNote>a receber menos a pagar</TrayNote>
            <TrayDivider />
            <div className={styles.gauge}>
              <TrayFact label={`A receber, ${plural(report.receivableCount30, "parcela", "parcelas")}`} value={formatMoney(report.receivable30)}>
                <span className={styles.gaugeShare}>{report.receivableOnTime === null ? "Nada pendente" : `${percent(report.receivableOnTime)} em dia`}</span>
              </TrayFact>
              <Stripes fraction={report.receivableOnTime ?? 0} hue={hues.income} />
            </div>
            <div className={styles.gauge}>
              <TrayFact label={`A pagar, ${plural(report.payableCount30, "parcela", "parcelas")}`} value={formatMoney(report.payable30)}>
                <span className={styles.gaugeShare}>{report.payableOnTime === null ? "Nada pendente" : `${percent(report.payableOnTime)} em dia`}</span>
              </TrayFact>
              <Stripes fraction={report.payableOnTime ?? 0} hue={hues.category} />
            </div>
            <TrayFooter text="Vencimentos" href={PAYABLE} linkLabel="Ver a pagar" />
          </MetricTray>
        </TrayRow>

        <TrayRow shape="3">
          <SeriesTray
            icon={TrendUpIcon}
            label="Projeção"
            hue={hues.balance}
            hint="O saldo de hoje mais o que vence a receber, menos o que vence a pagar, de semana em semana"
            form="area"
            values={weeks.map((week) => week.point.balance)}
            titles={weeks.map((week) => (week.days === 0 ? "Hoje" : `Em ${week.days} dias, ${week.point.label}`))}
            format={formatMoney}
            note={(index) =>
              index === 0 ? (
                "hoje, com o que está atrasado já contado"
              ) : (
                <>
                  <TrayMark good={weeks[index].point.balance >= report.balance}>{signedMoney(weeks[index].point.balance - report.balance)}</TrayMark> contra hoje
                </>
              )
            }
            mark={{ value: report.balance, text: formatMoney(report.balance), caption: "hoje" }}
            nav={{ previous: "Semana anterior", next: "Próxima semana" }}
            footer={report.lowest ? `Ponto mais baixo de ${formatMoney(report.lowest.balance)}, em ${dateBr(report.lowest.date).slice(0, 5)}` : "Sem vencimentos nos próximos 90 dias"}
            href={ACCOUNTS}
            hrefLabel="Abrir as contas bancárias"
          />

          <SeriesTray
            icon={StackIcon}
            label="Acumulado"
            hue={hues.result}
            hint="O resultado somado do começo do período até cada trecho"
            form="curve"
            values={running}
            titles={stretches.map((stretch) => stretch.title)}
            format={signedMoney}
            note={(index) => (
              <>
                <TrayMark good={stretches[index].result >= 0}>{signedMoney(stretches[index].result)}</TrayMark> em {stretches[index].title}
              </>
            )}
            footer={`Resultado somado, ${periodName}`}
            href={MOVEMENTS}
            hrefLabel="Abrir as movimentações"
          />

          <SeriesTray
            icon={ChartBarIcon}
            label="Lançamentos"
            hue={hues.due}
            hint="Quantas entradas e saídas foram lançadas em cada trecho do período"
            form="capsules"
            values={stretches.map((stretch) => stretch.count)}
            titles={stretches.map((stretch) => stretch.title)}
            format={(value) => String(value)}
            unit={(value) => (value === 1 ? "lançamento" : "lançamentos")}
            note={(index) =>
              averageCount > 0 ? (
                <>
                  Em {stretches[index].title}, <TrayDelta fraction={stretches[index].count / averageCount - 1} /> contra a média
                </>
              ) : (
                `Nenhum lançamento ${periodName}.`
              )
            }
            footer={`${plural(totals.countIn, "recebimento", "recebimentos")} e ${plural(totals.countOut, "pagamento", "pagamentos")}`}
            href={MOVEMENTS}
            hrefLabel="Abrir as movimentações"
          />
        </TrayRow>

        <TrayRow shape="3">
          <MetricTray icon={ChartDonutIcon} label="Categorias" hue={hues.category} hint="As entradas ou as saídas do período pela categoria">
            <TrayValue
              actions={
                <>
                  <DropdownMenu
                    label="Entradas ou saídas"
                    triggerLabel="Escolher entradas ou saídas"
                    size="sm"
                    icon={<SlidersHorizontalIcon />}
                    sections={[
                      {
                        id: "side",
                        items: [
                          { id: "out", label: "Saídas", selected: side === "out", onSelect: () => (setSide("out"), setCategory(null)) },
                          { id: "in", label: "Entradas", selected: side === "in", onSelect: () => (setSide("in"), setCategory(null)) },
                        ],
                      },
                    ]}
                  />
                  <TrayArrow href={MOVEMENTS} label="Abrir as movimentações" />
                </>
              }
            >
              {formatMoney(chosen ? chosen.amount : sliceTotal)}
            </TrayValue>
            <TrayNote>{chosen ? `${chosen.label}, ${percent(chosen.amount / Math.max(1, sliceTotal))} das ${sliceNoun}` : `em ${sliceNoun}, ${periodName}`}</TrayNote>
            {slices.length > 0 ? (
              <HalfDonut
                key={side}
                items={slices}
                focus={category}
                onFocus={setCategory}
                format={formatMoney}
                lead={Math.round((slices.filter((item) => item.id !== "outros").reduce((sum, item) => sum + item.amount, 0) / Math.max(1, sliceTotal)) * 100)}
                caption={slices.some((item) => item.id === "outros") ? "nas 4 maiores" : `das ${sliceNoun}`}
              />
            ) : (
              <TrayEmpty>
                Nenhuma {side === "out" ? "saída" : "entrada"} {periodName}.
              </TrayEmpty>
            )}
            <TrayFooter text={side === "out" ? "Saídas por categoria" : "Entradas por categoria"} />
          </MetricTray>

            <DueTray
              icon={WarningCircleIcon}
              label="Atrasadas"
              hue={hues.expense}
              hint="Parcelas que já venceram e seguem em aberto"
              entries={report.overdue}
              today={data.today}
              empty="Nenhuma parcela atrasada."
              footer="Do vencimento mais antigo ao mais novo"
            />
            <DueTray
              icon={CalendarCheckIcon}
              label="A vencer"
              hue={hues.balance}
              hint="Parcelas em aberto que vencem nos próximos 30 dias"
              entries={report.upcoming}
              today={data.today}
              empty="Nada vence nos próximos 30 dias."
              footer="Nos próximos 30 dias"
            />
        </TrayRow>
      </div>

      <TransactionFormDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={() => {
          setCreating(false);
          router.refresh();
        }}
      />
    </div>
  );
}
