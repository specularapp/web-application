"use client";

import { ChatTextIcon, ClipboardTextIcon, CopyIcon, EnvelopeSimpleIcon, FlagIcon, InfoIcon, LightningIcon, PaperPlaneTiltIcon, PencilSimpleIcon, PowerIcon, TrashIcon, WhatsappLogoIcon } from "@/components/ui/icon";
import { useState } from "react";
import { PageToolbar, type PageToolbarFilterSection } from "@/components/layout/page-toolbar";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { DataTable, DataTableStatus, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedWindow, WindowFields, WindowIdentity } from "@/components/ui/segmented-window";
import { Text } from "@/components/ui/text";
import { slugify } from "@/lib/utils/slug";
import { channelLabels, dateTimeLabel, eventLabels, sendStatusLabels, serviceLabels } from "../labels";
import type { DispatchRule, NpsClient, NpsSend, SendStatus } from "../types";
import styles from "./dispatch.module.css";
import type { MockSender } from "@/components/ui/message-mockup";
import { delayLabel, reminderLabel, RuleMessage } from "./rule-message";

export type RuleWindowProps = {
  rule: DispatchRule;
  surveyName: string;
  /** Todos os envios que esta regra fez ou tem na fila, os mais novos primeiro. */
  sends: NpsSend[];
  clients: Map<string, NpsClient>;
  /** A equipe que assina a mensagem. */
  sender: MockSender;
  onClose: () => void;
  onEdit: () => void;
  onToggle: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
};

const PAGE_SIZE = 8;

const sendStatuses = Object.keys(sendStatusLabels) as SendStatus[];

