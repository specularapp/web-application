"use client";

import { memo } from "react";
import { Badge } from "@/components/ui/badge";
import { DataTable, DataTableDate, DataTableEmptyValue, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { nodeCatalog } from "../catalog";
import { agoLabel, automationStatuses, runStatuses } from "../labels";
import type { Automation } from "../summary";
import { triggerOf } from "../templates";
import { NodeGlyph } from "./canvas-node";
import { FlowStrip } from "./flow-strip";
import { AutomationMenu, type AutomationMenuActions } from "./automation-menu";
import styles from "./automations-board.module.css";

export type AutomationActionsFor = (automation: Automation) => AutomationMenuActions & { onOpen: () => void; toggling: boolean };

export type AutomationsTableProps = {
  automations: Automation[];
  actionsFor: AutomationActionsFor;
};

// As automações em tabela (2026-12-06, a pedido: "visualização em tabela também na listagem geral"), no desenho das
// tabelas da casa, ao lado dos cartões. Colunas: a automação (nome e descrição), a situação, o gatilho com o glifo, a
// trilha dos passos, quantas vezes rodou, a última execução com o resultado, a última mudança e o interruptor de
// ativar; na ponta, o leque do cartão. Ordena por execuções, última execução e mudança. A linha abre o editor.
function AutomationsTableBase({ automations, actionsFor }: AutomationsTableProps) {
  const columns: DataTableColumn<Automation>[] = [
    {
      id: "name",
      header: "Automação",
      cell: (automation) => <DataTableTitle title={automation.name} caption={automation.description || undefined} onClick={actionsFor(automation).onOpen} />,
    },
    {
      id: "status",
      header: "Situação",
      cell: (automation) => {
        const status = automationStatuses[automation.status];
        return (
          <Badge tone={status.tone} size="sm" icon={<status.icon />}>
            {status.label}
          </Badge>
        );
      },
    },
    {
      id: "trigger",
      header: "Gatilho",
      hideBelow: "md",
      cell: (automation) => {
        const trigger = triggerOf(automation.nodes);
        if (!trigger) return <DataTableEmptyValue />;
        return (
          <span className={styles.tableTrigger}>
            <NodeGlyph kind={trigger.kind} className={styles.tableGlyph} />
            <Text as="span" variant="footnote" truncate>
              {trigger.title?.trim() || nodeCatalog[trigger.kind].label}
            </Text>
          </span>
        );
      },
    },
    {
      id: "steps",
      header: "Passos",
      hideBelow: "lg",
      cell: (automation) => (automation.nodes.length > 0 ? <FlowStrip nodes={automation.nodes} edges={automation.edges} limit={3} /> : <DataTableEmptyValue />),
    },
    {
      id: "runs",
      header: "Execuções",
      align: "end",
      sortable: true,
      sortValue: (automation) => automation.runCount,
      cell: (automation) => (
        <Text as="span" variant="footnote" numeric>
          {automation.runCount}
        </Text>
      ),
    },
    {
      id: "lastRun",
      header: "Última execução",
      sortable: true,
      sortValue: (automation) => automation.lastRunAt ?? "",
      hideBelow: "md",
      cell: (automation) => {
        const last = automation.runs[0];
        if (!automation.lastRunAt) return <DataTableEmptyValue />;
        const status = last ? runStatuses[last.status] : null;
        return (
          <span className={styles.tableRun}>
            {status && (
              <Badge tone={status.tone} size="sm" variant="soft">
                {status.label}
              </Badge>
            )}
            <Text as="span" variant="caption1" tone="secondary">
              {agoLabel(automation.lastRunAt)}
            </Text>
          </span>
        );
      },
    },
    {
      id: "updatedAt",
      header: "Atualizada",
      sortable: true,
      sortValue: (automation) => automation.updatedAt,
      hideBelow: "lg",
      cell: (automation) => <DataTableDate iso={automation.updatedAt} />,
    },
    {
      id: "active",
      header: "Ativa",
      align: "center",
      cell: (automation) => {
        const actions = actionsFor(automation);
        return (
          <Switch
            size="sm"
            checked={automation.status === "active"}
            disabled={actions.toggling || !actions.onToggle}
            aria-label={automation.status === "active" ? `Pausar ${automation.name}` : `Ativar ${automation.name}`}
            onChange={() => actions.onToggle?.()}
          />
        );
      },
    },
  ];

  return (
    <DataTable
      label="Automações"
      columns={columns}
      rows={automations}
      rowKey={(automation) => automation.id}
      fill
      onRowClick={(automation) => actionsFor(automation).onOpen()}
      actions={(automation) => <AutomationMenu automation={automation} {...actionsFor(automation)} />}
    />
  );
}

/* Memorizada: cada tecla no campo de busca refazia a tabela inteira antes de a espera deixar a busca ir ao servidor. */
export const AutomationsTable = memo(AutomationsTableBase);
