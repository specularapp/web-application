"use client";

import styled from "@emotion/styled";
import { ArrowCounterClockwiseIcon, CardsIcon, EyeIcon, FlagIcon, MegaphoneIcon, TableIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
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
import type { BroadcastStatus, WhatsappBroadcast, WhatsappModuleData } from "../types";
import { BroadcastWindow, NewBroadcastWindow, type BroadcastDraft } from "./broadcast-windows";
import { ConnectionNotice } from "./connection-notice";
import styles from "./whatsapp.module.css";

type View = "table" | "cards";

const statusLook: Record<BroadcastStatus, { label: string; tone: "info" | "success" | "danger" | "neutral" }> = {
  sending: { label: "Enviando", tone: "info" },
  done: { label: "Concluída", tone: "success" },
  failed: { label: "Falhou", tone: "danger" },
  cancelled: { label: "Cancelada", tone: "neutral" },
};

const percent = (part: number, whole: number) => (whole === 0 ? "0%" : `${Math.round((part / whole) * 100)}%`);
const dayTime = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

/* A fatia da barra de andamento: a largura é dado, e estilo em atributo é barrado pela CSP. */
const Part = styled("span", { shouldForwardProp: (prop) => prop !== "share" })<{ share: number }>`
  width: ${({ share }) => share}%;
`;

/** Lidas, entregues (sem leitura), só enviadas e falhas, na mesma barra. */
function Progress({ stats }: { stats: WhatsappBroadcast["stats"] }) {
  const total = Math.max(1, stats.total);
  const parts = [
    { id: "read", value: stats.read },
    { id: "delivered", value: stats.delivered - stats.read },
    { id: "sent", value: stats.sent - stats.delivered },
    { id: "failed", value: stats.failed },
  ];
  return (
    <span className={styles.progress} role="img" aria-label={`${stats.read} lidas, ${stats.delivered} entregues, ${stats.sent} enviadas e ${stats.failed} não entregues de ${stats.total}`}>
      {parts.filter((part) => part.value > 0).map((part) => (
        <Part key={part.id} data-part={part.id} share={(part.value / total) * 100} />
      ))}
    </span>
  );
}

/**
 * As transmissões do WhatsApp (2026-12-09, no molde das listas da casa): a busca com o filtro de situação, a tabela ou os
 * cartões com o andamento (lidas, entregues, enviadas e falhas, lidos das mensagens que o webhook da Meta atualiza) e o
 * leque, que repete uma transmissão. Enquanto alguma está enviando, a lista se refaz sozinha. `?nova=1`, com `modelo` e
 * `segmento`, abre a janela de nova já preenchida: é por onde o botão da caixa e os leques de modelo e segmento chegam.
 */
export function BroadcastsBoard({ data, draft }: { data: WhatsappModuleData; draft: BroadcastDraft | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<BroadcastStatus[]>([]);
  const [view, setView] = useState<View>("table");
  const [creating, setCreating] = useState<{ key: number; draft: BroadcastDraft } | null>(draft ? { key: 1, draft } : null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const term = slugify(query, 80);
  const asTable = view === "table" && !mobile;
  const sending = data.broadcasts.some((broadcast) => broadcast.status === "sending");

  /* O andamento chega pelo banco enquanto os envios correm: a lista se refaz a cada poucos segundos, e para sozinha. */
  useEffect(() => {
    if (!sending) return;
    const timer = window.setInterval(() => router.refresh(), 4000);
    return () => window.clearInterval(timer);
  }, [sending, router]);

  const rows = useMemo(
    () => data.broadcasts.filter((broadcast) => (!term || slugify(`${broadcast.number} ${broadcast.name} ${broadcast.templateName} ${broadcast.segmentName}`, 400).includes(term)) && (picked.length === 0 || picked.includes(broadcast.status))),
    [data.broadcasts, term, picked],
  );
  const viewing = data.broadcasts.find((broadcast) => broadcast.id === viewingId) ?? null;

  const create = (next: BroadcastDraft = {}) => setCreating((current) => ({ key: (current?.key ?? 0) + 1, draft: next }));
  const repeat = (broadcast: WhatsappBroadcast) => {
    setViewingId(null);
    create({ templateId: broadcast.templateId ?? undefined, segmentId: broadcast.segmentId ?? undefined, name: `${broadcast.name} (de novo)`.slice(0, 120), variables: broadcast.variables });
  };
  const closeNew = () => {
    setCreating(null);
    if (draft) router.replace(pathname as Route);
  };
  const clear = () => {
    setQuery("");
    setPicked([]);
  };

  const active: PageToolbarFilter[] = picked.map((status) => ({ id: `status-${status}`, label: statusLook[status].label, icon: FlagIcon, onClear: () => setPicked((list) => list.filter((item) => item !== status)) }));
  const filtering = Boolean(term) || active.length > 0;
  const filters: DropdownSection[] = [
    {
      id: "status",
      label: "Situação",
      items: (Object.keys(statusLook) as BroadcastStatus[]).map((status) => ({
        kind: "toggle" as const,
        id: `status-${status}`,
        label: statusLook[status].label,
        icon: FlagIcon,
        checked: picked.includes(status),
        onChange: (on: boolean) => setPicked((list) => (on ? [...list, status] : list.filter((item) => item !== status))),
      })),
    },
    ...(active.length > 0 ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: ArrowCounterClockwiseIcon, onSelect: clear }] }] : []),
  ];

  const menu = (broadcast: WhatsappBroadcast) => (
    <DropdownMenu
      label={`Ações de ${broadcast.name}`}
      triggerLabel={`Abrir ações de ${broadcast.name}`}
      size="sm"
      searchable={false}
      sections={[
        {
          id: "actions",
          items: [
            { id: "open", label: "Ver andamento", icon: EyeIcon, onSelect: () => setViewingId(broadcast.id) },
            { id: "repeat", label: "Repetir transmissão", icon: MegaphoneIcon, onSelect: () => repeat(broadcast) },
          ],
        },
      ]}
    />
  );

  const columns: DataTableColumn<WhatsappBroadcast>[] = [
    { id: "name", header: "Transmissão", sortable: true, sortValue: (broadcast) => broadcast.name, cell: (broadcast) => <DataTableTitle title={broadcast.name} caption={`${broadcast.number}, ${broadcast.templateName}`} onClick={() => setViewingId(broadcast.id)} /> },
    { id: "segment", header: "Segmento", hideBelow: "md", cell: (broadcast) => <Text as="span" variant="footnote" tone="secondary" truncate>{broadcast.segmentName || "Segmento apagado"}</Text> },
    {
      id: "status",
      header: "Situação",
      cell: (broadcast) => (
        <Badge tone={statusLook[broadcast.status].tone} size="sm">
          {statusLook[broadcast.status].label}
        </Badge>
      ),
    },
    { id: "progress", header: "Andamento", hideBelow: "lg", cell: (broadcast) => <Progress stats={broadcast.stats} /> },
    { id: "total", header: "Contatos", align: "end", sortable: true, sortValue: (broadcast) => broadcast.stats.total, cell: (broadcast) => <Text as="span" variant="footnote" weight="semibold" numeric>{broadcast.stats.total}</Text> },
    { id: "delivered", header: "Entregues", align: "end", hideBelow: "md", cell: (broadcast) => <Text as="span" variant="footnote" tone="secondary" numeric>{percent(broadcast.stats.delivered, broadcast.stats.total)}</Text> },
    { id: "read", header: "Lidas", align: "end", hideBelow: "md", cell: (broadcast) => <Text as="span" variant="footnote" tone="secondary" numeric>{percent(broadcast.stats.read, broadcast.stats.total)}</Text> },
    { id: "started", header: "Disparo", hideBelow: "lg", sortable: true, sortValue: (broadcast) => broadcast.startedAt, cell: (broadcast) => <DataTableDate iso={broadcast.startedAt.slice(0, 10)} /> },
  ];

  const empty = (
    <EmptyState icon={MegaphoneIcon} title={filtering ? "Nenhuma transmissão encontrada" : "Nenhuma transmissão ainda"} description={filtering ? "Tire um filtro ou mude a busca." : "Escolha um modelo aprovado e um segmento: cada contato recebe a mensagem, e a resposta dele cai na conversa do WhatsApp."}>
      {filtering ? (
        <Button variant="outline" size="sm" radius="md" onClick={clear}>
          Limpar filtros
        </Button>
      ) : (
        <Button size="sm" radius="md" iconStart={<MegaphoneIcon />} onClick={() => create()}>
          Nova transmissão
        </Button>
      )}
    </EmptyState>
  );

  return (
    <>
      <PageToolbar
        search={{ value: query, onChange: setQuery, placeholder: "Buscar transmissão, modelo ou segmento", label: "Buscar transmissões" }}
        filters={filters}
        activeFilters={active}
        view={{ value: view, onChange: (next) => setView(next === "cards" ? "cards" : "table"), label: "Jeito de ver as transmissões", options: [{ value: "table", label: "Tabela", icon: <TableIcon /> }, { value: "cards", label: "Cartões", icon: <CardsIcon /> }] }}
        action={<HeaderAction label="Nova transmissão" icon={MegaphoneIcon} onClick={() => create()} />}
      />
      <ConnectionNotice data={data} />
      {asTable ? (
        <DataTable label="Transmissões do WhatsApp" rows={rows} rowKey={(broadcast) => broadcast.id} columns={columns} onRowClick={(broadcast) => setViewingId(broadcast.id)} actions={menu} empty={empty} />
      ) : rows.length === 0 ? (
        empty
      ) : (
        <ul className={styles.grid}>
          {rows.map((broadcast) => (
            <li key={broadcast.id}>
              <Card
                as="article"
                flush
                title={broadcast.name}
                icon={
                  <span className={styles.swatch}>
                    <MegaphoneIcon weight="fill" />
                  </span>
                }
                action={menu(broadcast)}
              >
                <button type="button" className={styles.cardButton} onClick={() => setViewingId(broadcast.id)} aria-label={`Ver ${broadcast.name}`}>
                  <span className={styles.facts}>
                    <span>Modelo {broadcast.templateName}</span>
                    <span>Segmento {broadcast.segmentName || "apagado"}</span>
                    <span>{dayTime(broadcast.startedAt)}, por {broadcast.createdBy}</span>
                  </span>
                  <Progress stats={broadcast.stats} />
                  <span className={styles.foot}>
                    <span className={styles.count}>
                      <strong>{broadcast.stats.total}</strong>
                      contatos, {percent(broadcast.stats.read, broadcast.stats.total)} leram
                    </span>
                    <Badge tone={statusLook[broadcast.status].tone} size="sm">
                      {statusLook[broadcast.status].label}
                    </Badge>
                  </span>
                </button>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {creating && <NewBroadcastWindow key={creating.key} data={data} draft={creating.draft} onClose={closeNew} />}
      {viewing && <BroadcastWindow key={viewing.id} broadcast={viewing} sender={data.sender} onClose={() => setViewingId(null)} onRepeat={() => repeat(viewing)} />}
    </>
  );
}
