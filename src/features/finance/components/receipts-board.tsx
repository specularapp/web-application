"use client";

import { ArrowCounterClockwiseIcon, HandCoinsIcon, ListBulletsIcon, UsersThreeIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar, type PageToolbarFilter } from "@/components/layout/page-toolbar";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, DataTableDate, DataTableEmptyValue, DataTableMoney, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import type { DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Text } from "@/components/ui/text";
import { slugify } from "@/lib/utils/slug";
import { formatMoney } from "@/lib/utils/format";
import { creditAvailable, type ClientStatement, type FinanceReceipt, type ReceiptsScreenData } from "../receipts";
import { chargeMethods } from "../labels";
import type { ChargesView } from "../view-cookie";
import { useFinanceView } from "./finance-view";
import { NewReceiptWindow } from "./new-receipt-window";
import { Aging, ReceiptCard, StatementCard } from "./receipt-card";
import { ReceiptWindow } from "./receipt-window";
import cards from "./finance-cards.module.css";
import boardStyles from "./installments-board.module.css";

type List = "recebimentos" | "clientes";

const lists: Record<List, { label: string; icon: typeof ListBulletsIcon }> = {
  recebimentos: { label: "Recebimentos", icon: ListBulletsIcon },
  clientes: { label: "Conta corrente por cliente", icon: UsersThreeIcon },
};

/**
 * A tela de recebimentos (2026-12-09, no caminho do Contas a Receber do SAP B1): a lista do que entrou de cada cliente
 * e, na outra visão, a conta corrente de quem deve ou tem crédito, com o vencido por idade e o limite de crédito. O
 * botão do topo abre o recebimento; `?cliente=` na URL abre a janela já com o cliente escolhido, que é por onde a nota
 * e a ficha do cliente chegam aqui. Qual das duas listas vai no filtro, e a barra troca entre tabela e cartões, como
 * as outras listas do financeiro (2026-12-10).
 */
