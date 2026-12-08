"use client";

import {
  ArrowCounterClockwiseIcon,
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ArrowsLeftRightIcon,
  BankIcon,
  CalendarBlankIcon,
  DownloadSimpleIcon,
  InfoIcon,
  ListBulletsIcon,
  PencilSimpleIcon,
  PowerIcon,
  ScalesIcon,
  TagIcon,
  TrashIcon,
  WalletIcon,
} from "@/components/ui/icon";
import { useMemo, useState } from "react";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, DataTableDate, DataTableStatus, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import type { DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedWindow, WindowFields, WindowIdentity, type WindowAction } from "@/components/ui/segmented-window";
import { Text } from "@/components/ui/text";
import { formatMoney } from "@/lib/utils/format";
import { accountDigits, accountIdentity, accountKinds, movementOrigins, signedOf, type AccountMovement, type FinanceAccount, type MovementOrigin } from "../accounts";
import { AccountMark } from "./account-mark";
import styles from "./finance-window.module.css";
import { dateBr, dayBefore, dayYear, signedMoney } from "./money";

export type AccountWindowProps = {
  account: FinanceAccount;
  /** Os movimentos de todas as contas, do mais novo ao mais antigo; a janela fica com os desta. */
  movements: AccountMovement[];
  today: string;
  /** O segmento aberto ao abrir: o botão "Extrato" do cartão já cai nele. */
  initialSegment?: "resumo" | "extrato";
  onClose: () => void;
  onTransfer?: () => void;
  onAdjust?: () => void;
  onEdit: () => void;
  onToggle?: () => void;
  onRemove?: () => void;
};

type Period = "30" | "90" | "ano" | "tudo";

// O extrato abre com tudo, em páginas; o período é um filtro para encurtar.
const periods: Record<Period, string> = { tudo: "Desde a abertura", "30": "Últimos 30 dias", "90": "Últimos 90 dias", ano: "Este ano" };

const originValues = ["manual", "charge", "transfer", "adjustment"] as const satisfies readonly MovementOrigin[];

type Row = { movement: AccountMovement; balance: number };

const PAGE_SIZE = 10;

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

