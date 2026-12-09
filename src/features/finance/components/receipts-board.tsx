"use client";

import styled from "@emotion/styled";
import { HandCoinsIcon, ListBulletsIcon, UsersThreeIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, DataTableDate, DataTableEmptyValue, DataTableMoney, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Text } from "@/components/ui/text";
import { slugify } from "@/lib/utils/slug";
import { formatMoney } from "@/lib/utils/format";
import { agingBuckets, creditAvailable, type ClientStatement, type FinanceReceipt, type ReceiptsScreenData } from "../receipts";
import { chargeMethods } from "../labels";
import { NewReceiptWindow } from "./new-receipt-window";
import { ReceiptWindow } from "./receipt-window";
import boardStyles from "./installments-board.module.css";
import styles from "./receipts.module.css";

type View = "recebimentos" | "clientes";

/* A fatia da barra de idade: a largura é dado, e estilo em atributo é barrado pela CSP, então entra por classe gerada. */
const Slice = styled("span", { shouldForwardProp: (prop) => prop !== "share" })<{ share: number }>`
  width: ${({ share }) => share}%;
`;

const viewOptions = [
  { value: "recebimentos", label: "Ver recebimentos", icon: <ListBulletsIcon /> },
  { value: "clientes", label: "Ver conta corrente por cliente", icon: <UsersThreeIcon /> },
];

/** A idade do que o cliente deve, numa barra dividida pelas faixas; a legenda conta o valor de cada uma. */
function Aging({ statement }: { statement: ClientStatement }) {
  const total = agingBuckets.reduce((sum, bucket) => sum + statement.aging[bucket.id], 0);
  if (total === 0) return <DataTableEmptyValue />;
  const parts = agingBuckets.filter((bucket) => statement.aging[bucket.id] > 0);
  return (
    <span className={styles.cell}>
      <span className={styles.aging} role="img" aria-label={parts.map((bucket) => `${bucket.label}: ${formatMoney(statement.aging[bucket.id])}`).join(", ")}>
        {parts.map((bucket) => (
          <Slice key={bucket.id} data-bucket={bucket.id} share={(statement.aging[bucket.id] / total) * 100} />
        ))}
      </span>
      <Text as="span" variant="caption1" tone="tertiary" truncate>
        {parts.map((bucket) => `${bucket.label} ${formatMoney(statement.aging[bucket.id])}`).join(", ")}
      </Text>
    </span>
  );
}

/**
 * A tela de recebimentos (2026-12-09, no caminho do Contas a Receber do SAP B1): a lista do que entrou de cada cliente
 * e, na outra visão, a conta corrente de quem deve ou tem crédito, com o vencido por idade e o limite de crédito. O
 * botão do topo abre o recebimento; `?cliente=` na URL abre a janela já com o cliente escolhido, que é por onde a nota
 * e a ficha do cliente chegam aqui.
 */
export function ReceiptsBoard({ data, initialClientId }: { data: ReceiptsScreenData; initialClientId: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [view, setView] = useState<View>("recebimentos");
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

  const empty = (
    <EmptyState
      icon={HandCoinsIcon}
      title={term ? "Nada encontrado" : view === "recebimentos" ? "Nenhum recebimento ainda" : "Ninguém devendo"}
      description={term ? "Ajuste a busca." : view === "recebimentos" ? "Quando um cliente pagar, registre aqui: o valor reparte entre as parcelas dele e o que sobrar vira crédito." : "Os clientes com parcela em aberto, crédito ou pedido a faturar aparecem aqui."}
    />
  );

  return (
    <div className={boardStyles.board}>
      <PageToolbar
        search={{ value: query, onChange: setQuery, placeholder: view === "recebimentos" ? "Buscar recebimento ou cliente" : "Buscar cliente", label: "Buscar por número ou cliente" }}
        view={{ value: view, options: viewOptions, onChange: (next) => setView(next === "clientes" ? "clientes" : "recebimentos"), label: "Jeito de ver" }}
        action={<HeaderAction label="Novo recebimento" onClick={() => receive(null)} />}
      />
      <div className={boardStyles.table}>
        {view === "recebimentos" ? (
          <DataTable label="Recebimentos" rows={receipts} rowKey={(receipt) => receipt.id} columns={receiptColumns} fill onRowClick={setViewing} empty={empty} />
        ) : (
          <DataTable label="Conta corrente por cliente" rows={statements} rowKey={(statement) => statement.clientId} columns={statementColumns} fill empty={empty} />
        )}
      </div>
      {creating && <NewReceiptWindow key={creating.key} data={data} clientId={creating.clientId} onClose={closeCreating} />}
      {viewing && <ReceiptWindow key={viewing.id} receipt={viewing} accountName={accountName(viewing.accountId)} onClose={() => setViewing(null)} />}
    </div>
  );
}
