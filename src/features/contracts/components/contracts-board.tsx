"use client";

import { ArrowCounterClockwiseIcon, KanbanIcon, ListBulletsIcon, PlusIcon, SignatureIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFloatingPagerRegistration } from "@/components/layout/floating-actions";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { DropdownSection } from "@/components/ui/dropdown-menu";
import { Pagination } from "@/components/ui/pagination";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { callAction } from "@/lib/action";
import { cancelContractAction, sendContractAction } from "../actions";
import { contractSources, contractStatuses } from "../labels";
import {
  CONTRACTS_PER_PAGE,
  FUNNEL_PER_PAGE,
  KIND_PARAM,
  PAGE_PARAM,
  PAGE_SIZE_PARAM,
  QUERY_PARAM,
  SOURCE_PARAM,
  STATUS_PARAM,
  activeContractsFilters,
  clearedFilters,
  defaultQuery,
  kindFilterLabels,
  kindFilterValues,
  remapPage,
  sourceFilterLabels,
  sourceFilterValues,
  statusFilterLabels,
  statusFilterValues,
  type ContractsListPage,
  type ContractsQuery,
} from "../list-options";
import type { Contract } from "../summary";
import { saveContractsView, type ContractsView } from "../view-cookie";
import { ContractsFunnel, type ContractActionsFor } from "./contracts-funnel";
import { ContractsTable } from "./contracts-table";
import styles from "./contracts-board.module.css";

export type ContractsBoardProps = {
  page: ContractsListPage;
  query: ContractsQuery;
  /** O jeito de ver que o cookie guardou: o funil por situação ou a tabela. */
  view: ContractsView;
};

const LIST_PATH = "/contratos";

/** Quanto o campo espera parar de digitar antes de refazer a busca no servidor. */
const TYPING_PAUSE = 320;

/** Quanto a prancha espera antes de pedir a página na medida da outra visão. */
const RESIZE_PAUSE = 200;

/* Os dois jeitos de ver a mesma lista, no seletor da barra: o funil primeiro, porque é o padrão daqui. */
const viewOptions = [
  { value: "funil", label: "Ver em etapas", icon: <KanbanIcon /> },
  { value: "tabela", label: "Ver em tabela", icon: <ListBulletsIcon /> },
];

/* Um clique e o arquivo desce: a rota devolve o PDF pronto com `Content-Disposition`. A âncora entra no
   documento antes do clique, porque o Safari ignora clique em elemento que não está nele, e sai depois. */
