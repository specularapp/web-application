"use client";

import { ArrowCounterClockwiseIcon, CardsIcon, ChatsCircleIcon, FunnelIcon, MegaphoneIcon, PencilSimpleIcon, PlusIcon, TableIcon, UsersThreeIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar, type PageToolbarFilter } from "@/components/layout/page-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, DataTableDate, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Text } from "@/components/ui/text";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { slugify } from "@/lib/utils/slug";
import type { SegmentRules, WhatsappModuleData, WhatsappSegment } from "../types";
import { SegmentWindow } from "./segment-window";
import styles from "./whatsapp.module.css";

type Row = WhatsappModuleData["segments"][number];
type View = "table" | "cards";

const sourceLabels: Record<SegmentRules["source"], string> = { clients: "Clientes", conversations: "Conversas", both: "Clientes e conversas" };
const kindLabels: Record<SegmentRules["kinds"][number], string> = { customer: "clientes", both: "clientes e fornecedores", supplier: "fornecedores" };
const statusLabels: Record<SegmentRules["statuses"][number], string> = { aberta: "abertas", aguardando: "aguardando", resolvida: "resolvidas" };

/** A regra em uma frase por fonte, para o cartão e a legenda da tabela. */
export function describeRules(rules: SegmentRules): string[] {
  const lines: string[] = [];
  if (rules.source !== "conversations") {
    const parts = [rules.kinds.length === 0 || rules.kinds.length === 3 ? "Todos os contatos da base" : `Só ${rules.kinds.map((kind) => kindLabels[kind]).join(" e ")}`];
    if (rules.tags.length > 0) parts.push(`com ${rules.tags.join(" ou ")}`);
    if (rules.city) parts.push(`em ${rules.city}`);
    if (rules.activeOnly) parts.push("ativos");
    if (rules.favoritesOnly) parts.push("favoritos");
    lines.push(parts.join(", "));
  }
  if (rules.source !== "clients") {
    const parts = [rules.statuses.length === 0 || rules.statuses.length === 3 ? "Todas as conversas do WhatsApp" : `Conversas ${rules.statuses.map((status) => statusLabels[status]).join(" e ")}`];
    if (rules.lastContactDays) parts.push(`com contato nos últimos ${rules.lastContactDays} dias`);
    lines.push(parts.join(", "));
  }
  return lines;
}

/**
 * Os segmentos do WhatsApp (2026-12-09, no molde das listas da casa): a busca com o filtro de fonte, a tabela ou os
 * cartões com quantos contatos a regra escolhe agora, e o leque de cada um, que leva direto a uma transmissão.
 */