const csvCell = (value: string) => (/[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

const csvMoney = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

// A conta bancária na janela de detalhe da casa, a mesma das configurações: a identidade curta no alto (a marca
// do banco, o nome com a situação e uma linha com o banco e o saldo), o Resumo em campos e o Extrato, com a barra
// de busca e filtros da casa, a tabela com o saldo depois de cada movimento e as páginas. Transferir, ajustar o
// saldo, editar, inativar e excluir ficam no pé da coluna.
export function AccountWindow({ account, movements, today, initialSegment = "resumo", onClose, onTransfer, onAdjust, onEdit, onToggle, onRemove }: AccountWindowProps) {
  const { subtitle } = accountIdentity(account);
  const digits = accountDigits(account);

  const summary = (
    <WindowFields
      sections={[
        {
          fields: [
            { label: "Saldo atual", value: <span className={account.balance < 0 ? styles.out : undefined}>{formatMoney(account.balance)}</span>, span: 2, strong: true },
            { label: "Entrou em 30 dias", value: formatMoney(account.recentIn) },
            { label: "Saiu em 30 dias", value: formatMoney(account.recentOut) },
          ],
        },
        {
          title: "Conta",
          fields: [
            { label: "Tipo", value: accountKinds[account.kind].label, span: 2 },
            { label: "Banco", value: subtitle || "Não informado", span: 2 },
            { label: "Agência e conta", value: digits || "Não informadas", span: 2 },
            { label: "Uso", value: account.isDefault ? "Conta padrão" : account.active ? "Nos formulários e nas somas" : "Fora dos formulários e das somas", span: 2 },
          ],
        },
        {
          title: "Abertura",
          fields: [
            { label: "Saldo inicial", value: formatMoney(account.openingBalance), span: 2 },
            { label: "Desde", value: dayYear(account.openingDate), span: 2 },
          ],
        },
      ]}
    />
  );

  const actions: WindowAction[] = [
    ...(onTransfer ? [{ label: "Transferir", icon: ArrowsLeftRightIcon, onClick: onTransfer }] : []),
    ...(onAdjust ? [{ label: "Ajustar saldo", icon: ScalesIcon, onClick: onAdjust }] : []),
    { label: "Editar", icon: PencilSimpleIcon, onClick: onEdit },
    ...(onToggle ? [{ label: account.active ? "Inativar" : "Ativar", icon: PowerIcon, onClick: onToggle }] : []),
    ...(onRemove ? [{ label: "Excluir", icon: TrashIcon, onClick: onRemove, tone: "danger" as const }] : []),
  ];

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Conta bancária"
      title={account.name}
      initialSegment={initialSegment}
      identity={
        <WindowIdentity
          media={<AccountMark account={account} size="lg" />}
          title={account.name}
          pills={<DataTableStatus tone={account.active ? "success" : "neutral"}>{account.active ? "Ativa" : "Inativa"}</DataTableStatus>}
          lines={[
            { icon: BankIcon, label: subtitle || accountKinds[account.kind].label },
            { icon: WalletIcon, label: `Saldo de ${formatMoney(account.balance)}` },
          ]}
        />
      }
      segments={[
        { id: "resumo", label: "Resumo", icon: InfoIcon, content: summary },
        { id: "extrato", label: "Extrato", icon: ListBulletsIcon, content: <AccountStatement account={account} movements={movements} today={today} /> },
      ]}
      actions={actions}
    />
  );
}

/**
 * O extrato de uma conta (2026-10-27, da Le Ange): a barra da casa (busca, período, tipo e exportar) e a tabela de
 * movimentos, do mais novo ao mais antigo, com o saldo que a conta tinha logo depois de cada um. A tabela está
 * sempre na tela, com a grade e o vazio dentro dela, e abre com todos os movimentos, em páginas.
 */
function AccountStatement({ account, movements, today }: { account: FinanceAccount; movements: AccountMovement[]; today: string }) {
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<Period>("tudo");
  const [origins, setOrigins] = useState<MovementOrigin[]>([]);
  const [page, setPage] = useState(1);

  // Todos os movimentos da conta, com o saldo logo depois de cada um, do primeiro ao último
  const all = useMemo<Row[]>(() => {
    const own = movements.filter((movement) => movement.accountId === account.id).toReversed();
    const rows: Row[] = [];
    for (const movement of own) rows.push({ movement, balance: (rows.at(-1)?.balance ?? account.openingBalance) + signedOf(movement) });
    return rows;
  }, [account, movements]);

  const since = period === "30" ? dayBefore(today, 29) : period === "90" ? dayBefore(today, 89) : period === "ano" ? `${today.slice(0, 4)}-01-01` : null;
  const inPeriod = useMemo(() => all.filter((row) => !since || row.movement.date >= since), [all, since]);

  const rows = useMemo(() => {
    const search = normalize(query.trim());
    return inPeriod
      .filter((row) => (origins.length === 0 || origins.includes(row.movement.origin)) && (!search || normalize(`${row.movement.title} ${row.movement.description}`).includes(search)))
      .toReversed();
  }, [inPeriod, origins, query]);

  const choosePeriod = (value: Period) => (setPeriod(value), setPage(1));
  const toggleOrigin = (origin: MovementOrigin) => {
    setPage(1);
    setOrigins((current) => (current.includes(origin) ? current.filter((value) => value !== origin) : [...current, origin]));
  };

  const filterSections: DropdownSection[] = [
    {
      id: "period",
      label: "Período",
      items: (Object.keys(periods) as Period[]).map((value) => ({ id: `period-${value}`, label: periods[value], icon: CalendarBlankIcon, selected: period === value, keepOpen: true, onSelect: () => choosePeriod(value) })),
    },
    {
      id: "origin",
      label: "Tipo",
      items: originValues.map((value) => ({
        id: `origin-${value}`,
        label: movementOrigins[value].label,
        icon: movementOrigins[value].icon,
        count: inPeriod.filter((row) => row.movement.origin === value).length,
        selected: origins.includes(value),
        keepOpen: true,
        onSelect: () => toggleOrigin(value),
      })),
    },
    ...(origins.length > 0 || period !== "tudo" ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: ArrowCounterClockwiseIcon, onSelect: () => (setOrigins([]), choosePeriod("tudo")) }] }] : []),
  ];

  const activeFilters = [
    ...(period !== "tudo" ? [{ id: "period", label: periods[period], icon: CalendarBlankIcon, onClear: () => choosePeriod("tudo") }] : []),
    ...origins.map((origin) => ({ id: `origin-${origin}`, label: movementOrigins[origin].label, icon: TagIcon, onClear: () => toggleOrigin(origin) })),
  ];

  const exportCsv = () => {
    const lines = [
      ["Data", "Descrição", "Tipo", "Entrada", "Saída", "Saldo"],
      ...rows.map(({ movement, balance }) => [
        dateBr(movement.date),
        movement.description ? `${movement.title}: ${movement.description}` : movement.title,
        movementOrigins[movement.origin].label,
        movement.kind === "in" ? csvMoney(movement.amount) : "",
        movement.kind === "out" ? csvMoney(movement.amount) : "",
        csvMoney(balance),
      ]),
    ];
    const blob = new Blob([`﻿${lines.map((line) => line.map(csvCell).join(";")).join("\n")}`], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `extrato-${normalize(account.name).replace(/[^a-z0-9]+/g, "-")}-${today}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  /* As colunas na mesma ordem e no mesmo desenho da tabela de movimentações: o movimento com a seta do lado e a
     descrição embaixo; o valor com sinal, na cor do texto na entrada e vermelho na saída; a data; o tipo; e o
     saldo que a conta ficou logo depois, que é o que só o extrato tem. */
  const columns: DataTableColumn<Row>[] = [
    {
      id: "title",
      header: "Movimento",
      cell: ({ movement }) => (
        <DataTableTitle
          title={movement.title}
          caption={movement.description || undefined}
          media={
            <span className={styles.direction} data-kind={movement.kind} aria-hidden="true">
              {movement.kind === "in" ? <ArrowDownLeftIcon /> : <ArrowUpRightIcon />}
            </span>
          }
        />
      ),
    },
    {
      id: "value",
      header: "Valor",
      align: "end",
      cell: ({ movement }) => (
        <Text as="span" variant="footnote" weight="semibold" className={styles.amount} data-kind={movement.kind}>
          {signedMoney(signedOf(movement))}
        </Text>
      ),
    },
    { id: "date", header: "Data", cell: ({ movement }) => <DataTableDate iso={movement.date} /> },
    {
      id: "origin",
      header: "Tipo",
      hideBelow: "md",
      cell: ({ movement }) => {
        const { label, tone, icon: Glyph } = movementOrigins[movement.origin];
        return (
          <Badge tone={tone} size="sm" icon={<Glyph />}>
            {label}
          </Badge>
        );
      },
    },
    {
      id: "balance",
      header: "Saldo",
      align: "end",
      cell: ({ balance }) => (
        <Text as="span" variant="footnote" weight="medium" tone={balance < 0 ? "danger" : "secondary"} className={styles.amount}>
          {formatMoney(balance)}
        </Text>
      ),
    },
  ];

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const filtered = query !== "" || origins.length > 0 || period !== "tudo";

  return (
    <section className={styles.statement} aria-label={`Extrato de ${account.name}`}>
      <PageToolbar
        search={{ value: query, onChange: (value) => (setQuery(value), setPage(1)), placeholder: "Buscar movimento", label: "Buscar movimentos pela descrição" }}
        filters={filterSections}
        activeFilters={activeFilters}
        action={
          <Button variant="outline" size="sm" radius="md" iconStart={<DownloadSimpleIcon />} disabled={rows.length === 0} onClick={exportCsv}>
            Exportar
          </Button>
        }
      />
      <DataTable
        label={`Extrato de ${account.name}`}
        rows={rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)}
        rowKey={(row) => row.movement.id}
        columns={columns}
        footer={pageCount > 1 ? <Pagination page={current} pageSize={PAGE_SIZE} total={rows.length} onPageChange={setPage} label="Páginas do extrato" /> : undefined}
        empty={
          <EmptyState
            icon={ListBulletsIcon}
            size="sm"
            title={filtered ? "Nenhum movimento encontrado" : "Nenhum movimento no período"}
            description={filtered ? "Ajuste a busca ou os filtros." : "A conta ainda não teve entrada nem saída."}
          />
        }
      />
    </section>
  );
}
