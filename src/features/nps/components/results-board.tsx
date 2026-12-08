"use client";

import {
  ArrowRightIcon,
  CalendarBlankIcon,
  ChartBarIcon,
  ChartLineUpIcon,
  ChatCircleTextIcon,
  ChatTextIcon,
  GaugeIcon,
  LifebuoyIcon,
  ListChecksIcon,
  PaperPlaneTiltIcon,
  SlidersHorizontalIcon,
  SquaresFourIcon,
  StarIcon,
  TagIcon,
  XIcon,
} from "@/components/ui/icon";
import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { FlowLines, SeriesTray } from "@/components/ui/metric-tray/drawings";
import { DotMatrix, MetricTray, SegmentBar, Stripes, TrayArrow, TrayBars, TrayColumns, TrayDelta, TrayDivider, TrayEmpty, TrayFact, TrayFooter, TrayLegend, TrayMark, TrayNote, TrayRow, TrayValue } from "@/components/ui/metric-tray";
import { buildDashboard, defaultNpsFilters, monthName, periodLabels, type NpsFilters, type NpsPeriod } from "../analytics";
import { channelLabels, formatCount, formatDecimal, formatNps, formatShare, groupLabels, groups, plural, serviceLabels, services, surveyStatusLabels, timeAgo, treatmentLabels, zoneOf } from "../labels";
import type { NpsData, NpsService } from "../types";
import { NPS_BASE, ScoreBubble } from "./parts";
import styles from "./results.module.css";

const periods = Object.keys(periodLabels) as NpsPeriod[];

type EvolutionMode = "nps" | "groups";

const hues = { nps: "var(--sys-indigo)", responses: "var(--sys-blue)", rate: "var(--sys-teal)", treatments: "var(--sys-orange)", aspects: "var(--sys-yellow)", themes: "var(--sys-purple)", surveys: "var(--sys-pink)" };

const zoneHue: Record<string, string> = { success: "var(--sys-green)", warning: "var(--sys-yellow)", danger: "var(--sys-red)" };

const RESPONSES = `${NPS_BASE}/respostas` as Route;
const DISPATCHES = `${NPS_BASE}/disparos` as Route;
const TREATMENTS = `${NPS_BASE}/tratativas` as Route;
const SURVEYS = `${NPS_BASE}/pesquisas` as Route;

/** Quantas linhas as listas do pé mostram: o bastante para as duas bandejas fecharem na mesma altura. */
const FEED_ROWS = 4;

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

/** As notas de 0 a 10 na ordem do eixo, cada uma na cor da faixa dela. */
const scoreHue = (score: number) => groupLabels[score >= 9 ? "promoter" : score >= 7 ? "passive" : "detractor"].color;

/**
 * O painel do NPS (redesenhado em 2026-12-08, a pedido: "faça a mesma pegada em satisfação, no dash que tem lá"), no
 * desenho do fluxo de caixa e do Dashboard do QG do FAST ERP: cada número numa bandeja de métrica, com a comparação,
 * um desenho e o pé. Em cima, o NPS com as faixas, as respostas, a taxa de resposta e as tratativas; depois a evolução
 * mês a mês em linhas, com o balão do mês, ao lado da dispersão das notas em cápsulas; o NPS por serviço, os aspectos
 * avaliados e os assuntos dos comentários; e, no pé, as últimas respostas e as pesquisas no ar. A busca recorta as
 * respostas pelo cliente e pelo comentário e é a porta dos filtros. As contas rodam na tela, então trocar o filtro é
 * instantâneo.
 */
