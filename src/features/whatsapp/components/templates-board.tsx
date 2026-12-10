"use client";

import { ArrowCounterClockwiseIcon, ArrowsClockwiseIcon, CardsIcon, ChatTextIcon, EyeIcon, FlagIcon, MegaphoneIcon, PlusIcon, SquaresFourIcon, TableIcon, WhatsappLogoIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar, type PageToolbarFilter } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, DataTableDate, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Text } from "@/components/ui/text";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { callAction } from "@/lib/action";
import { slugify } from "@/lib/utils/slug";
import { syncTemplatesAction } from "../actions";
import { categoryLabels, templateStatusLabels, variableCount, type TemplateCategory, type TemplateStatus, type WhatsappModuleData, type WhatsappTemplate } from "../types";
import { ConnectionNotice } from "./connection-notice";
import { statusTone, TemplateWindow } from "./template-window";
import styles from "./whatsapp.module.css";

type View = "table" | "cards";

const statuses: TemplateStatus[] = ["approved", "pending", "rejected", "draft", "paused", "disabled"];
const categories: TemplateCategory[] = ["MARKETING", "UTILITY", "AUTHENTICATION"];
const dayMonth = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

/**
 * Os modelos do WhatsApp (2026-12-09, no molde das listas da casa): a busca com os filtros de situação e categoria, a
 * tabela ou os cartões, e o leque de cada modelo. Os daqui e os que a sincronização trouxe da Meta; o aprovado leva
 * direto à transmissão.
 */