export function ReceiptsBoard({ data, initialClientId, view }: { data: ReceiptsScreenData; initialClientId: string | null; view: ChargesView }) {
  const router = useRouter();
  const pathname = usePathname();
  const [list, setList] = useState<List>("recebimentos");
  const { asTable, toolbar } = useFinanceView("recebimentos", view);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState<{ key: number; clientId: string | null } | null>(initialClientId ? { key: 1, clientId: initialClientId } : null);
  const [viewing, setViewing] = useState<FinanceReceipt | null>(null);

  const accountName = (id: string) => data.accounts.find((account) => account.id === id)?.name ?? "Conta inativa";
  const term = slugify(query, 80);

  const receipts = useMemo(() => data.receipts.filter((receipt) => !term || slugify(`${receipt.number} ${receipt.clientName} ${receipt.clientCompany ?? ""}`, 300).includes(term)), [data.receipts, term]);
  const statements = useMemo(() => data.statements.filter((statement) => !term || slugify(`${statement.name} ${statement.company ?? ""}`, 300).includes(term)), [data.statements, term]);

  const receive = (clientId: string | null) => setCreating((current) => ({ key: (current?.key ?? 0) + 1, clientId }));
  const closeCreating = () => {
    setCreating(null);
    /* Sai o `?cliente=` da URL, para recarregar a página não abrir a janela de novo. */
    if (initialClientId) router.replace(pathname as Route);
  };

  const receiptColumns: DataTableColumn<FinanceReceipt>[] = [
    {
      id: "client",
      header: "Cliente",
      cell: (receipt) => (
        <DataTableTitle
          title={receipt.clientCompany ?? receipt.clientName}
          caption={receipt.number}
          media={<Avatar name={receipt.clientName} src={receipt.avatarUrl ?? undefined} size="xs" />}
          onClick={() => setViewing(receipt)}
        />
      ),
    },
    { id: "date", header: "Data", sortable: true, sortValue: (receipt) => receipt.date, cell: (receipt) => <DataTableDate iso={receipt.date} /> },
    { id: "amount", header: "Recebido", align: "end", sortable: true, sortValue: (receipt) => receipt.amount, cell: (receipt) => <DataTableMoney cents={receipt.amount} /> },
    { id: "credit", header: "Crédito usado", align: "end", hideBelow: "lg", cell: (receipt) => (receipt.creditUsed > 0 ? <DataTableMoney cents={receipt.creditUsed} /> : <DataTableEmptyValue />) },
    { id: "advance", header: "Sobra", align: "end", hideBelow: "lg", cell: (receipt) => (receipt.advance > 0 ? <DataTableMoney cents={receipt.advance} /> : <DataTableEmptyValue />) },
    {
      id: "method",
      header: "Forma e conta",
      hideBelow: "md",
      cell: (receipt) => (
        <Text as="span" variant="footnote" tone="secondary" truncate>
          {chargeMethods[receipt.method].label}, {accountName(receipt.accountId)}
        </Text>
      ),
    },
    {
      id: "items",
      header: "Parcelas",
      hideBelow: "md",
      cell: (receipt) =>
        receipt.allocations.length > 0 ? (
          <Text as="span" variant="footnote" tone="secondary" truncate>
            {[...new Set(receipt.allocations.map((allocation) => allocation.reference))].join(", ")}
          </Text>
        ) : (
          <DataTableEmptyValue />
        ),
    },
    {
      id: "status",
      header: "Situação",
      cell: (receipt) =>
        receipt.cancelled ? (
          <Badge tone="neutral" size="sm">
            Estornado
          </Badge>
        ) : (
          <Badge tone="success" size="sm">
            Registrado
          </Badge>
        ),
    },
  ];

  const statementColumns: DataTableColumn<ClientStatement>[] = [
    {
      id: "client",
      header: "Cliente",
      cell: (statement) => <DataTableTitle title={statement.company ?? statement.name} caption={statement.company ? statement.name : undefined} media={<Avatar name={statement.name} src={statement.avatarUrl ?? undefined} size="xs" />} />,
    },
    { id: "receivable", header: "A receber", align: "end", sortable: true, sortValue: (statement) => statement.receivable, cell: (statement) => <DataTableMoney cents={statement.receivable} /> },
    {
      id: "overdue",
      header: "Vencido",
      align: "end",
      sortable: true,
      sortValue: (statement) => statement.overdue,
      cell: (statement) =>
        statement.overdue > 0 ? (
          <Text as="span" variant="footnote" weight="semibold" tone="danger" numeric>
            {formatMoney(statement.overdue)}
          </Text>
        ) : (
          <DataTableEmptyValue />
        ),
    },
    { id: "aging", header: "Idade", hideBelow: "lg", cell: (statement) => <Aging statement={statement} /> },
    { id: "credit", header: "Crédito", align: "end", hideBelow: "md", cell: (statement) => (statement.credit > 0 ? <DataTableMoney cents={statement.credit} /> : <DataTableEmptyValue />) },
    { id: "toInvoice", header: "A faturar", align: "end", hideBelow: "lg", cell: (statement) => (statement.toInvoice > 0 ? <DataTableMoney cents={statement.toInvoice} /> : <DataTableEmptyValue />) },
    {
      id: "limit",
      header: "Limite disponível",
      align: "end",
      hideBelow: "md",
      cell: (statement) => {
        const free = creditAvailable(statement);
        if (free === null) return <DataTableEmptyValue />;
        return (
          <Text as="span" variant="footnote" tone={free < 0 ? "danger" : "secondary"} numeric>
            {formatMoney(free)} de {formatMoney(statement.creditLimit ?? 0)}
          </Text>
        );
      },
    },
    {
      id: "receive",
      header: "",
      align: "end",
      cell: (statement) =>
        statement.openItems.length > 0 || statement.credit > 0 ? (
          <Button variant="outline" size="sm" radius="md" iconStart={<HandCoinsIcon />} onClick={() => receive(statement.clientId)}>
            Receber
          </Button>
        ) : null,
    },
  ];

  const filtering = Boolean(term) || list !== "recebimentos";
  const clear = () => {
    setQuery("");
    setList("recebimentos");
  };
  const filters: DropdownSection[] = [
    {
      id: "list",
      label: "Lista",
      items: (Object.keys(lists) as List[]).map((value) => ({ id: `list-${value}`, label: lists[value].label, icon: lists[value].icon, selected: list === value, keepOpen: true, onSelect: () => setList(value) })),
    },
    ...(list !== "recebimentos" ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: ArrowCounterClockwiseIcon, onSelect: clear }] }] : []),
  ];
  const active: PageToolbarFilter[] = list === "recebimentos" ? [] : [{ id: "list", label: "Conta corrente", icon: UsersThreeIcon, onClear: () => setList("recebimentos") }];

  const empty = (
    <EmptyState
      icon={HandCoinsIcon}
      title={term ? "Nada encontrado" : list === "recebimentos" ? "Nenhum recebimento ainda" : "Ninguém devendo"}
      description={term ? "Ajuste a busca." : list === "recebimentos" ? "Quando um cliente pagar, registre aqui: o valor reparte entre as parcelas dele e o que sobrar vira crédito." : "Os clientes com parcela em aberto, crédito ou pedido a faturar aparecem aqui."}
    >
      {filtering && (
        <Button variant="outline" size="sm" radius="md" onClick={clear}>
          Limpar filtros
        </Button>
      )}
    </EmptyState>
  );

  const shown = list === "recebimentos" ? receipts.length : statements.length;

  return (
    <div className={boardStyles.board}>
      <PageToolbar
        search={{ value: query, onChange: setQuery, placeholder: list === "recebimentos" ? "Buscar recebimento ou cliente" : "Buscar cliente", label: "Buscar por número ou cliente" }}
        filters={filters}
        activeFilters={active}
        view={toolbar}
        action={<HeaderAction label="Novo recebimento" onClick={() => receive(null)} />}
      />
      {asTable ? (
        <div className={boardStyles.table}>
          {list === "recebimentos" ? (
            <DataTable label="Recebimentos" rows={receipts} rowKey={(receipt) => receipt.id} columns={receiptColumns} fill onRowClick={setViewing} empty={empty} />
          ) : (
            <DataTable label="Conta corrente por cliente" rows={statements} rowKey={(statement) => statement.clientId} columns={statementColumns} fill empty={empty} />
          )}
        </div>
      ) : (
        <div className={cards.area}>
          {shown === 0 ? (
            empty
          ) : (
            <ul className={cards.grid} aria-label={lists[list].label}>
              {list === "recebimentos"
                ? receipts.map((receipt) => (
                    <li key={receipt.id}>
                      <ReceiptCard receipt={receipt} accountName={accountName(receipt.accountId)} onOpen={() => setViewing(receipt)} />
                    </li>
                  ))
                : statements.map((statement) => (
                    <li key={statement.clientId}>
                      <StatementCard statement={statement} onReceive={() => receive(statement.clientId)} />
                    </li>
                  ))}
            </ul>
          )}
        </div>
      )}
      {creating && <NewReceiptWindow key={creating.key} data={data} clientId={creating.clientId} onClose={closeCreating} />}
      {viewing && <ReceiptWindow key={viewing.id} receipt={viewing} accountName={accountName(viewing.accountId)} onClose={() => setViewing(null)} />}
    </div>
  );
}
