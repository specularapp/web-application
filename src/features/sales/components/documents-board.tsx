"use client";

import { ArrowCounterClockwiseIcon, CalendarBlankIcon, KanbanIcon, ListBulletsIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar, type PageToolbarFilter, type PageToolbarFilterSection } from "@/components/layout/page-toolbar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import styles from "@/features/quotes/components/quotes-board.module.css";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { callAction } from "@/lib/action";
import { slugify } from "@/lib/utils/slug";
import { orderStepAction } from "../actions";
import { documentKinds, statusLook, type DocumentActionId } from "../kinds";
import type { DocumentKindId, DocumentStatus, DocumentsData, SalesDocument } from "../types";
import { CopyWindow } from "./copy-window";
import { DocumentDialog } from "./document-dialog";
import { DocumentsFunnel } from "./documents-funnel";
import { DocumentsTable } from "./documents-table";
import { ReasonWindow, ReconcileWindow, type ReasonKind } from "./fiscal-windows";
import { InvoiceWindow } from "./invoice-window";
import { OrderFormWindow } from "./order-form-window";

type View = "tabela" | "funil";
type Period = "todos" | "30" | "90";

/** A janela de trabalho aberta por cima da lista: no máximo uma, e cada uma nasce limpa pelo `key`. */
type Work =
  | { type: "order"; document: SalesDocument | null }
  | { type: "invoice"; document: SalesDocument | null }
  | { type: "delivery"; document: SalesDocument }
  | { type: "credit"; document: SalesDocument }
  | { type: "reconcile"; document: SalesDocument }
  | { type: "reason"; kind: ReasonKind; document: SalesDocument }
  | { type: "close"; document: SalesDocument };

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
  data: DocumentsData;
};

/**
 * A prancha de pedidos ou de notas, na receita da de orçamentos, agora sobre o banco (2026-12-09): a barra de busca e
 * filtros, a tabela ou o funil, a ação no topo e a ficha numa janela sobre a lista. Cada ação da ficha ou do leque
 * abre a janela dela (entrega, nota, conciliação, devolução, motivo) ou grava direto quando não pede nada (iniciar e
 * pausar a produção, reabrir), e a lista se refaz pelo `refresh` da action.
 */
export function DocumentsBoard({ kind: kindId, data }: DocumentsBoardProps) {
  const kind = documentKinds[kindId];
  const router = useRouter();
  const { toast } = useToast();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const { documents, lookups } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<DocumentStatus | "todos">("todos");
  const [period, setPeriod] = useState<Period>("todos");
  const [view, setView] = useState<View>("tabela");
  const [openId, setOpenId] = useState<string | null>(null);
  const [work, setWork] = useState<{ key: number; value: Work } | null>(null);
  const [pending, setPending] = useState(false);
  const asTable = view === "tabela" && !mobile;

  const visible = useMemo(() => {
    const term = slugify(search, 80);
    const since = period === "todos" ? null : Date.parse(data.now) - Number(period) * DAY;
    return documents.filter((document) => {
      if (term && !slugify(`${document.number} ${document.title} ${document.client.name} ${document.client.company ?? ""} ${document.invoice?.fiscal.number ?? ""}`, 400).includes(term)) return false;
      if (status !== "todos" && document.status !== status) return false;
      if (since !== null && Date.parse(document.issuedAt) < since) return false;
      return true;
    });
  }, [documents, search, status, period, data.now]);

  const opened = documents.find((document) => document.id === openId) ?? null;
  const open = (value: Work) => setWork((current) => ({ key: (current?.key ?? 0) + 1, value }));
  const closeWork = () => setWork(null);

  const step = async (document: SalesDocument, operation: "start" | "pause" | "close" | "reopen") => {
    setPending(true);
    const result = await callAction(orderStepAction({ id: document.id, operation }));
    setPending(false);
    if (!result.ok) {
      toast({ title: "Não foi possível concluir", description: result.error, tone: "danger" });
      return false;
    }
    const done = { start: "Produção iniciada", pause: "Produção pausada", close: "Pedido fechado", reopen: "Pedido reaberto" }[operation];
    toast({ title: done, description: document.number, tone: "success" });
    router.refresh();
    return true;
  };

  const act = (document: SalesDocument, action: DocumentActionId) => {
    switch (action) {
      case "start":
      case "pause":
      case "reopen":
        return void step(document, action);
      case "close":
        return open({ type: "close", document });
      case "deliver":
        return open({ type: "delivery", document });
      case "invoice":
        return open({ type: "invoice", document });
      case "edit":
        return open({ type: "order", document });
      case "cancel":
        return open({ type: "reason", kind: "cancelOrder", document });
      case "reconcile":
        return open({ type: "reconcile", document });
      case "reject":
        return open({ type: "reason", kind: "reject", document });
      case "cancelInvoice":
        return open({ type: "reason", kind: "cancelInvoice", document });
      case "credit":
        return open({ type: "credit", document });
      case "receive":
        return router.push(`/financeiro/recebimentos?cliente=${document.client.id}` as Route);
    }
  };

  const create = () => open(kindId === "pedidos" ? { type: "order", document: null } : { type: "invoice", document: null });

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
  const current = work?.value;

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
          {filtering ? (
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
          ) : (
            <Button variant="secondary" size="sm" radius="md" onClick={create}>
              {kind.newLabel}
            </Button>
          )}
        </EmptyState>
      ) : asTable ? (
        <DocumentsTable kind={kind} documents={visible} onOpen={(document) => setOpenId(document.id)} onAction={act} />
      ) : (
        <div className={styles.funnel}>
          <DocumentsFunnel kind={kind} documents={visible} onOpen={(document) => setOpenId(document.id)} onAction={act} />
        </div>
      )}

      <DocumentDialog kind={kind} document={work ? null : opened} onClose={() => setOpenId(null)} onAction={act} />

      {current?.type === "order" && <OrderFormWindow key={work!.key} lookups={lookups} order={current.document} onClose={closeWork} />}
      {current?.type === "invoice" && <InvoiceWindow key={work!.key} lookups={lookups} order={current.document} onClose={closeWork} />}
      {current?.type === "delivery" && <CopyWindow key={work!.key} mode="delivery" document={current.document} lookups={lookups} onClose={closeWork} />}
      {current?.type === "credit" && <CopyWindow key={work!.key} mode="credit" document={current.document} lookups={lookups} onClose={closeWork} />}
      {current?.type === "reconcile" && <ReconcileWindow key={work!.key} document={current.document} onClose={closeWork} />}
      {current?.type === "reason" && <ReasonWindow key={work!.key} kind={current.kind} document={current.document} onClose={closeWork} />}
      <ConfirmDialog
        open={current?.type === "close"}
        title={`Fechar ${current?.document?.number ?? "o pedido"}?`}
        description="O que falta entregar e faturar deixa de ser devido, e a reserva de estoque desse pedido é solta. Dá para reabrir depois."
        confirmLabel="Fechar pedido"
        pendingLabel="Fechando"
        tone="default"
        pending={pending}
        onClose={() => !pending && closeWork()}
        onConfirm={() => {
          if (current?.type !== "close") return;
          void step(current.document, "close").then((ok) => ok && closeWork());
        }}
      />
    </div>
  );
}