export function TemplatesBoard({ data }: { data: WhatsappModuleData }) {
  const router = useRouter();
  const { toast } = useToast();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<TemplateStatus[]>([]);
  const [category, setCategory] = useState<TemplateCategory | "all">("all");
  const [view, setView] = useState<View>("table");
  const [opened, setOpened] = useState<{ key: number; template: WhatsappTemplate | null } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const term = slugify(query, 80);
  const asTable = view === "table" && !mobile;

  const rows = useMemo(
    () =>
      data.templates.filter(
        (template) =>
          (!term || slugify(`${template.name} ${template.body}`, 600).includes(term)) &&
          (picked.length === 0 || picked.includes(template.status)) &&
          (category === "all" || template.category === category),
      ),
    [data.templates, term, picked, category],
  );

  const open = (template: WhatsappTemplate | null) => setOpened((current) => ({ key: (current?.key ?? 0) + 1, template }));
  const broadcast = (template: WhatsappTemplate) => router.push(`/whatsapp/transmissoes?nova=1&modelo=${template.id}` as Route);

  const sync = async () => {
    setSyncing(true);
    const result = await callAction(syncTemplatesAction());
    setSyncing(false);
    if (!result.ok) return toast({ title: "Não deu para sincronizar", description: result.error, tone: "danger" });
    toast({ title: "Modelos sincronizados", description: `${result.data.updated} ${result.data.updated === 1 ? "modelo conferido" : "modelos conferidos"} na Meta.`, tone: "success" });
    router.refresh();
  };

  const clear = () => {
    setQuery("");
    setPicked([]);
    setCategory("all");
  };

  const active: PageToolbarFilter[] = [
    ...picked.map((status) => ({ id: `status-${status}`, label: templateStatusLabels[status], icon: FlagIcon, onClear: () => setPicked((list) => list.filter((item) => item !== status)) })),
    ...(category === "all" ? [] : [{ id: "category", label: categoryLabels[category], icon: SquaresFourIcon, onClear: () => setCategory("all") }]),
  ];
  const filtering = Boolean(term) || active.length > 0;

  const filters: DropdownSection[] = [
    {
      id: "status",
      label: "Situação",
      items: statuses.map((status) => ({
        kind: "toggle" as const,
        id: `status-${status}`,
        label: templateStatusLabels[status],
        icon: FlagIcon,
        checked: picked.includes(status),
        onChange: (on: boolean) => setPicked((list) => (on ? [...list, status] : list.filter((item) => item !== status))),
      })),
    },
    {
      id: "category",
      label: "Categoria",
      items: [
        { id: "category-all", label: "Todas as categorias", icon: SquaresFourIcon, selected: category === "all", keepOpen: true, onSelect: () => setCategory("all") },
        ...categories.map((value) => ({ id: `category-${value}`, label: categoryLabels[value], icon: SquaresFourIcon, selected: category === value, keepOpen: true, onSelect: () => setCategory(value) })),
      ],
    },
    ...(active.length > 0 ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: ArrowCounterClockwiseIcon, onSelect: clear }] }] : []),
  ];

  const menu = (template: WhatsappTemplate) => (
    <DropdownMenu
      label={`Ações de ${template.name}`}
      triggerLabel={`Abrir ações de ${template.name}`}
      size="sm"
      searchable={false}
      sections={[
        {
          id: "actions",
          items: [
            { id: "open", label: template.status === "draft" || template.status === "rejected" ? "Editar modelo" : "Ver modelo", icon: EyeIcon, onSelect: () => open(template) },
            ...(template.status === "approved" ? [{ id: "broadcast", label: "Transmitir este modelo", icon: MegaphoneIcon, onSelect: () => broadcast(template) }] : []),
          ],
        },
      ]}
    />
  );

  const columns: DataTableColumn<WhatsappTemplate>[] = [
    { id: "name", header: "Modelo", sortable: true, sortValue: (template) => template.name, cell: (template) => <DataTableTitle title={template.name} caption={`${categoryLabels[template.category]}, ${template.language}`} onClick={() => open(template)} /> },
    {
      id: "status",
      header: "Situação",
      cell: (template) => (
        <span title={template.rejectionReason ?? undefined}>
          <Badge tone={statusTone(template.status)} size="sm">
            {templateStatusLabels[template.status]}
          </Badge>
        </span>
      ),
    },
    {
      id: "body",
      header: "Mensagem",
      hideBelow: "md",
      cell: (template) => (
        <Text as="span" variant="footnote" tone="secondary" truncate>
          {template.body}
        </Text>
      ),
    },
    { id: "variables", header: "Variáveis", align: "end", hideBelow: "lg", cell: (template) => <Text as="span" variant="footnote" tone="secondary" numeric>{variableCount(template.body)}</Text> },
    { id: "updated", header: "Atualizado", hideBelow: "md", sortable: true, sortValue: (template) => template.updatedAt, cell: (template) => <DataTableDate iso={template.updatedAt.slice(0, 10)} /> },
  ];

  const empty = (
    <EmptyState icon={ChatTextIcon} title={filtering ? "Nenhum modelo encontrado" : "Nenhum modelo ainda"} description={filtering ? "Tire um filtro ou mude a busca." : "Transmissão e conversa nova só saem por modelo aprovado pela Meta. Crie o primeiro, ou sincronize para trazer os que já estão na sua conta."}>
      {filtering ? (
        <Button variant="outline" size="sm" radius="md" onClick={clear}>
          Limpar filtros
        </Button>
      ) : (
        <>
          {data.connected && (
            <Button variant="outline" size="sm" radius="md" iconStart={<ArrowsClockwiseIcon />} loading={syncing} onClick={() => void sync()}>
              Sincronizar
            </Button>
          )}
          <Button size="sm" radius="md" iconStart={<PlusIcon />} onClick={() => open(null)}>
            Criar modelo
          </Button>
        </>
      )}
    </EmptyState>
  );

  return (
    <>
      <PageToolbar
        search={{ value: query, onChange: setQuery, placeholder: "Buscar modelo ou texto", label: "Buscar modelos" }}
        filters={filters}
        activeFilters={active}
        view={{ value: view, onChange: (next) => setView(next === "cards" ? "cards" : "table"), label: "Jeito de ver os modelos", options: [{ value: "table", label: "Tabela", icon: <TableIcon /> }, { value: "cards", label: "Cartões", icon: <CardsIcon /> }] }}
        action={
          <>
            {data.connected && <HeaderAction label="Sincronizar com a Meta" variant="secondary" icon={ArrowsClockwiseIcon} loading={syncing} onClick={() => void sync()} />}
            <HeaderAction label="Novo modelo" onClick={() => open(null)} />
          </>
        }
      />
      <ConnectionNotice data={data} />
      {asTable ? (
        <DataTable label="Modelos do WhatsApp" rows={rows} rowKey={(template) => template.id} columns={columns} onRowClick={open} actions={menu} empty={empty} />
      ) : rows.length === 0 ? (
        empty
      ) : (
        <ul className={styles.grid}>
          {rows.map((template) => (
            <li key={template.id}>
              <Card
                as="article"
                flush
                title={template.name}
                icon={
                  <span className={styles.swatch}>
                    <WhatsappLogoIcon weight="fill" />
                  </span>
                }
                action={menu(template)}
              >
                <button type="button" className={styles.cardButton} onClick={() => open(template)} aria-label={`Abrir ${template.name}`}>
                  <span className={styles.sentence}>{template.body}</span>
                  <span className={styles.facts}>
                    <span>{categoryLabels[template.category]}, {template.language}</span>
                    <span>{variableCount(template.body) === 0 ? "Sem variáveis" : `${variableCount(template.body)} variáveis`}{template.buttons.length > 0 ? `, ${template.buttons.length} ${template.buttons.length === 1 ? "botão" : "botões"}` : ""}</span>
                    {template.rejectionReason && <span>Motivo da rejeição: {template.rejectionReason}</span>}
                  </span>
                  <span className={styles.foot}>
                    <span className={styles.count}>Atualizado em {dayMonth(template.updatedAt)}</span>
                    <Badge tone={statusTone(template.status)} size="sm">
                      {templateStatusLabels[template.status]}
                    </Badge>
                  </span>
                </button>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {opened && <TemplateWindow key={opened.key} template={opened.template} connected={data.connected} sender={data.sender} onClose={() => setOpened(null)} />}
    </>
  );
}
