"use client";

import { ArrowCounterClockwiseIcon, CalendarBlankIcon, KanbanIcon, ListBulletsIcon } from "@/components/ui/icon";
import { useMemo, useState } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar, type PageToolbarFilter, type PageToolbarFilterSection } from "@/components/layout/page-toolbar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import styles from "@/features/quotes/components/quotes-board.module.css";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { slugify } from "@/lib/utils/slug";
import { documentKinds, statusLook } from "../kinds";
import type { DocumentKindId, DocumentStatus, DocumentsSample, SalesDocument } from "../types";
import { DocumentDialog } from "./document-dialog";
import { DocumentsFunnel } from "./documents-funnel";
import { DocumentsTable } from "./documents-table";

type View = "tabela" | "funil";
type Period = "todos" | "30" | "90";

const DAY = 24 * 60 * 60 * 1000;

const viewOptions = [
  { value: "tabela", label: "Ver em tabela", icon: <ListBulletsIcon /> },
  { value: "funil", label: "Ver em funil", icon: <KanbanIcon /> },
];

const periodOptions: { value: Period; label: string }[] = [
  { value: "todos", label: "Todo o período" },
  { value: "30", label: "Últimos 30 dias" },
  { value: "90", label: "Últimos 90 dias" },
];

export type DocumentsBoardProps = {
  /** O documento pelo id, e não o objeto: a tela é Server Component e não passa função para o navegador. */
  kind: DocumentKindId;
  sample: DocumentsSample;
};

/**
 * A prancha de pedidos ou de notas, na receita da de orçamentos: a barra de busca e filtros, a tabela ou o funil
 * tomando o resto, a ação no topo e a ficha numa janela sobre a lista. Por enquanto tudo acontece na tela, sobre os
 * dados de exemplo: a busca e os filtros cortam a lista aqui, e os passos da ficha mudam a situação só nela.
 */
export function DocumentsBoard({ kind: kindId, sample }: DocumentsBoardProps) {
  const kind = documentKinds[kindId];
  const { toast } = useToast();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [documents, setDocuments] = useState(sample.documents);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<DocumentStatus | "todos">("todos");
  const [period, setPeriod] = useState<Period>("todos");
  const [view, setView] = useState<View>("tabela");
  const [openId, setOpenId] = useState<string | null>(null);
  const asTable = view === "tabela" && !mobile;

  const visible = useMemo(() => {
    const term = slugify(search, 80);
    const since = period === "todos" ? null : Date.parse(sample.now) - Number(period) * DAY;
    return documents.filter((document) => {
      if (term && !slugify(`${document.number} ${document.title} ${document.client.name} ${document.client.company ?? ""}`, 400).includes(term)) return false;
      if (status !== "todos" && document.status !== status) return false;
      if (since !== null && Date.parse(document.issuedAt) < since) return false;
      return true;
    });
  }, [documents, search, status, period, sample.now]);

  const opened = documents.find((document) => document.id === openId) ?? null;

  const step = (document: SalesDocument, to: DocumentStatus) => {
    setDocuments((list) => list.map((entry) => (entry.id === document.id ? { ...entry, status: to } : entry)));
    toast({ title: `${document.number}: ${statusLook(kind, to).label}`, description: "Alteração feita na tela, sobre os dados de exemplo.", tone: "info", feedback: false });
  };

  const create = () =>
    toast({
      title: kind.newLabel,
      description: `Criar ${kind.singular} entra junto do banco. Por enquanto a tela mostra os dados de exemplo.`,
      tone: "info",
      feedback: false,
    });

  const clear = () => {
    setStatus("todos");
    setPeriod("todos");
  };

  const active: PageToolbarFilter[] = [
    ...(status !== "todos" ? [{ id: `status-${status}`, label: statusLook(kind, status).label, icon: statusLook(kind, status).icon, onClear: () => setStatus("todos") }] : []),
    ...(period !== "todos"
      ? [{ id: `period-${period}`, label: periodOptions.find((option) => option.value === period)?.label ?? "", icon: CalendarBlankIcon, onClear: () => setPeriod("todos") }]
      : []),
  ];

  const filters: PageToolbarFilterSection[] = [
    {
      id: "status",
      label: "Situação",
      icon: kind.icon,
      items: [
        { id: "status-todos", label: "Todas as situações", selected: status === "todos", keepOpen: true, onSelect: () => setStatus("todos") },
        ...kind.stages.map((stage) => ({
          id: `status-${stage}`,
          label: statusLook(kind, stage).label,
          icon: statusLook(kind, stage).icon,
          count: documents.filter((document) => document.status === stage).length,
          selected: status === stage,
          keepOpen: true,
          onSelect: () => setStatus(stage),
        })),
      ],
    },
    {
      id: "period",
      label: "Emissão",
      icon: CalendarBlankIcon,
      items: periodOptions.map((option) => ({ id: `period-${option.value}`, label: option.label, selected: period === option.value, keepOpen: true, onSelect: () => setPeriod(option.value) })),
    },
    ...(active.length > 0 ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: ArrowCounterClockwiseIcon, onSelect: clear }] }] : []),
  ];

  const filtering = Boolean(search) || active.length > 0;

  return (
    <div className={styles.board}>
      <PageToolbar
        search={{ value: search, onChange: setSearch, placeholder: kind.searchPlaceholder, label: kind.searchLabel }}
        filters={filters}
        activeFilters={active}
        view={{ value: view, options: viewOptions, onChange: (next) => setView(next === "funil" ? "funil" : "tabela"), label: "Jeito de ver a lista" }}
        action={<HeaderAction label={kind.newLabel} onClick={create} />}
      />

      {visible.length === 0 ? (
        <EmptyState
          icon={kind.icon}
          title={filtering ? `Nenhum resultado em ${kind.title.toLowerCase()}` : `${kind.title} aparecem aqui`}
          description={filtering ? "Nada bateu com o que você procurou. Tente outro número, título ou cliente, ou limpe a busca." : kind.emptyDescription}
        >
          {filtering && (
            <Button
              variant="secondary"
              size="sm"
              radius="md"
              iconStart={<ArrowCounterClockwiseIcon />}
              onClick={() => {
                setSearch("");
                clear();
              }}
            >
              Limpar busca
            </Button>
          )}
        </EmptyState>
      ) : asTable ? (
        <DocumentsTable kind={kind} documents={visible} onOpen={(document) => setOpenId(document.id)} onStep={step} />
      ) : (
        <div className={styles.funnel}>
          <DocumentsFunnel kind={kind} documents={visible} onOpen={(document) => setOpenId(document.id)} onStep={step} />
        </div>
      )}

      <DocumentDialog kind={kind} document={opened} onClose={() => setOpenId(null)} onStep={step} />
    </div>
  );
}
