"use client";

import { CardsIcon, CheckSquareOffsetIcon, CopySimpleIcon, PlusIcon, TableIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { DataTable, DataTableDate, DataTableStatus, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { IconButton } from "@/components/ui/icon-button";
import { EmptyState } from "@/components/ui/empty-state";
import { approvalStatuses } from "../labels";
import { approvalUrl } from "../share";
import type { ApprovalListItem } from "../summary";
import { ApprovalCard } from "./approval-card";
import styles from "./approvals.module.css";

export function ApprovalsBoard({ approvals }: { approvals: ApprovalListItem[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  /* Cartões ou tabela (2026-12-07, a pedido: "todas as páginas que têm visualização em card precisam ter em tabela"). */
  const [view, setView] = useState<"cards" | "table">("cards");
  const items = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return approvals.filter((item) => !term || `${item.title} ${item.reference} ${item.project.name}`.toLocaleLowerCase("pt-BR").includes(term));
  }, [approvals, search]);

  const openOne = (item: ApprovalListItem) => router.push(`/aprovacoes/${item.id}` as Route);

  const copy = async (item: ApprovalListItem) => {
    if (!item.latestVersion) { toast({ title: "Adicione uma versão", description: "O link será liberado quando houver algo para o cliente avaliar.", tone: "warning" }); return; }
    const url = approvalUrl(item.shareToken);
    try { await navigator.clipboard.writeText(url); toast({ title: "Link de aprovação copiado", description: "O cliente verá a versão mais recente e o histórico.", tone: "success" }); }
    catch { toast({ title: "Link de aprovação", description: url, tone: "neutral" }); }
  };

  const columns: DataTableColumn<ApprovalListItem>[] = [
    { id: "title", header: "Aprovação", sortable: true, sortValue: (item) => item.title, cell: (item) => <DataTableTitle title={item.title} caption={item.reference} /> },
    { id: "project", header: "Projeto", sortable: true, hideBelow: "md", sortValue: (item) => item.project.name, cell: (item) => <DataTableTitle title={item.project.name} caption={item.project.reference} /> },
    { id: "status", header: "Situação", sortable: true, sortValue: (item) => approvalStatuses[item.status].label, cell: (item) => <DataTableStatus tone={approvalStatuses[item.status].tone}>{approvalStatuses[item.status].label}</DataTableStatus> },
    { id: "versions", header: "Versões", align: "end", sortable: true, sortValue: (item) => item.versionCount, cell: (item) => item.versionCount },
    { id: "createdAt", header: "Criada em", sortable: true, hideBelow: "lg", sortValue: (item) => item.createdAt, cell: (item) => <DataTableDate iso={item.createdAt.slice(0, 10)} /> },
    { id: "expiresAt", header: "Link vale até", sortable: true, hideBelow: "lg", sortValue: (item) => item.expiresAt, cell: (item) => <DataTableDate iso={item.expiresAt.slice(0, 10)} /> },
  ];

  return (
    <div className={styles.board}>
      <PageToolbar
        search={{ value: search, onChange: setSearch, label: "Buscar aprovação", placeholder: "Buscar por entrega, projeto ou referência" }}
        view={{
          value: view,
          onChange: (next) => setView(next === "table" ? "table" : "cards"),
          label: "Jeito de ver as aprovações",
          options: [
            { value: "cards", label: "Cartões", icon: <CardsIcon /> },
            { value: "table", label: "Tabela", icon: <TableIcon /> },
          ],
        }}
        action={<HeaderAction label="Nova aprovação" href="/aprovacoes/nova" />}
      />
      {items.length === 0 ? (
        <EmptyState icon={CheckSquareOffsetIcon} title={search ? "Nenhuma aprovação encontrada" : "Nenhuma aprovação por aqui"} description={search ? "Tente outro termo." : "Envie uma URL ou imagens e acompanhe cada versão até a decisão do cliente."}>
          {!search && <Button href="/aprovacoes/nova" size="sm" radius="md" iconStart={<PlusIcon />}>Criar aprovação</Button>}
        </EmptyState>
      ) : view === "table" ? (
        <DataTable
          label="Aprovações"
          rows={items}
          rowKey={(item) => item.id}
          columns={columns}
          onRowClick={openOne}
          actions={(item) => (
            <IconButton label={`Copiar o link de ${item.title}`} variant="ghost" size="sm" onClick={() => void copy(item)}>
              <CopySimpleIcon />
            </IconButton>
          )}
        />
      ) : (
        <ul className={styles.grid}>
          {items.map((item) => (
            <ApprovalCard key={item.id} approval={item} onOpen={() => openOne(item)} onCopy={() => void copy(item)} />
          ))}
        </ul>
      )}
    </div>
  );
}