function downloadPdf(contract: Contract) {
  const link = document.createElement("a");
  link.href = `/api/contratos/${contract.id}/pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// A prancha de contratos: a barra de busca, filtros e o jeito de ver em cima, o funil por situação ou a
// tabela no meio e a paginação no pé, na receita da de orçamentos (2026-10-26, a pedido: "a visualização em
// etapas para ficar mais organizado e o modo tabela", no lugar da grade de cartões). O filtro vive na URL e
// quem faz o trabalho é o servidor; aqui ficam a espera do campo de busca, o filtro adiantado, o jeito de ver
// e o que está aberto sobre a lista, que tem endereço: a ficha (`/contratos/<id>`), o editor do rascunho
// (`/contratos/<id>/editar`, numa janela grande desde o mesmo dia) e a de criar (`/contratos/novo`). No
// celular vale sempre o funil, porque tabela é coisa de desktop. Trocar qualquer filtro volta à primeira página.
export function ContractsBoard({ page, query, view: saved }: ContractsBoardProps) {
  const router = useRouter();
  const { toast } = useToast();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [search, setSearch] = useState(query.search);
  // O filtro em vigor na tela, adiantado: a escolha marca na hora e a URL vai atrás. Quando a resposta
  // chega, o que veio da URL passa a valer, ajustado durante o render, como o React pede para prop nova.
  const [live, setLive] = useState(query);
  const [seen, setSeen] = useState(query);
  if (seen !== query) {
    setSeen(query);
    setLive(query);
  }
  const typing = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(typing.current), []);

  // O jeito de ver vive em cookie, então o servidor já manda a página certa; o estado aqui é só para a troca
  // valer no clique. No celular vale sempre o funil.
  const [view, setView] = useState<ContractsView>(saved);
  const asTable = view === "tabela" && !mobile;

  /* A ficha, o editor e o criar são páginas próprias (2026-12-07, a pedido: "mude a visualização do contrato pro
     mesmo padrão que temos em orçamento"): daqui a lista só leva até elas. */
  const openContract = useCallback((contract: Contract) => router.push(`${LIST_PATH}/${contract.id}` as Route), [router]);
  const edit = useCallback((contract: Contract) => router.push(`${LIST_PATH}/${contract.id}/editar` as Route), [router]);

  /* Enviar, reenviar e cancelar: a regra é do servidor, e a lista e a janela são refeitas por ele depois. */
  const send = useCallback(
    async (contract: Contract) => {
      const result = await callAction(sendContractAction({ id: contract.id }));
      if (!result.ok) {
        toast({ title: "Não deu para enviar", description: result.error, tone: "danger" });
        return;
      }
      toast({
        title: result.reminder ? "Convite reenviado" : "Convite enviado",
        description: result.emailed ? "As duas partes receberam o link de assinatura por e-mail." : "O e-mail não saiu neste ambiente. Copie o link de cada parte na ficha do contrato.",
        tone: result.emailed ? "success" : "warning",
      });
      router.refresh();
    },
    [toast, router],
  );

  const cancel = useCallback(
    async (contract: Contract) => {
      const result = await callAction(cancelContractAction({ id: contract.id }));
      if (!result.ok) {
        toast({ title: "Não deu para cancelar", description: result.error, tone: "danger" });
        return;
      }
      toast({ title: "Contrato cancelado", description: `${contract.reference} não pode mais ser assinado.`, tone: "neutral" });
      router.refresh();
    },
    [toast, router],
  );

  /* As ações de cada contrato, as mesmas no cartão do funil e na linha da tabela. */
  const actionsFor = useCallback<ContractActionsFor>(
    (contract) => ({
      onOpen: () => openContract(contract),
      onEdit: () => edit(contract),
      onSend: () => void send(contract),
      onDownload: () => downloadPdf(contract),
      onCancel: () => void cancel(contract),
    }),
    [openContract, edit, send, cancel],
  );

  /* `go` lê `live` por uma ref, e não pela variável do fechamento, pelo mesmo motivo da prancha de orçamentos:
     a busca com espera dispara depois, e um `live` velho apagaria o filtro escolhido nesse intervalo. */
  const liveRef = useRef(live);
  useEffect(() => {
    liveRef.current = live;
  }, [live]);

  const go = useCallback(
    (next: Partial<ContractsQuery>) => {
      const merged = { ...liveRef.current, ...next };
      setLive(merged);
      const params = new URLSearchParams();
      if (merged.search) params.set(QUERY_PARAM, merged.search);
      if (merged.status !== defaultQuery.status) params.set(STATUS_PARAM, merged.status);
      if (merged.source !== defaultQuery.source) params.set(SOURCE_PARAM, merged.source);
      if (merged.kind !== defaultQuery.kind) params.set(KIND_PARAM, merged.kind);
      if (merged.page > 1) params.set(PAGE_PARAM, String(merged.page));
      /* O tamanho padrão de cada visão fica fora da URL: o servidor já o sabe pelo cookie da visão. */
      if (merged.pageSize !== CONTRACTS_PER_PAGE && merged.pageSize !== FUNNEL_PER_PAGE) params.set(PAGE_SIZE_PARAM, String(merged.pageSize));

      const search = params.toString();
      const base = LIST_PATH;
      startTransition(() => router.replace((search ? `${base}?${search}` : base) as Route, { scroll: false }));
    },
    [router],
  );

  const changeView = (next: ContractsView) => {
    setView(next);
    saveContractsView(next);
  };

  // Cada visão pede ao servidor a página da medida dela: trinta na tabela e cem no funil. A troca só pede
  // outra página quando o tamanho muda de verdade.
  const currentSize = live.pageSize;
  const currentPage = live.page;
  useEffect(() => {
    const size = asTable ? CONTRACTS_PER_PAGE : FUNNEL_PER_PAGE;
    if (size === currentSize) return;
    const timer = window.setTimeout(() => go({ pageSize: size, page: remapPage(currentPage, currentSize, size) }), RESIZE_PAUSE);
    return () => window.clearTimeout(timer);
  }, [asTable, currentSize, currentPage, go]);

  // Cada tecla refaz a página no servidor, então o campo espera a pessoa parar de digitar.
  const onSearch = (value: string) => {
    setSearch(value);
    window.clearTimeout(typing.current);
    typing.current = window.setTimeout(() => go({ search: value, page: 1 }), TYPING_PAUSE);
  };

  const changePage = useCallback((next: number) => go({ page: next }), [go]);

  const pages = Math.max(1, Math.ceil(page.total / live.pageSize));
  const active = activeContractsFilters(live);
  const filtering = Boolean(live.search) || active.length > 0;
  /* Uma página que ficou para trás do fim (o último item dela saiu) volta para a última que existe. */
  useEffect(() => {
    if (live.page > pages) go({ page: pages });
  }, [live.page, pages, go]);
  const pastEnd = page.total > 0 && page.items.length === 0;
  /* Limpar leva a busca junto dos filtros: no vazio a pessoa quer a lista de volta inteira, e não metade. */
  const clearAll = () => {
    setSearch("");
    go({ ...clearedFilters, search: "", page: 1 });
  };

  // No celular a paginação mora na barra flutuante do menu, passando de uma página.
  useFloatingPagerRegistration(mobile && pages > 1 ? { page: live.page, pageCount: pages, onPageChange: changePage, label: "Páginas de contratos" } : null);

  /* O menu de filtros, no desenho do da base de clientes e dos projetos: situação em escolha única com a
     contagem da base inteira em cada uma, origem e tipo em escolha única. Cada escolha vale na hora e não
     fecha o menu. */
  const filterSections: DropdownSection[] = [
    {
      id: "status",
      label: "Situação",
      items: statusFilterValues.map((value) => ({
        id: `status-${value}`,
        label: statusFilterLabels[value],
        icon: value === "todos" ? undefined : contractStatuses[value].icon,
        count: value === "todos" ? undefined : page.counts[value],
        selected: live.status === value,
        keepOpen: true,
        onSelect: () => go({ status: value, page: 1 }),
      })),
    },
    {
      id: "source",
      label: "Origem",
      items: sourceFilterValues.map((value) => ({
        id: `source-${value}`,
        label: sourceFilterLabels[value],
        icon: value === "todas" ? undefined : contractSources[value].icon,
        selected: live.source === value,
        keepOpen: true,
        onSelect: () => go({ source: value, page: 1 }),
      })),
    },
    {
      id: "kind",
      label: "Tipo",
      items: kindFilterValues.map((value) => ({
        id: `kind-${value}`,
        label: kindFilterLabels[value],
        selected: live.kind === value,
        keepOpen: true,
        onSelect: () => go({ kind: value, page: 1 }),
      })),
    },
    ...(active.length > 0
      ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: ArrowCounterClockwiseIcon, onSelect: () => go(clearedFilters) }] }]
      : []),
  ];

  const range = useMemo(() => ({ page: live.page, pageSize: live.pageSize, total: page.total }), [live.page, live.pageSize, page.total]);

  const pagination = useMemo(
    () => (pages > 1 && !mobile ? <Pagination page={live.page} pageSize={live.pageSize} total={page.total} onPageChange={changePage} label="Páginas de contratos" /> : undefined),
    [pages, mobile, live.page, live.pageSize, page.total, changePage],
  );

  return (
    <div className={styles.board}>
      <PageToolbar
        search={{
          value: search,
          onChange: onSearch,
          placeholder: "Buscar contratos",
          label: "Buscar contrato por título, número, cliente ou projeto",
        }}
        filters={filterSections}
        activeFilters={active.map((filter) => ({
          id: filter.id,
          label: filter.label,
          icon: filter.icon,
          onClear: () => go({ ...filter.clear, page: 1 }),
        }))}
        view={{
          value: view,
          options: viewOptions,
          onChange: (next) => changeView(next === "tabela" ? "tabela" : "funil"),
          label: "Jeito de ver a lista",
        }}
        action={<HeaderAction label="Novo contrato" href="/contratos/novo" />}
      />

      {asTable ? (
        <ContractsTable contracts={page.items} actionsFor={actionsFor} range={range} footer={pagination} />
      ) : page.items.length === 0 ? (
        <EmptyState
          icon={SignatureIcon}
          title={pastEnd ? "Essa página não existe mais" : filtering ? "Nenhum contrato encontrado" : "Nenhum contrato ainda"}
          description={
            pastEnd
              ? "Algo saiu da lista e a página ficou para trás. Levando você para a última."
              : filtering
                ? "Nada bateu com o que você procurou. Tente outro título, número, cliente ou projeto, ou limpe a busca."
                : "Crie o primeiro contrato a partir de um orçamento aprovado, de um modelo da casa ou do zero."
          }
        >
          {!pastEnd && filtering && (
            <Button variant="secondary" size="sm" radius="md" iconStart={<ArrowCounterClockwiseIcon />} onClick={clearAll}>
              Limpar busca
            </Button>
          )}
          {!pastEnd && (
            <Button href="/contratos/novo" size="sm" radius="md" iconStart={<PlusIcon />}>
              Novo contrato
            </Button>
          )}
        </EmptyState>
      ) : (
        <div className={styles.funnel}>
          <ContractsFunnel contracts={page.items} actionsFor={actionsFor} />
        </div>
      )}

      {/* O pé do funil só existe quando há mais de uma página, e só com a barra de páginas (2026-10-29, a pedido:
          "tire esse footer, para aproveitar 100% a tela"): a contagem saiu, e com uma página só o funil vai até o
          pé da tela. Na tabela as páginas moram no pé da própria tabela. A página que ficou para trás do fim
          (`pastEnd`) mantém a barra, para a pessoa não ficar presa numa tela sem paginação. */}
      {!asTable && (pages > 1 || pastEnd) && <div className={styles.foot}>{pagination}</div>}
    </div>
  );
}
