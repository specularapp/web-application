"use client";

import styled from "@emotion/styled";
import { memo } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { DataTable, DataTableDate, DataTableEmptyValue, DataTableMoney, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { Text } from "@/components/ui/text";
import { statusLook, type DocumentActionId, type DocumentKind } from "../kinds";
import type { SalesDocument } from "../types";
import { DocumentMenu } from "./document-menu";

export type DocumentsTableProps = {
  kind: DocumentKind;
  documents: SalesDocument[];
  onOpen: (document: SalesDocument) => void;
  onAction: (document: SalesDocument, action: DocumentActionId) => void;
};

/* A lista em tabela, na receita da de orçamentos: o documento com o número embaixo, o cliente com a foto, o total,
   a situação, a emissão, a data que manda, de onde nasceu e quem responde, com o leque na ponta. */
function DocumentsTableBase({ kind, documents, onOpen, onAction }: DocumentsTableProps) {
  const columns: DataTableColumn<SalesDocument>[] = [
    {
      id: "title",
      header: kind.singular.charAt(0).toUpperCase() + kind.singular.slice(1),
      cell: (document) => <DataTableTitle title={document.title} caption={document.number} onClick={() => onOpen(document)} />,
    },
    {
      id: "client",
      header: "Cliente",
      hideBelow: "md",
      cell: (document) => (
        <DataTableTitle
          title={document.client.company ?? document.client.name}
          caption={document.client.company ? document.client.name : undefined}
          media={<Avatar name={document.client.name} src={document.client.avatarUrl ?? undefined} size="xs" />}
        />
      ),
    },
    {
      id: "total",
      header: "Total",
      align: "end",
      sortable: true,
      sortValue: (document) => document.total,
      cell: (document) => (
        <Line>
          <DataTableMoney cents={document.total} />
          {document.installments > 1 && (
            <Text as="span" variant="caption1" tone="tertiary">
              {document.installments}x
            </Text>
          )}
        </Line>
      ),
    },
    {
      id: "status",
      header: "Situação",
      cell: (document) => {
        const look = statusLook(kind, document.status);
        return (
          <Badge tone={look.tone} size="sm" icon={<look.icon />}>
            {look.label}
          </Badge>
        );
      },
    },
    {
      id: "issuedAt",
      header: "Emissão",
      sortable: true,
      sortValue: (document) => document.issuedAt,
      hideBelow: "md",
      cell: (document) => <DataTableDate iso={document.issuedAt} />,
    },
    {
      id: "keyDate",
      header: kind.keyDateLabel,
      sortable: true,
      sortValue: (document) => document.keyDate,
      hideBelow: "lg",
      cell: (document) => (document.keyDate ? <DataTableDate iso={document.keyDate} /> : <DataTableEmptyValue />),
    },
    {
      id: "origin",
      header: kind.originLabel,
      hideBelow: "lg",
      cell: (document) =>
        document.origin ? (
          <Text as="span" variant="footnote" tone="secondary">
            {document.origin.number}
          </Text>
        ) : (
          <DataTableEmptyValue />
        ),
    },
    {
      id: "owner",
      header: "Responsável",
      hideBelow: "lg",
      cell: (document) => (
        <Person>
          <Avatar name={document.owner.name} src={document.owner.avatarUrl ?? undefined} size="xs" aria-hidden="true" />
          <Text as="span" variant="footnote" truncate>
            {document.owner.name}
          </Text>
        </Person>
      ),
    },
  ];

  return (
    <DataTable
      label={kind.title}
      columns={columns}
      rows={documents}
      rowKey={(document) => document.id}
      fill
      onRowClick={onOpen}
      actions={(document) => <DocumentMenu kind={kind} document={document} onOpen={() => onOpen(document)} onAction={(action) => onAction(document, action)} />}
    />
  );
}

export const DocumentsTable = memo(DocumentsTableBase);

const Line = styled.span`
  display: inline-flex;
  gap: var(--space-1);
  align-items: baseline;
  justify-content: flex-end;
  white-space: nowrap;
`;

const Person = styled.span`
  display: inline-flex;
  gap: var(--space-2);
  align-items: center;
  min-width: 0;
  white-space: nowrap;
`;
