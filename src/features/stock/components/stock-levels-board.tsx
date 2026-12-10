"use client";

import { ArrowCounterClockwiseIcon, ArrowDownLeftIcon, ArrowSquareOutIcon, ArrowUpRightIcon, ArrowsDownUpIcon, EyeIcon, FolderIcon, MinusCircleIcon, PackageIcon, PulseIcon, ScalesIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, DataTableDate, DataTableEmptyValue, DataTableMoney, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Text } from "@/components/ui/text";
import { CatalogArtwork } from "@/features/catalog/components/catalog-artwork";
import { unitQuantityLabels } from "@/features/catalog/units";
import { statusLooks, stockValue, type StockLevel, type StockLevelsData, type StockOperation, type StockStatus } from "../types";
import type { StockView } from "../view-cookie";
import { StockLevelCard } from "./stock-level-card";
import { StockLevelWindow } from "./stock-level-window";
import { StockMovementWindow } from "./stock-movement-window";
import { useStockView } from "./use-stock-view";
import styles from "./stock.module.css";

type StatusFilter = "todos" | "alerta" | StockStatus;

const PAGE_SIZE = 30;

const statusFilterLabels: Record<StatusFilter, string> = {
  todos: "Todas as situações",
  alerta: "Precisam de atenção",
  esgotado: "Esgotados",
  reservado: "Tudo reservado",
  baixo: "Estoque baixo",
  normal: "Normais",
};

/* Quem precisa de atenção vem primeiro: esgotado, tudo reservado, baixo e só depois o normal, cada grupo por nome. */
const statusOrder: Record<StockStatus, number> = { esgotado: 0, reservado: 1, baixo: 2, normal: 3 };

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

type Moving = { itemId: string | null; operation: StockOperation };

/**
 * Os saldos do estoque (2026-12-10, a pedido: "faça também a parte para controle de estoque"): cada produto que controla
 * estoque, com o que há, o que os pedidos abertos reservaram, o que sobra para vender, o aviso e o valor pelo custo
 * médio, na tabela da casa ou em cartões. Quem está esgotado ou abaixo do aviso vem primeiro, e o filtro "Precisam de
 * atenção" é o alerta de estoque baixo da tela; o sino avisa quando um movimento leva o saldo até o aviso. Abrir um
 * produto mostra o saldo e os últimos movimentos; o leque e a barra dão entrada, saída e ajuste.
 */
