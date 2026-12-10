"use client";

import { ArrowCounterClockwiseIcon, ArrowDownLeftIcon, ArrowSquareOutIcon, ArrowUpRightIcon, ArrowsDownUpIcon, CalendarBlankIcon, FileTextIcon, PackageIcon, ReceiptIcon, ScalesIcon, ShoppingCartIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { Badge } from "@/components/ui/badge";
import { DataTable, DataTableDate, DataTableEmptyValue, DataTableMoney, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Text } from "@/components/ui/text";
import { CatalogArtwork } from "@/features/catalog/components/catalog-artwork";
import { unitQuantityLabels } from "@/features/catalog/units";
import { dayBefore } from "@/features/finance/components/money";
import { groupOf, movementLabels, reasonLabels, type StockEntry, type StockGroup, type StockMovementsData } from "../types";
import type { StockView } from "../view-cookie";
import { StockEntryWindow } from "./stock-entry-window";
import { StockMovementCard } from "./stock-movement-card";
import { StockMovementWindow } from "./stock-movement-window";
import { useStockView } from "./use-stock-view";
import styles from "./stock.module.css";

type GroupFilter = "todos" | StockGroup;
type Period = "30" | "90" | "mes" | "ano" | "tudo";

const PAGE_SIZE = 30;
const LIST_PATH = "/estoque/movimentacoes";

const periods: Record<Period, string> = { "30": "Últimos 30 dias", "90": "Últimos 90 dias", mes: "Este mês", ano: "Este ano", tudo: "Desde o começo" };

const groups: { value: StockGroup; label: string; icon: typeof PackageIcon }[] = [
  { value: "entradas", label: "Entradas", icon: ArrowDownLeftIcon },
  { value: "saidas", label: "Saídas", icon: ArrowUpRightIcon },
  { value: "ajustes", label: "Ajustes e saldo inicial", icon: ScalesIcon },
  { value: "vendas", label: "Entregas, notas e devoluções", icon: ShoppingCartIcon },
];

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

export type StockMovementsBoardProps = StockMovementsData & {
  view: StockView;
  /** O produto que a URL pede (`?produto=`), vindo da ficha ou do leque de um saldo. */
  itemId: string | null;
  /** A janela de movimento já aberta, pelo endereço `/estoque/movimentacoes/nova`. */
  creating?: boolean;
};

/**
 * O histórico do estoque (2026-12-10): cada entrada, saída e ajuste feito à mão, com o motivo, e cada entrega, nota
 * avulsa e devolução que mexeu no saldo, com o documento. Na tabela da casa ou em cartões, filtrado por grupo, período e
 * produto. Movimento não se edita nem se apaga, como num razão: o erro se corrige com outro movimento, e o histórico
 * conta sempre a mesma soma que o saldo.
 */
export function StockMovementsBoard({ entries, levels, suppliers, today, view, itemId, creating = false }: StockMovementsBoardProps) {
  const router = useRouter();
  const { asTable, toolbar } = useStockView("movimentos", view);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<GroupFilter>("todos");
  const [item, setItem] = useState<string | null>(itemId);
  const [period, setPeriod] = useState<Period>(itemId ? "tudo" : "30");
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<StockEntry | null>(null);
  const [moving, setMoving] = useState(creating);

  const since = period === "30" ? dayBefore(today, 29) : period === "90" ? dayBefore(today, 89) : period === "mes" ? `${today.slice(0, 7)}-01` : period === "ano" ? `${today.slice(0, 4)}-01-01` : null;
  const scope = useMemo(() => entries.filter((entry) => (!since || entry.day >= since) && (!item || entry.item.id === item)), [entries, since, item]);

  const visible = useMemo(() => {
    const search = normalize(query.trim());
    return scope.filter(
      (entry) =>
        (group === "todos" || groupOf(entry.kind) === group) &&
        (!search || normalize([entry.item.name, entry.item.sku ?? "", entry.note, entry.documentNumber ?? "", entry.origin?.number ?? "", entry.supplier?.name ?? ""].join(" ")).includes(search)),
    );
  }, [scope, query, group]);

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const shown = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const choose = <T,>(set: (value: T) => void) => (value: T) => (set(value), setPage(1));

  /* O produto do filtro também vive na URL, para o voltar e o recarregar abrirem a mesma lista. */
  const chooseItem = (next: string | null) => {
    choose(setItem)(next);
    router.replace((next ? `${LIST_PATH}?produto=${next}` : LIST_PATH) as Route, { scroll: false });
  };

  const itemName = item ? (levels.find((level) => level.id === item)?.name ?? entries.find((entry) => entry.item.id === item)?.item.name ?? "Produto") : null;
  const products = useMemo(() => {
    const seen = new Map<string, string>();
    for (const entry of entries) if (!seen.has(entry.item.id)) seen.set(entry.item.id, entry.item.name);
    return [...seen].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [entries]);

  const openProduct = (entry: StockEntry) => router.push(`/produtos/${entry.item.id}` as Route);
  const openOrigin = (entry: StockEntry) => entry.origin && router.push((entry.origin.kind === "pedido" ? "/pedidos" : "/notas-fiscais") as Route);

  const closeMoving = () => {
    setMoving(false);
    if (creating) router.replace(LIST_PATH as Route, { scroll: false });
  };

  const filterSections: DropdownSection[] = [
    { id: "period", label: "Período", items: (Object.keys(periods) as Period[]).map((value) => ({ id: `period-${value}`, label: periods[value], icon: CalendarBlankIcon, selected: period === value, keepOpen: true, onSelect: () => choose(setPeriod)(value) })) },
    {
      id: "group",
      label: "Tipo",
      items: [
        { id: "group-todos", label: "Todos os movimentos", selected: group === "todos", keepOpen: true, onSelect: () => choose(setGroup)("todos") },
        ...groups.map((entry) => ({ id: `group-${entry.value}`, label: entry.label, icon: entry.icon, count: scope.filter((candidate) => groupOf(candidate.kind) === entry.value).length, selected: group === entry.value, keepOpen: true, onSelect: () => choose(setGroup)(entry.value) })),
      ],
    },
    ...(products.length > 1
      ? [
          {
            id: "item",
            label: "Produto",
            items: [
              { id: "item-all", label: "Todos os produtos", selected: item === null, keepOpen: true, onSelect: () => chooseItem(null) },
              ...products.map(([id, name]) => ({ id: `item-${id}`, label: name, icon: PackageIcon, selected: item === id, keepOpen: true, onSelect: () => chooseItem(id) })),
            ],
          },
        ]
      : []),
    ...(group !== "todos" || period !== "30" || item
      ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: ArrowCounterClockwiseIcon, onSelect: () => (setGroup("todos"), setPeriod("30"), chooseItem(null)) }] }]
      : []),
  ];

  const activeFilters = [
    ...(period !== "30" ? [{ id: "period", label: periods[period], icon: CalendarBlankIcon, onClear: () => setPeriod("30") }] : []),
    ...(group !== "todos" ? [{ id: "group", label: groups.find((entry) => entry.value === group)?.label ?? "Tipo", icon: ArrowsDownUpIcon, onClear: () => setGroup("todos") }] : []),
    ...(itemName ? [{ id: "item", label: itemName, icon: PackageIcon, onClear: () => chooseItem(null) }] : []),
  ];

  const signed = (entry: StockEntry) => `${entry.quantity > 0 ? "+" : ""}${entry.quantity.toLocaleString("pt-BR")} ${unitQuantityLabels[entry.item.unit]}`;

  const columns: DataTableColumn<StockEntry>[] = [
    {
      id: "item",
      header: "Produto",
      cell: (entry) => <DataTableTitle title={entry.item.name} caption={entry.item.sku ?? undefined} media={<CatalogArtwork item={entry.item} size="xs" />} onClick={() => setOpened(entry)} />,
    },
    {
      id: "quantity",
      header: "Quantidade",
      align: "end",
      sortable: true,
      sortValue: (entry) => entry.quantity,
      cell: (entry) => (
        <Text as="span" variant="footnote" weight="semibold" className={styles.number} data-tone={entry.quantity > 0 ? "in" : "out"}>
          {signed(entry)}
        </Text>
      ),
    },
    {
      id: "kind",
      header: "Movimento",
      cell: (entry) => (
        <Badge tone={entry.quantity > 0 ? "success" : "danger"} variant="soft" size="sm" icon={entry.quantity > 0 ? <ArrowDownLeftIcon /> : <ArrowUpRightIcon />}>
          {movementLabels[entry.kind]}
        </Badge>
      ),
    },
    {
      id: "reason",
      header: "Motivo ou documento",
      hideBelow: "md",
      cell: (entry) =>
        entry.origin ? (
          <Text as="span" variant="footnote" truncate>
            {entry.origin.number}
          </Text>
        ) : entry.reason ? (
          <Text as="span" variant="footnote" truncate>
            {reasonLabels[entry.reason]}
          </Text>
        ) : (
          <DataTableEmptyValue />
        ),
    },
    { id: "day", header: "Dia", sortable: true, sortValue: (entry) => entry.createdAt, cell: (entry) => <DataTableDate iso={entry.day} /> },
    {
      id: "supplier",
      header: "Fornecedor",
      hideBelow: "lg",
      cell: (entry) =>
        entry.supplier ? (
          <Text as="span" variant="footnote" truncate>
            {entry.supplier.name}
          </Text>
        ) : (
          <DataTableEmptyValue />
        ),
    },
    {
      id: "cost",
      header: "Custo unitário",
      align: "end",
      hideBelow: "lg",
      cell: (entry) => (entry.unitCost === null ? <DataTableEmptyValue /> : <DataTableMoney cents={entry.unitCost} weight="medium" />),
    },
    {
      id: "author",
      header: "Por",
      hideBelow: "lg",
      cell: (entry) => (
        <Text as="span" variant="footnote" tone="secondary" truncate>
          {entry.createdBy}
        </Text>
      ),
    },
  ];

  const menuOf = (entry: StockEntry) => (
    <DropdownMenu
      label={`Ações do movimento de ${entry.item.name}`}
      triggerLabel={`Abrir ações do movimento de ${entry.item.name}`}
      size="sm"
      sections={[
        {
          id: "actions",
          items: [
            { id: "view", label: "Ver o movimento", icon: ReceiptIcon, onSelect: () => setOpened(entry) },
            { id: "product", label: "Abrir o produto", icon: ArrowSquareOutIcon, onSelect: () => openProduct(entry) },
            ...(entry.origin ? [{ id: "origin", label: entry.origin.kind === "pedido" ? "Abrir os pedidos" : "Abrir as notas", icon: FileTextIcon, onSelect: () => openOrigin(entry) }] : []),
            { id: "only", label: "Só deste produto", icon: PackageIcon, onSelect: () => chooseItem(entry.item.id) },
          ],
        },
      ]}
    />
  );

  const filtered = query !== "" || activeFilters.length > 0;
  const empty = (
    <EmptyState
      icon={ArrowsDownUpIcon}
      title={filtered ? "Nenhum movimento encontrado" : "Nenhum movimento no período"}
      description={filtered ? "Ajuste a busca ou os filtros." : "As entradas, saídas e ajustes aparecem aqui, junto das entregas de pedido, notas avulsas e devoluções que mexeram no saldo."}
    />
  );

  const pagination = pageCount > 1 ? <Pagination page={current} pageSize={PAGE_SIZE} total={visible.length} onPageChange={setPage} label="Páginas de movimentos" /> : undefined;

  return (
    <div className={styles.board}>
      <PageToolbar
        search={{ value: query, onChange: (value) => (setQuery(value), setPage(1)), placeholder: "Buscar movimento", label: "Buscar movimento por produto, código, documento, fornecedor ou observação" }}
        filters={filterSections}
        activeFilters={activeFilters}
        view={toolbar}
        action={<HeaderAction label="Nova movimentação" onClick={() => setMoving(true)} />}
      />

      {asTable ? (
        <div className={styles.table}>
          <DataTable label="Movimentos do estoque" rows={shown} rowKey={(entry) => entry.id} columns={columns} fill onRowClick={setOpened} range={{ page: current, pageSize: PAGE_SIZE, total: visible.length }} footer={pagination} actions={menuOf} empty={empty} />
        </div>
      ) : (
        <div className={styles.area}>
          {shown.length === 0 ? (
            empty
          ) : (
            <ul className={styles.grid}>
              {shown.map((entry) => (
                <li key={entry.id}>
                  <StockMovementCard entry={entry} menu={menuOf(entry)} onOpen={() => setOpened(entry)} />
                </li>
              ))}
            </ul>
          )}
          {pagination && <div className={styles.pager}>{pagination}</div>}
        </div>
      )}

      {opened && <StockEntryWindow key={opened.id} entry={opened} onClose={() => setOpened(null)} onOpenProduct={() => openProduct(opened)} onOpenOrigin={opened.origin ? () => openOrigin(opened) : undefined} />}

      {moving && (
        <StockMovementWindow
          levels={levels}
          suppliers={suppliers}
          itemId={item}
          onClose={closeMoving}
          onDone={() => {
            closeMoving();
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
