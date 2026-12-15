"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { DataTable, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { CardsIcon, TableIcon, TargetIcon } from "@/components/ui/icon";
import { Progress } from "@/components/ui/progress";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { formatMoney } from "@/lib/utils/format";
import { slugify } from "@/lib/utils/slug";
import { commissionOf, goalMetricValues, goalMetrics, goalRatio, memberRatio, monthName, rateLabel, type GoalMetric, type GoalsSummary, type MemberGoal, type MemberGoals } from "../summary";
import styles from "./goals-page.module.css";

/* A janela de ajuste entra por importação dinâmica, como no painel: ela leva o formulário inteiro e só importa a
   quem vai ajustar. */
const GoalsWindow = dynamic(() => import("./goals-window").then((module) => module.GoalsWindow), { loading: () => null });

const valueOf = (metric: GoalMetric, value: number) => (metric === "revenue" ? formatMoney(value) : String(value));
const percentOf = (ratio: number) => `${Math.round(ratio * 100)}%`;
const toneOf = (ratio: number) => (ratio >= 1 ? "success" : ratio >= 0.5 ? "accent" : "warning");

/**
 * A página de metas (2026-12-14, a pedido: "precisa ter uma página só para gerenciamento de meta, padrão igual as
 * outras páginas"). Em cima, a meta da equipe no mês, um número por métrica; embaixo, cada colaborador com o
 * faturado, a meta, quanto já atingiu, os clientes novos, os orçamentos aprovados, a venda líquida e a comissão do
 * mês, em tabela ou em cartões. Toda a equipe vê; ajustar é de quem administra, e abre a janela de metas.
 */