export function ResultsBoard({ data }: { data: NpsData }) {
  const [filters, setFilters] = useState<NpsFilters>(defaultNpsFilters);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<EvolutionMode>("nps");
  const clientsById = useMemo(() => new Map(data.clients.map((client) => [client.id, client])), [data.clients]);
  const treatmentsById = useMemo(() => new Map(data.treatments.map((treatment) => [treatment.id, treatment])), [data.treatments]);

  // A busca recorta o que alimenta os números: as respostas e os envios dos clientes que batem com o texto.
  const scoped = useMemo(() => {
    const search = normalize(query.trim());
    if (!search) return data;
    const matches = (clientId: string, extra = "") => {
      const client = clientsById.get(clientId);
      return normalize(`${client?.contact.name ?? ""} ${client?.contact.company ?? ""} ${client?.project.name ?? ""} ${extra}`).includes(search);
    };
    return { ...data, responses: data.responses.filter((response) => matches(response.clientId, response.comment)), sends: data.sends.filter((send) => matches(send.clientId)) };
  }, [data, query, clientsById]);
  const dashboard = useMemo(() => buildDashboard(scoped, filters), [scoped, filters]);

  const filtering = filters.period !== defaultNpsFilters.period || filters.surveyId !== "all" || filters.service !== "all";
  const periodLabel = periodLabels[filters.period];
  const zone = dashboard.nps === null ? null : zoneOf(dashboard.nps);
  const delta = dashboard.nps !== null && dashboard.previousNps !== null ? dashboard.nps - dashboard.previousNps : null;
  const growth = dashboard.previousTotal > 0 ? dashboard.total / dashboard.previousTotal - 1 : null;
  const liveSurveys = data.surveys.filter((survey) => survey.status === "active" || survey.status === "paused");
  const set = <K extends keyof NpsFilters>(key: K, value: NpsFilters[K]) => setFilters((current) => ({ ...current, [key]: value }));

  const maxMonth = Math.max(...dashboard.monthly.map((point) => point.count), 1);
  const scores = dashboard.distribution.toReversed();
  const topScore = scores.reduce((best, item, index) => (item.count > scores[best].count ? index : best), scores.length - 1);
  const closed = dashboard.treatments.closed;
  const recovered = closed > 0 ? dashboard.treatments.recovered / closed : null;
  const aspectAverage = dashboard.aspects.length > 0 ? dashboard.aspects.reduce((sum, aspect) => sum + aspect.average * aspect.count, 0) / dashboard.aspects.reduce((sum, aspect) => sum + aspect.count, 0) : null;
  const bestAspect = dashboard.aspects.toSorted((a, b) => b.average - a.average)[0];
  const maxTheme = Math.max(1, ...dashboard.themes.map((theme) => theme.praise + theme.complaint));
  const month = (index: number) => dashboard.monthly[index];

  return (
    <div className={styles.board}>
      <div className={styles.content}>
        {/* A barra da casa: a busca recorta as respostas pelo cliente e pelo comentário e é a porta dos filtros
            (período, pesquisa e serviço), que também abrem na gaveta; as etiquetas dizem o que está aplicado. */}
        <PageToolbar
          search={{ value: query, onChange: setQuery, placeholder: "Buscar cliente, empresa ou comentário", label: "Buscar nas respostas por cliente, empresa, projeto ou comentário" }}
          filters={[
            { id: "period", label: "Período", icon: CalendarBlankIcon, items: periods.map((period) => ({ id: `period-${period}`, label: periodLabels[period], selected: filters.period === period, keepOpen: true, onSelect: () => set("period", period) })) },
            {
              id: "survey",
              label: "Pesquisa",
              icon: ListChecksIcon,
              items: [{ id: "all", name: "Todas as pesquisas" }, ...data.surveys.map((survey) => ({ id: survey.id, name: survey.name }))].map((option) => ({
                id: `survey-${option.id}`,
                label: option.name,
                selected: filters.surveyId === option.id,
                keepOpen: true,
                onSelect: () => set("surveyId", option.id),
              })),
            },
            {
              id: "service",
              label: "Serviço",
              icon: SquaresFourIcon,
              items: [{ value: "all" as const, label: "Todos os serviços" }, ...services.map((service) => ({ value: service, label: serviceLabels[service].label }))].map((option) => ({
                id: `service-${option.value}`,
                label: option.label,
                selected: filters.service === option.value,
                keepOpen: true,
                onSelect: () => set("service", option.value as NpsService | "all"),
              })),
            },
            ...(filtering ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: XIcon, onSelect: () => setFilters(defaultNpsFilters) }] }] : []),
          ]}
          activeFilters={[
            ...(filters.period !== defaultNpsFilters.period ? [{ id: "period", label: periodLabel, icon: CalendarBlankIcon, onClear: () => set("period", defaultNpsFilters.period) }] : []),
            ...(filters.surveyId !== "all" ? [{ id: "survey", label: data.surveys.find((survey) => survey.id === filters.surveyId)?.name ?? "Pesquisa", icon: ListChecksIcon, onClear: () => set("surveyId", "all") }] : []),
            ...(filters.service !== "all" ? [{ id: "service", label: serviceLabels[filters.service].label, icon: SquaresFourIcon, onClear: () => set("service", "all") }] : []),
          ]}
        />

        {dashboard.total === 0 ? (
          <EmptyState icon={GaugeIcon} title="Nenhuma resposta neste recorte" description={filtering || query ? "Amplie o período ou tire a busca e os filtros para ver o NPS." : "Assim que os clientes responderem, o NPS aparece aqui."}>
            {filtering || query ? (
              <Button size="sm" radius="md" onClick={() => (setFilters(defaultNpsFilters), setQuery(""))}>
                Limpar busca e filtros
              </Button>
            ) : (
              <Button size="sm" radius="md" iconStart={<PaperPlaneTiltIcon />} href={DISPATCHES}>
                Ver disparos
              </Button>
            )}
          </EmptyState>
        ) : (
          <>
            <TrayRow shape="4">
              <MetricTray icon={GaugeIcon} label="NPS" hue={hues.nps} hint="A parte de promotores menos a de detratores, de -100 a 100">
                <TrayValue trend={delta === null ? undefined : delta >= 0 ? "up" : "down"} actions={<TrayArrow href={RESPONSES} label="Abrir as respostas" />}>
                  {formatNps(dashboard.nps)}
                </TrayValue>
                <TrayNote>
                  {delta === null ? (
                    (zone?.label ?? "Sem período anterior")
                  ) : delta === 0 ? (
                    "Igual ao período anterior"
                  ) : (
                    <>
                      <TrayMark good={delta > 0}>
                        {delta > 0 ? "+" : "−"}
                        {Math.abs(delta)} {Math.abs(delta) === 1 ? "ponto" : "pontos"}
                      </TrayMark>{" "}
                      contra o anterior
                    </>
                  )}
                </TrayNote>
                <TrayDivider />
                <SegmentBar parts={groups.map((group) => ({ value: dashboard.shares[group], hue: groupLabels[group].color }))} />
                <TrayLegend items={groups.map((group) => ({ id: group, label: groupLabels[group].plural, hue: groupLabels[group].color, detail: formatCount(dashboard.counts[group]), value: formatShare(dashboard.shares[group]) }))} />
                <TrayFooter text={zone ? `${zone.label}, ${periodLabel.toLocaleLowerCase("pt-BR")}` : periodLabel} />
              </MetricTray>

              <MetricTray icon={ChatTextIcon} label="Respostas" hue={hues.responses} hint="Quantas respostas chegaram no período">
                <TrayValue unit={dashboard.total === 1 ? "resposta" : "respostas"} actions={<TrayArrow href={RESPONSES} label="Abrir as respostas" />}>
                  {formatCount(dashboard.total)}
                </TrayValue>
                <TrayNote>
                  {growth === null ? (
                    "Sem período anterior"
                  ) : (
                    <>
                      <TrayDelta fraction={growth} /> contra o anterior
                    </>
                  )}
                </TrayNote>
                <TrayDivider />
                <TrayFact label="Com comentário" value={`${formatCount(dashboard.response.withComment)} de ${formatCount(dashboard.total)}`}>
                  <DotMatrix values={dashboard.monthly.map((point) => point.count / maxMonth)} />
                </TrayFact>
                <TrayFooter text="Por mês" href={RESPONSES} linkLabel="Ver respostas" />
              </MetricTray>

              <MetricTray icon={PaperPlaneTiltIcon} label="Taxa de resposta" hue={hues.rate} hint="Dos envios do período, quantos foram respondidos">
                <TrayValue actions={<TrayArrow href={DISPATCHES} label="Abrir os disparos" />}>{formatShare(dashboard.response.rate)}</TrayValue>
                <TrayNote>
                  {formatCount(dashboard.response.answered)} de {plural(dashboard.response.sent, "envio", "envios")}
                </TrayNote>
                <TrayDivider />
                <TrayFact label="Sem resposta" value={formatCount(Math.max(0, dashboard.response.sent - dashboard.response.answered))} />
                <Stripes fraction={dashboard.response.rate / 100} />
                <TrayFooter text="Envios do período" href={DISPATCHES} linkLabel="Ver disparos" />
              </MetricTray>

              <MetricTray icon={LifebuoyIcon} label="Tratativas" hue={hues.treatments} hint="As conversas abertas com quem deu nota baixa no período">
                <TrayValue unit="em andamento" actions={<TrayArrow href={TREATMENTS} label="Abrir as tratativas" />}>
                  {formatCount(dashboard.treatments.open)}
                </TrayValue>
                <TrayNote>
                  {dashboard.treatments.late > 0 ? (
                    <>
                      <TrayMark good={false}>{formatCount(dashboard.treatments.late)}</TrayMark> sem contato em 24 h
                    </>
                  ) : (
                    "Todas com o primeiro contato em dia"
                  )}
                </TrayNote>
                <TrayDivider />
                {recovered === null ? (
                  <TrayEmpty>Nenhuma tratativa encerrada no período.</TrayEmpty>
                ) : (
                  <TrayColumns
                    items={[
                      { id: "recovered", label: "Recuperados", share: recovered },
                      { id: "lost", label: "Não recuperados", share: 1 - recovered },
                    ].filter((item) => item.share > 0)}
                  />
                )}
                <TrayFooter text={`${plural(closed, "encerrada", "encerradas")}`} href={TREATMENTS} linkLabel="Ver tratativas" />
              </MetricTray>
            </TrayRow>

            <TrayRow shape="8-4">
              <MetricTray icon={ChartLineUpIcon} label="Evolução" hue={hues.nps} hint="O NPS de cada mês, ou a parte de cada faixa">
                <TrayValue
                  actions={
                    <>
                      <ul className={styles.legend}>
                        {mode === "nps" ? (
                          <li style={{ "--hue": hues.nps } as CSSProperties}>
                            <i aria-hidden="true" />
                            NPS
                          </li>
                        ) : (
                          groups.map((group) => (
                            <li key={group} style={{ "--hue": groupLabels[group].color } as CSSProperties}>
                              <i aria-hidden="true" />
                              {groupLabels[group].plural}
                            </li>
                          ))
                        )}
                      </ul>
                      <DropdownMenu
                        label="O que o gráfico mostra"
                        triggerLabel="Escolher o que o gráfico mostra"
                        size="sm"
                        icon={<SlidersHorizontalIcon />}
                        sections={[
                          {
                            id: "mode",
                            items: [
                              { id: "nps", label: "NPS", selected: mode === "nps", onSelect: () => setMode("nps") },
                              { id: "groups", label: "Faixas", selected: mode === "groups", onSelect: () => setMode("groups") },
                            ],
                          },
                        ]}
                      />
                      <TrayArrow href={RESPONSES} label="Abrir as respostas" />
                    </>
                  }
                >
                  {formatNps(dashboard.nps)}
                </TrayValue>
                <TrayNote>
                  em {plural(dashboard.total, "resposta", "respostas")}, {periodLabel.toLocaleLowerCase("pt-BR")}
                </TrayNote>
                <FlowLines
                  label="NPS mês a mês"
                  labels={dashboard.monthly.map((point) => point.label)}
                  series={
                    mode === "nps"
                      ? [{ id: "nps", label: "NPS", hue: hues.nps, values: dashboard.monthly.map((point) => (point.count === 0 ? null : point.nps)), area: true }]
                      : groups.map((group, index) => ({ id: group, label: groupLabels[group].plural, hue: groupLabels[group].color, values: dashboard.monthly.map((point) => (point.count === 0 ? null : point.shares[group])), area: index === 0 }))
                  }
                  domain={mode === "nps" ? [-100, 100] : [0, 100]}
                  format={(value) => (mode === "nps" ? formatNps(value) : formatShare(value))}
                  describe={(index) => `${monthName(month(index).key)}: ${month(index).count === 0 ? "sem resposta" : `NPS ${formatNps(month(index).nps)} em ${plural(month(index).count, "resposta", "respostas")}`}`}
                  heading={(index) => ({ title: monthName(month(index).key), detail: plural(month(index).count, "resposta", "respostas") })}
                  metrics={(index) => [
                    { id: "nps", label: "NPS", hue: hues.nps, value: month(index).count === 0 ? "Sem nota" : formatNps(month(index).nps) },
                    { id: "count", label: "Respostas", hue: hues.responses, value: formatCount(month(index).count) },
                  ]}
                  rows={(index) => (month(index).count === 0 ? [] : groups.map((group) => ({ id: group, label: groupLabels[group].plural, hue: groupLabels[group].color, share: month(index).shares[group] / 100, value: formatShare(month(index).shares[group]) })))}
                />
              </MetricTray>

              <SeriesTray
                icon={ChartBarIcon}
                label="Dispersão"
                hue={hues.responses}
                hint="Quantas respostas cada nota recebeu, de 0 a 10"
                form="capsules"
                values={scores.map((item) => item.count)}
                titles={scores.map((item) => `Nota ${item.score}`)}
                hues={scores.map((item) => scoreHue(item.score))}
                axis={scores.map((item) => String(item.score))}
                initial={topScore}
                format={(value) => formatCount(value)}
                unit={(value) => (value === 1 ? "resposta" : "respostas")}
                note={(index) => `Nota ${scores[index].score}, ${formatShare(dashboard.total > 0 ? (scores[index].count / dashboard.total) * 100 : 0)} das respostas`}
                footer={`${groupLabels.promoter.plural} em 9 e 10, ${groupLabels.passive.plural.toLocaleLowerCase("pt-BR")} em 7 e 8`}
                href={RESPONSES}
                hrefLabel="Abrir as respostas"
              />
            </TrayRow>

            <TrayRow shape="3">
              <MetricTray icon={SquaresFourIcon} label="Serviços" hue={hues.nps} hint="O NPS de cada tipo de serviço, do maior para o menor">
                <TrayValue unit={dashboard.byService.length === 1 ? "serviço" : "serviços"}>{dashboard.byService.length}</TrayValue>
                <TrayNote>{dashboard.byService[0] ? `${serviceLabels[dashboard.byService[0].service].label} lidera, com ${formatNps(dashboard.byService[0].nps)}` : "Nenhum serviço com resposta no período."}</TrayNote>
                {dashboard.byService.length > 0 && (
                  <>
                    <TrayDivider />
                    <TrayBars
                      items={dashboard.byService.map((item) => ({
                        id: item.service,
                        label: serviceLabels[item.service].label,
                        share: ((item.nps ?? -100) + 100) / 200,
                        value: formatNps(item.nps),
                        hue: item.nps === null ? undefined : (zoneHue[zoneOf(item.nps).tone] ?? hues.nps),
                      }))}
                    />
                  </>
                )}
                <TrayFooter text="NPS por serviço" />
              </MetricTray>

              <MetricTray icon={StarIcon} label="Aspectos" hue={hues.aspects} hint="A média das perguntas de estrelas, de 1 a 5">
                <TrayValue unit="de 5">{aspectAverage === null ? "Sem nota" : formatDecimal(aspectAverage)}</TrayValue>
                <TrayNote>{bestAspect ? `${bestAspect.label} é o mais bem avaliado` : "Nenhuma pergunta de estrelas respondida no período."}</TrayNote>
                {dashboard.aspects.length > 0 && (
                  <>
                    <TrayDivider />
                    <TrayBars
                      items={dashboard.aspects.slice(0, 5).map((aspect) => ({
                        id: aspect.label,
                        label: aspect.label,
                        share: aspect.average / 5,
                        value: formatDecimal(aspect.average),
                        hue: aspect.average >= 4.3 ? groupLabels.promoter.color : aspect.average >= 3.5 ? groupLabels.passive.color : groupLabels.detractor.color,
                      }))}
                    />
                  </>
                )}
                <TrayFooter text="Média de 1 a 5" />
              </MetricTray>

              <MetricTray icon={TagIcon} label="Assuntos" hue={hues.themes} hint="Do que os comentários falam: críticas nas notas até 8, elogios nas notas 9 e 10">
                <TrayValue unit={dashboard.themes.length === 1 ? "assunto" : "assuntos"}>{dashboard.themes.length}</TrayValue>
                <TrayNote>{dashboard.themes[0] ? `${dashboard.themes[0].label} é o mais citado` : "Nenhum comentário no período."}</TrayNote>
                {dashboard.themes.length > 0 && (
                  <>
                    <TrayDivider />
                    <ol className={styles.themes}>
                      {dashboard.themes.slice(0, 5).map((theme) => (
                        <li key={theme.id} aria-label={`${theme.label}: ${plural(theme.complaint, "crítica", "críticas")} e ${plural(theme.praise, "elogio", "elogios")}`}>
                          <span className={styles.themeName}>{theme.label}</span>
                          <span className={styles.themeTrack} aria-hidden="true">
                            {theme.complaint > 0 && <i data-side="complaint" style={{ width: `${(theme.complaint / maxTheme) * 100}%` }} />}
                            {theme.praise > 0 && <i data-side="praise" style={{ width: `${(theme.praise / maxTheme) * 100}%` }} />}
                          </span>
                          <b>{formatCount(theme.complaint + theme.praise)}</b>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
                <TrayFooter text="Vermelho é crítica, verde é elogio" />
              </MetricTray>
            </TrayRow>

            <TrayRow shape="8-4">
              <MetricTray icon={ChatCircleTextIcon} label="Últimas respostas" hue={hues.responses} hint="As respostas mais recentes do recorte">
                <TrayValue unit="com comentário" actions={<TrayArrow href={RESPONSES} label="Abrir as respostas" />}>
                  {formatCount(dashboard.response.withComment)}
                </TrayValue>
                <TrayNote>e {formatCount(dashboard.response.withoutComment)} só com a nota</TrayNote>
                <TrayDivider />
                <ul className={styles.feed}>
                  {dashboard.latest.slice(0, FEED_ROWS).map((row) => {
                    const client = clientsById.get(row.clientId);
                    const treatment = row.treatmentId ? treatmentsById.get(row.treatmentId) : null;
                    return (
                      <li key={row.id}>
                        <Link href={`${NPS_BASE}/respostas?id=${row.id}` as Route} className={styles.feedItem}>
                          <ScoreBubble score={row.score} />
                          <span className={styles.feedText}>
                            <strong>
                              {client?.contact.name ?? "Cliente"}
                              <small>{[client?.contact.company, channelLabels[row.channel]].filter(Boolean).join(" | ")}</small>
                            </strong>
                            <span>{row.comment || <em>Sem comentário</em>}</span>
                          </span>
                          <span className={styles.feedMeta}>
                            <time dateTime={row.answeredAt}>{timeAgo(row.answeredAt, data.now)}</time>
                            {treatment && (
                              <Badge tone={treatmentLabels[treatment.status].tone} size="sm">
                                {treatmentLabels[treatment.status].label}
                              </Badge>
                            )}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <TrayFooter text={`As ${Math.min(FEED_ROWS, dashboard.latest.length)} mais recentes`} href={RESPONSES} linkLabel="Ver todas" />
              </MetricTray>

              <MetricTray icon={ListChecksIcon} label="Pesquisas" hue={hues.surveys} hint="As pesquisas ativas e pausadas">
                <TrayValue unit="no ar" actions={<TrayArrow href={SURVEYS} label="Abrir as pesquisas" />}>
                  {liveSurveys.filter((survey) => survey.status === "active").length}
                </TrayValue>
                <TrayNote>{plural(liveSurveys.filter((survey) => survey.status === "paused").length, "pausada", "pausadas")}</TrayNote>
                <TrayDivider />
                {liveSurveys.length === 0 ? (
                  <TrayEmpty>Nenhuma pesquisa no ar.</TrayEmpty>
                ) : (
                  <ul className={styles.feed}>
                    {liveSurveys.slice(0, FEED_ROWS).map((survey) => (
                      <li key={survey.id}>
                        <Link href={`${NPS_BASE}/pesquisas/${survey.id}` as Route} className={styles.feedItem} data-center="">
                          <span className={styles.swatch} style={{ "--swatch": survey.accent } as CSSProperties} aria-hidden="true">
                            <ChatCircleTextIcon weight="fill" />
                          </span>
                          <span className={styles.surveyText}>
                            <strong>{survey.name}</strong>
                            <small>{survey.publicLink ? "Envio e link aberto" : "Link pessoal de cada envio"}</small>
                          </span>
                          <Badge tone={surveyStatusLabels[survey.status].tone} size="sm">
                            {surveyStatusLabels[survey.status].label}
                          </Badge>
                          <ArrowRightIcon aria-hidden="true" className={styles.chevron} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <TrayFooter text="Ativas e pausadas" href={SURVEYS} linkLabel="Ver pesquisas" />
              </MetricTray>
            </TrayRow>
          </>
        )}
      </div>
    </div>
  );
}