export function SegmentsBoard({ data }: { data: WhatsappModuleData }) {
  const router = useRouter();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<SegmentRules["source"] | "all">("all");
  const [view, setView] = useState<View>("table");
  const [opened, setOpened] = useState<{ key: number; segment: WhatsappSegment | null } | null>(null);
  const term = slugify(query, 80);
  const asTable = view === "table" && !mobile;

  const rows = useMemo(
    () => data.segments.filter((segment) => (!term || slugify(`${segment.name} ${segment.description}`, 400).includes(term)) && (source === "all" || segment.rules.source === source)),
    [data.segments, term, source],
  );

  const open = (segment: WhatsappSegment | null) => setOpened((current) => ({ key: (current?.key ?? 0) + 1, segment }));
  const broadcast = (segment: WhatsappSegment) => router.push(`/whatsapp/transmissoes?nova=1&segmento=${segment.id}` as Route);
  const clear = () => {
    setQuery("");
    setSource("all");
  };

  const active: PageToolbarFilter[] = source === "all" ? [] : [{ id: "source", label: sourceLabels[source], icon: FunnelIcon, onClear: () => setSource("all") }];
  const filtering = Boolean(term) || active.length > 0;
  const filters: DropdownSection[] = [
    {
      id: "source",
      label: "Fonte",
      items: [
        { id: "source-all", label: "Todas as fontes", icon: FunnelIcon, selected: source === "all", keepOpen: true, onSelect: () => setSource("all") },
        ...(Object.keys(sourceLabels) as SegmentRules["source"][]).map((value) => ({ id: `source-${value}`, label: sourceLabels[value], icon: value === "conversations" ? ChatsCircleIcon : UsersThreeIcon, selected: source === value, keepOpen: true, onSelect: () => setSource(value) })),
      ],
    },
    ...(active.length > 0 ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: ArrowCounterClockwiseIcon, onSelect: clear }] }] : []),
  ];

  const menu = (segment: Row) => (
    <DropdownMenu
      label={`Ações de ${segment.name}`}
      triggerLabel={`Abrir ações de ${segment.name}`}
      size="sm"
      searchable={false}
      sections={[
        {
          id: "actions",
          items: [
            { id: "edit", label: "Editar segmento", icon: PencilSimpleIcon, onSelect: () => open(segment) },
            ...(segment.count > 0 ? [{ id: "broadcast", label: "Transmitir para este segmento", icon: MegaphoneIcon, onSelect: () => broadcast(segment) }] : []),
          ],
        },
      ]}
    />
  );

  const columns: DataTableColumn<Row>[] = [
    { id: "name", header: "Segmento", sortable: true, sortValue: (segment) => segment.name, cell: (segment) => <DataTableTitle title={segment.name} caption={segment.description || describeRules(segment.rules)[0]} onClick={() => open(segment)} /> },
    { id: "source", header: "Fonte", hideBelow: "md", cell: (segment) => <Text as="span" variant="footnote" tone="secondary">{sourceLabels[segment.rules.source]}</Text> },
    {
      id: "count",
      header: "Contatos agora",
      align: "end",
      sortable: true,
      sortValue: (segment) => segment.count,
      cell: (segment) => (
        <Text as="span" variant="footnote" weight="semibold" numeric>
          {segment.count}
        </Text>
      ),
    },
    { id: "updated", header: "Atualizado", hideBelow: "md", sortable: true, sortValue: (segment) => segment.updatedAt, cell: (segment) => <DataTableDate iso={segment.updatedAt.slice(0, 10)} /> },
  ];

  const empty = (
    <EmptyState icon={UsersThreeIcon} title={filtering ? "Nenhum segmento encontrado" : "Nenhum segmento ainda"} description={filtering ? "Tire o filtro ou mude a busca." : "O segmento escolhe quem recebe a transmissão: clientes por tipo, etiqueta e cidade, ou conversas do WhatsApp pelo último contato."}>
      {filtering ? (
        <Button variant="outline" size="sm" radius="md" onClick={clear}>
          Limpar filtros
        </Button>
      ) : (
        <Button size="sm" radius="md" iconStart={<PlusIcon />} onClick={() => open(null)}>
          Criar segmento
        </Button>
      )}
    </EmptyState>
  );

  return (
    <>
      <PageToolbar
        search={{ value: query, onChange: setQuery, placeholder: "Buscar segmento", label: "Buscar segmentos" }}
        filters={filters}
        activeFilters={active}
        view={{ value: view, onChange: (next) => setView(next === "cards" ? "cards" : "table"), label: "Jeito de ver os segmentos", options: [{ value: "table", label: "Tabela", icon: <TableIcon /> }, { value: "cards", label: "Cartões", icon: <CardsIcon /> }] }}
        action={<HeaderAction label="Novo segmento" onClick={() => open(null)} />}
      />
      {asTable ? (
        <DataTable label="Segmentos do WhatsApp" rows={rows} rowKey={(segment) => segment.id} columns={columns} onRowClick={open} actions={menu} empty={empty} />
      ) : rows.length === 0 ? (
        empty
      ) : (
        <ul className={styles.grid}>
          {rows.map((segment) => (
            <li key={segment.id}>
              <Card
                as="article"
                flush
                title={segment.name}
                icon={
                  <span className={styles.swatch}>
                    <UsersThreeIcon weight="fill" />
                  </span>
                }
                action={menu(segment)}
              >
                <button type="button" className={styles.cardButton} onClick={() => open(segment)} aria-label={`Abrir ${segment.name}`}>
                  {segment.description && <span className={styles.sentence}>{segment.description}</span>}
                  <span className={styles.facts}>
                    {describeRules(segment.rules).map((line) => (
                      <span key={line}>{line}</span>
                    ))}
                  </span>
                  <span className={styles.foot}>
                    <span className={styles.count}>
                      <strong>{segment.count}</strong>
                      {segment.count === 1 ? "contato agora" : "contatos agora"}
                    </span>
                    <Badge tone="neutral" variant="outline" size="sm">
                      {sourceLabels[segment.rules.source]}
                    </Badge>
                  </span>
                </button>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {opened && <SegmentWindow key={opened.key} segment={opened.segment} onClose={() => setOpened(null)} />}
    </>
  );
}