// A regra de disparo na janela de detalhe da casa, a mesma das configurações: a identidade no alto, curta (o
// canal, o nome com a situação e uma linha com a pesquisa e quando sai), e os segmentos Resumo (quando sai, os limites e os projetos), Mensagem (só o
// celular com a mensagem como chega ao cliente) e Envios (todos os envios dela, com a barra de busca e filtros da casa e as páginas). Editar, ligar ou desligar, duplicar e excluir
// ficam no pé da coluna.
export function RuleWindow({ rule, surveyName, sends, clients, sender, onClose, onEdit, onToggle, onDuplicate, onRemove }: RuleWindowProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [statuses, setStatuses] = useState<SendStatus[]>([]);
  const ChannelGlyph = rule.channel === "whatsapp" ? WhatsappLogoIcon : EnvelopeSimpleIcon;

  const summary = (
    <WindowFields
      sections={[
        {
          fields: [
            { label: "Pesquisa", value: surveyName, span: 2, strong: true },
            { label: "Canal", value: channelLabels[rule.channel], span: 2 },
          ],
        },
        {
          title: "Quando",
          fields: [
            { label: "Acontece", value: eventLabels[rule.event].label, span: 2 },
            { label: "Envia", value: delayLabel(rule.delayHours), span: 2 },
            { label: "Lembrete", value: reminderLabel(rule.reminderHours), span: "total" },
          ],
        },
        {
          title: "Limites",
          fields: [
            { label: "Não envia", value: `Das ${rule.quietFrom} às ${rule.quietTo}`, span: 2 },
            { label: "Não pergunta de novo por", value: `${rule.cooldownDays} dias`, span: 2 },
          ],
        },
        {
          title: "Projetos",
          fields: [
            {
              label: "Tipos de projeto",
              span: "total",
              value: (
                <span className={styles.badges}>
                  {rule.services.map((service) => (
                    <Badge key={service} tone={serviceLabels[service].tone} size="sm">
                      {serviceLabels[service].label}
                    </Badge>
                  ))}
                </span>
              ),
            },
          ],
        },
      ]}
    />
  );

  const message = (
    <section className={styles.windowMessage} aria-label="A mensagem como chega ao cliente">
      <RuleMessage rule={rule} sender={sender} />
    </section>
  );

  const columns: DataTableColumn<NpsSend>[] = [
    {
      id: "client",
      header: "Cliente",
      cell: (send) => {
        const client = clients.get(send.clientId);
        return <DataTableTitle title={client?.contact.name ?? "Cliente"} caption={client?.project.name} media={<Avatar name={client?.contact.name ?? "Cliente"} seed={send.clientId} size="xs" />} />;
      },
    },
    {
      id: "date",
      header: "Data",
      hideBelow: "md",
      cell: (send) => (
        <Text as="span" variant="footnote" tone="secondary">
          {dateTimeLabel(send.sentAt ?? send.scheduledAt)}
        </Text>
      ),
    },
    {
      id: "status",
      header: "Situação",
      cell: (send) => (
        <Badge tone={sendStatusLabels[send.status].tone} size="sm">
          {sendStatusLabels[send.status].label}
        </Badge>
      ),
    },
  ];

  const term = slugify(search.trim(), 80);
  const found = sends.filter((send) => {
    const client = clients.get(send.clientId);
    if (term && !slugify(`${client?.contact.name} ${client?.contact.company} ${client?.project.name}`, 300).includes(term)) return false;
    return statuses.length === 0 || statuses.includes(send.status);
  });
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const filtering = Boolean(term) || statuses.length > 0;

  const toggleStatus = (status: SendStatus, on: boolean) => {
    setPage(1);
    setStatuses((list) => (on ? [...list, status] : list.filter((item) => item !== status)));
  };

  const filterSections: PageToolbarFilterSection[] = [
    {
      id: "status",
      label: "Situação",
      items: sendStatuses.map((status) => ({ kind: "toggle" as const, id: `status-${status}`, label: sendStatusLabels[status].label, icon: FlagIcon, checked: statuses.includes(status), onChange: (on: boolean) => toggleStatus(status, on) })),
    },
  ];

  const activeFilters = statuses.map((status) => ({ id: `status-${status}`, label: sendStatusLabels[status].label, icon: FlagIcon, onClear: () => toggleStatus(status, false) }));

  const sendList = (
    <section className={styles.windowSends} aria-label="Envios da regra">
      <PageToolbar
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: "Buscar cliente, empresa ou projeto",
          label: "Buscar nos envios da regra",
        }}
        filters={filterSections}
        activeFilters={activeFilters}
      />
      {found.length === 0 ? (
        <Text as="p" variant="footnote" tone="secondary">
          {filtering ? "Nenhum envio com essa busca." : "Nenhum envio ainda."}
        </Text>
      ) : (
        <DataTable
          label="Envios da regra"
          rows={found.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)}
          rowKey={(send) => send.id}
          columns={columns}
          footer={pages > 1 ? <Pagination page={current} pageSize={PAGE_SIZE} total={found.length} onPageChange={setPage} label="Páginas de envios da regra" /> : undefined}
        />
      )}
    </section>
  );

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Regra de disparo"
      title={rule.name}
      identity={
        <WindowIdentity
          media={<ChannelGlyph />}
          title={rule.name}
          pills={<DataTableStatus tone={rule.active ? "success" : "neutral"}>{rule.active ? "Ligada" : "Desligada"}</DataTableStatus>}
          lines={[
            { icon: ClipboardTextIcon, label: surveyName },
            { icon: LightningIcon, label: `${eventLabels[rule.event].label}, ${delayLabel(rule.delayHours)}` },
          ]}
        />
      }
      segments={[
        { id: "resumo", label: "Resumo", icon: InfoIcon, content: summary },
        { id: "mensagem", label: "Mensagem", icon: ChatTextIcon, content: message },
        { id: "envios", label: "Envios", icon: PaperPlaneTiltIcon, count: sends.length, content: sendList },
      ]}
      actions={[
        { label: "Editar", icon: PencilSimpleIcon, onClick: onEdit },
        { label: rule.active ? "Desligar" : "Ligar", icon: PowerIcon, onClick: onToggle },
        { label: "Duplicar", icon: CopyIcon, onClick: onDuplicate },
        { label: "Excluir", icon: TrashIcon, onClick: onRemove, tone: "danger" },
      ]}
    />
  );
}