export function GoalsBoard({ summary, team }: { summary: GoalsSummary; team: MemberGoals }) {
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"table" | "cards">("table");
  const [adjusting, setAdjusting] = useState(false);

  const term = slugify(query, 80);
  const rows = term ? team.members.filter((member) => slugify(member.name, 120).includes(term)) : team.members;
  const asTable = view === "table" && !mobile;
  const month = monthName(summary.month);

  const commission = (member: MemberGoal) => commissionOf(member.commission ?? team.commission, { revenue: member.current.revenue, netSales: member.netSales });
  const reach = (member: MemberGoal) => {
    const ratio = member.targets.revenue > 0 ? Math.min(1, member.current.revenue / member.targets.revenue) : null;
    return ratio === null ? (
      <span className={styles.muted}>Sem meta</span>
    ) : (
      <span className={styles.reach}>
        <Progress value={ratio} max={1} variant="bar" size="sm" tone={toneOf(ratio)} aria-label={`${percentOf(ratio)} da meta de faturamento`} />
        {percentOf(ratio)}
      </span>
    );
  };
  const count = (metric: "newClients" | "approvedQuotes", member: MemberGoal) => (member.targets[metric] > 0 ? `${member.current[metric]} de ${member.targets[metric]}` : String(member.current[metric]));

  const columns: DataTableColumn<MemberGoal>[] = [
    {
      id: "person",
      header: "Colaborador",
      width: "16rem",
      sortable: true,
      sortValue: (member) => member.name,
      cell: (member) => <DataTableTitle title={member.name} media={<Avatar name={member.name} src={member.avatarUrl ?? undefined} seed={member.userId} size="xs" />} />,
    },
    { id: "revenue", header: "Faturado", align: "end", sortable: true, sortValue: (member) => member.current.revenue, cell: (member) => formatMoney(member.current.revenue) },
    {
      id: "target",
      header: "Meta",
      align: "end",
      sortable: true,
      sortValue: (member) => member.targets.revenue,
      cell: (member) => (member.targets.revenue > 0 ? formatMoney(member.targets.revenue) : <span className={styles.muted}>Sem meta</span>),
    },
    { id: "reach", header: "Atingido", sortable: true, sortValue: (member) => (member.targets.revenue > 0 ? member.current.revenue / member.targets.revenue : -1), cell: reach },
    { id: "clients", header: "Clientes novos", hideBelow: "lg", align: "end", cell: (member) => count("newClients", member) },
    { id: "quotes", header: "Orçamentos aprovados", hideBelow: "lg", align: "end", cell: (member) => count("approvedQuotes", member) },
    { id: "sales", header: "Venda líquida", hideBelow: "md", align: "end", sortable: true, sortValue: (member) => member.netSales, cell: (member) => formatMoney(member.netSales) },
    {
      id: "commission",
      header: "Comissão",
      hideBelow: "md",
      align: "end",
      sortable: true,
      sortValue: (member) => commission(member).value,
      cell: (member) => {
        const result = commission(member);
        return result.rate > 0 ? `${formatMoney(result.value)} (${rateLabel(result.rate)})` : <span className={styles.muted}>Sem regra</span>;
      },
    },
  ];

  const empty = (
    <EmptyState icon={TargetIcon} title={term ? "Ninguém com esse nome" : "Ninguém na equipe ainda"} description={term ? "Tente outro nome." : "Convide alguém para a equipe para acompanhar a meta de cada um."} />
  );

  return (
    <>
      <PageToolbar
        search={{ value: query, onChange: setQuery, placeholder: "Buscar colaborador", label: "Buscar colaborador" }}
        view={{
          value: view,
          onChange: (next) => setView(next === "cards" ? "cards" : "table"),
          label: "Jeito de ver as metas",
          options: [
            { value: "table", label: "Tabela", icon: <TableIcon /> },
            { value: "cards", label: "Cartões", icon: <CardsIcon /> },
          ],
        }}
        action={summary.canEdit ? <HeaderAction label="Ajustar metas" icon={TargetIcon} full onClick={() => setAdjusting(true)} /> : undefined}
      />

      <ul className={styles.team} aria-label={`Meta da equipe em ${month}`}>
        {goalMetricValues.map((metric) => {
          const goal = summary.goals.find((entry) => entry.metric === metric);
          return (
            <li key={metric} className={styles.stat}>
              <span className={styles.statLabel}>{goalMetrics[metric].label} da equipe</span>
              <span className={styles.statValue}>{goal ? valueOf(metric, goal.current) : "Sem meta"}</span>
              {goal ? (
                <>
                  <Progress value={goalRatio(goal)} max={1} variant="bar" size="sm" tone={toneOf(goalRatio(goal))} aria-label={`${percentOf(goalRatio(goal))} da meta`} />
                  <span className={styles.statFoot}>
                    <span>de {valueOf(metric, goal.target)}</span>
                    <span>{percentOf(goalRatio(goal))}</span>
                  </span>
                </>
              ) : (
                <span className={styles.statFoot}>
                  <span>{summary.canEdit ? "Defina em Ajustar metas" : "Definida por quem administra"}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {asTable ? (
        <DataTable label={`Metas dos colaboradores em ${month}`} rows={rows} rowKey={(member) => member.userId} columns={columns} empty={empty} />
      ) : rows.length === 0 ? (
        empty
      ) : (
        <ul className={styles.grid} aria-label={`Metas dos colaboradores em ${month}`}>
          {rows.map((member) => {
            const ratio = memberRatio(member);
            const result = commission(member);
            return (
              <li key={member.userId} className={styles.card}>
                <div className={styles.cardHead}>
                  <Avatar name={member.name} src={member.avatarUrl ?? undefined} seed={member.userId} size="md" />
                  <span className={styles.cardName}>{member.name}</span>
                  <Badge size="sm" tone={ratio === null ? "neutral" : ratio >= 1 ? "success" : "info"}>
                    {ratio === null ? "Sem meta" : `${percentOf(ratio)} do mês`}
                  </Badge>
                </div>
                {reach(member)}
                <dl className={styles.facts}>
                  <div className={styles.fact}>
                    <dt>Faturado</dt>
                    <dd>{member.targets.revenue > 0 ? `${formatMoney(member.current.revenue)} de ${formatMoney(member.targets.revenue)}` : formatMoney(member.current.revenue)}</dd>
                  </div>
                  <div className={styles.fact}>
                    <dt>Clientes novos</dt>
                    <dd>{count("newClients", member)}</dd>
                  </div>
                  <div className={styles.fact}>
                    <dt>Orçamentos aprovados</dt>
                    <dd>{count("approvedQuotes", member)}</dd>
                  </div>
                  <div className={styles.fact}>
                    <dt>Venda líquida</dt>
                    <dd>{formatMoney(member.netSales)}</dd>
                  </div>
                  <div className={styles.fact}>
                    <dt>Comissão</dt>
                    <dd>{result.rate > 0 ? `${formatMoney(result.value)} (${rateLabel(result.rate)})` : "Sem regra"}</dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}

      {adjusting && <GoalsWindow summary={summary} onClose={() => setAdjusting(false)} />}
    </>
  );
}