export function StockLevelsBoard({ levels, suppliers, view }: StockLevelsData & { view: StockView }) {
  const router = useRouter();
  const { asTable, toolbar } = useStockView("saldos", view);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("todos");
  const [category, setCategory] = useState<string | null>(null);
  const [inactive, setInactive] = useState(false);
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<StockLevel | null>(null);
  const [moving, setMoving] = useState<Moving | null>(null);

  const scope = useMemo(() => levels.filter((level) => level.active !== inactive), [levels, inactive]);
  const counts = useMemo(() => {
    const result: Record<StockStatus, number> = { esgotado: 0, reservado: 0, baixo: 0, normal: 0 };
    for (const level of scope) result[level.status] += 1;
    return result;
  }, [scope]);
  const attention = counts.esgotado + counts.reservado + counts.baixo;
  const categories = useMemo(() => [...new Set(levels.map((level) => level.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")), [levels]);

  const visible = useMemo(() => {
    const search = normalize(query.trim());
    return scope
      .filter((level) => status === "todos" || (status === "alerta" ? level.status !== "normal" : level.status === status))
      .filter((level) => !category || level.category === category)
      .filter((level) => !search || normalize(`${level.name} ${level.sku ?? ""} ${level.category} ${level.reference}`).includes(search))
      .sort((a, b) => statusOrder[a.status] - statusOrder[b.status] || a.name.localeCompare(b.name, "pt-BR"));
  }, [scope, query, status, category]);

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const shown = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const choose = <T,>(set: (value: T) => void) => (value: T) => (set(value), setPage(1));

  const move = (operation: StockOperation, itemId: string | null = null) => {
    setOpened(null);
    setMoving({ itemId, operation });
  };
  const openProduct = (level: StockLevel) => router.push(`/produtos/${level.id}` as Route);
  const openHistory = (level: StockLevel) => router.push(`/estoque/movimentacoes?produto=${level.id}` as Route);

  const filterSections: DropdownSection[] = [
    {
      id: "status",
      label: "Situação",
      items: (["todos", "alerta", "esgotado", "reservado", "baixo", "normal"] as const).map((value) => ({
        id: `status-${value}`,
        label: statusFilterLabels[value],
        icon: value === "alerta" ? PulseIcon : undefined,
        count: value === "todos" ? undefined : value === "alerta" ? attention : counts[value],
        selected: status === value,
        keepOpen: true,
        onSelect: () => choose(setStatus)(value),
      })),
    },
    ...(categories.length > 1
      ? [
          {
            id: "category",
            label: "Categoria",
            items: [
              { id: "category-all", label: "Todas as categorias", selected: category === null, keepOpen: true, onSelect: () => choose(setCategory)(null) },
              ...categories.map((name) => ({ id: `category-${name}`, label: name, icon: FolderIcon, selected: category === name, keepOpen: true, onSelect: () => choose(setCategory)(name) })),
            ],
          },
        ]
      : []),
    {
      id: "active",
      label: "Produtos",
      items: [{ kind: "toggle" as const, id: "inactive", label: "Só inativos", icon: MinusCircleIcon, checked: inactive, onChange: (on: boolean) => choose(setInactive)(on) }],
    },
    ...(status !== "todos" || category || inactive
      ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: ArrowCounterClockwiseIcon, onSelect: () => (setStatus("todos"), setCategory(null), setInactive(false), setPage(1)) }] }]
      : []),
  ];

  const activeFilters = [
    ...(status !== "todos" ? [{ id: "status", label: statusFilterLabels[status], icon: PulseIcon, onClear: () => setStatus("todos") }] : []),
    ...(category ? [{ id: "category", label: category, icon: FolderIcon, onClear: () => setCategory(null) }] : []),
    ...(inactive ? [{ id: "inactive", label: "Só inativos", icon: MinusCircleIcon, onClear: () => setInactive(false) }] : []),
  ];

  const quantity = (level: StockLevel, value: number) => `${value.toLocaleString("pt-BR")} ${unitQuantityLabels[level.unit]}`;

  const columns: DataTableColumn<StockLevel>[] = [
    {
      id: "name",
      header: "Produto",
      cell: (level) => <DataTableTitle title={level.name} caption={[level.sku, level.category].filter(Boolean).join(", ")} media={<CatalogArtwork item={level} size="xs" />} onClick={() => setOpened(level)} />,
    },
    {
      id: "onHand",
      header: "Em estoque",
      align: "end",
      sortable: true,
      sortValue: (level) => level.onHand,
      cell: (level) => (
        <Text as="span" variant="footnote" weight="medium" className={styles.number}>
          {quantity(level, level.onHand)}
        </Text>
      ),
    },
    {
      id: "committed",
      header: "Reservado",
      align: "end",
      hideBelow: "md",
      sortable: true,
      sortValue: (level) => level.committed,
      cell: (level) => (
        <Text as="span" variant="footnote" tone="secondary" className={styles.number} data-tone={level.committed === 0 ? "muted" : undefined}>
          {quantity(level, level.committed)}
        </Text>
      ),
    },
    {
      id: "available",
      header: "Disponível",
      align: "end",
      sortable: true,
      sortValue: (level) => level.available,
      cell: (level) => (
        <Text as="span" variant="footnote" weight="semibold" className={styles.number}>
          {quantity(level, level.available)}
        </Text>
      ),
    },
    {
      id: "minimum",
      header: "Aviso em",
      align: "end",
      hideBelow: "lg",
      cell: (level) => (
        <Text as="span" variant="footnote" tone="secondary" className={styles.number}>
          {quantity(level, level.minimum)}
        </Text>
      ),
    },
    {
      id: "status",
      header: "Situação",
      sortable: true,
      sortValue: (level) => statusOrder[level.status],
      cell: (level) => (
        <Badge tone={statusLooks[level.status].tone} size="sm">
          {statusLooks[level.status].label}
        </Badge>
      ),
    },
    {
      id: "value",
      header: "Valor em estoque",
      align: "end",
      hideBelow: "lg",
      sortable: true,
      sortValue: (level) => stockValue(level) ?? -1,
      cell: (level) => {
        const value = stockValue(level);
        return value === null ? <DataTableEmptyValue /> : <DataTableMoney cents={value} weight="medium" />;
      },
    },
    {
      id: "last",
      header: "Último movimento",
      hideBelow: "lg",
      sortable: true,
      sortValue: (level) => level.lastMovementDay,
      cell: (level) => (level.lastMovementDay ? <DataTableDate iso={level.lastMovementDay} /> : <DataTableEmptyValue />),
    },
  ];

  const menuOf = (level: StockLevel) => (
    <DropdownMenu
      label={`Ações de ${level.name}`}
      triggerLabel={`Abrir ações de ${level.name}`}
      size="sm"
      sections={[
        {
          id: "move",
          items: [
            { id: "entry", label: "Dar entrada", icon: ArrowDownLeftIcon, onSelect: () => move("entry", level.id) },
            ...(level.onHand > 0 ? [{ id: "exit", label: "Dar saída", icon: ArrowUpRightIcon, onSelect: () => move("exit", level.id) }] : []),
            { id: "adjust", label: "Ajustar pela contagem", icon: ScalesIcon, onSelect: () => move("adjustment", level.id) },
          ],
        },
        {
          id: "open",
          items: [
            { id: "view", label: "Ver o saldo", icon: EyeIcon, onSelect: () => setOpened(level) },
            { id: "history", label: "Ver os movimentos", icon: ArrowsDownUpIcon, onSelect: () => openHistory(level) },
            { id: "product", label: "Abrir o produto", icon: ArrowSquareOutIcon, onSelect: () => openProduct(level) },
          ],
        },
      ]}
    />
  );

  const filtered = query !== "" || activeFilters.length > 0;
  const empty = (
    <EmptyState
      icon={PackageIcon}
      title={filtered ? "Nenhum produto encontrado" : "Nenhum produto com estoque"}
      description={filtered ? "Ajuste a busca ou os filtros." : "Na ficha do produto, preencha o saldo inicial, o que cabe e o aviso. A partir daí o estoque é controlado aqui, e cada entrega de pedido dá baixa sozinha."}
    >
      {!filtered && (
        <Button variant="outline" size="sm" radius="md" iconStart={<PackageIcon />} onClick={() => router.push("/produtos" as Route)}>
          Ir para produtos
        </Button>
      )}
    </EmptyState>
  );

  const pagination = pageCount > 1 ? <Pagination page={current} pageSize={PAGE_SIZE} total={visible.length} onPageChange={setPage} label="Páginas do estoque" /> : undefined;

  return (
    <div className={styles.board}>
      <PageToolbar
        search={{ value: query, onChange: (value) => (setQuery(value), setPage(1)), placeholder: "Buscar produto", label: "Buscar produto no estoque por nome, código ou categoria" }}
        filters={filterSections}
        activeFilters={activeFilters}
        view={toolbar}
        action={<HeaderAction label="Movimentar" onClick={() => move("entry")} />}
      />

      {asTable ? (
        <div className={styles.table}>
          <DataTable label="Saldos do estoque" rows={shown} rowKey={(level) => level.id} columns={columns} fill onRowClick={setOpened} range={{ page: current, pageSize: PAGE_SIZE, total: visible.length }} footer={pagination} actions={menuOf} empty={empty} />
        </div>
      ) : (
        <div className={styles.area}>
          {shown.length === 0 ? (
            empty
          ) : (
            <ul className={styles.grid}>
              {shown.map((level) => (
                <li key={level.id}>
                  <StockLevelCard level={level} menu={menuOf(level)} onOpen={() => setOpened(level)} />
                </li>
              ))}
            </ul>
          )}
          {pagination && <div className={styles.pager}>{pagination}</div>}
        </div>
      )}

      {opened && (
        <StockLevelWindow
          key={opened.id}
          level={opened}
          onClose={() => setOpened(null)}
          onMove={(operation) => move(operation, opened.id)}
          onOpenProduct={() => openProduct(opened)}
          onOpenHistory={() => openHistory(opened)}
        />
      )}

      {moving && (
        <StockMovementWindow
          levels={levels}
          suppliers={suppliers}
          itemId={moving.itemId}
          operation={moving.operation}
          onClose={() => setMoving(null)}
          onDone={() => {
            setMoving(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
