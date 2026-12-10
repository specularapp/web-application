"use client";

import styled from "@emotion/styled";
import {
  ArrowClockwiseIcon,
  CardsIcon,
  ChatTextIcon,
  CopyIcon,
  CopySimpleIcon,
  EnvelopeSimpleIcon,
  EyeIcon,
  FlagIcon,
  LightningIcon,
  LinkIcon,
  PaperPlaneTiltIcon,
  PencilSimpleIcon,
  PlusIcon,
  PowerIcon,
  TableIcon,
  TrashIcon,
  type Icon,
  WhatsappLogoIcon,
  XCircleIcon,
} from "@/components/ui/icon";
import type { Route } from "next";
import { useMemo, useState, type CSSProperties } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar, type PageToolbarFilter } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Text } from "@/components/ui/text";
import { callAction } from "@/lib/action";
import { slugify } from "@/lib/utils/slug";
import { cancelSendAction, deleteRuleAction, resendSendAction, saveRuleAction, sendLinkAction, setRuleActiveAction } from "../actions";
import { DAY, channelLabels, dateTimeLabel, eventLabels, fillSurveyText, formatCount, formatShare, sendStatusLabels, serviceLabels } from "../labels";
import type { DispatchRule, NpsChannel, NpsData, NpsSend, SendStatus } from "../types";
import styles from "./dispatch.module.css";
import { NPS_BASE } from "./parts";
import type { MockSender } from "@/components/ui/message-mockup";
import { blankRule, RuleDialog } from "./rule-dialog";
import { delayLabel } from "./rule-message";
import { RuleWindow } from "./rule-window";
import { SendDialog } from "./send-dialog";

type View = "rules" | "sends";

const PAGE_SIZE = 20;
const channelGlyphs: Record<NpsChannel, Icon> = { email: EnvelopeSimpleIcon, whatsapp: WhatsappLogoIcon, link: LinkIcon };
const channelHues: Record<NpsChannel, string> = { email: "var(--sys-blue)", whatsapp: "var(--color-whatsapp)", link: "var(--sys-gray)" };
const filterableStatuses: SendStatus[] = ["scheduled", "sent", "delivered", "read", "answered", "failed", "cancelled"];

const CardButton = styled.button`
  display: grid;
  gap: var(--space-3);
  width: 100%;
  height: 100%;
  padding: var(--space-4);
  font: inherit;
  color: inherit;
  text-align: start;
  cursor: pointer;
  background: none;
  border: 0;
  transition: background-color var(--duration-fast) var(--ease-standard);

  &:hover {
    background-color: var(--color-fill-quaternary);
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: -2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const share = (part: number, total: number) => (total > 0 ? (part / total) * 100 : 0);


/**
 * Os disparos do NPS, uma parte por página (2026-12-06, a pedido: "otimize ao máximo, botões no topo, tire os
 * seletores"): em Disparos, as regras que mandam a pesquisa sozinhas, em tabela ou cartões; em Envios, os que já
 * saíram e os da fila numa lista só, com a situação no filtro. As métricas saíram, porque os números moram em
 * Resultados, e a ação de cada parte fica no topo fixo.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function DispatchBoard({ data, part: view, sender }: { data: NpsData; part: View; sender: MockSender }) {
  const { toast } = useToast();
  const [rulesView, setRulesView] = useState<"table" | "cards">("table");
  const [rules, setRules] = useState(data.rules);
  const [sends, setSends] = useState(data.sends);
  const [seen, setSeen] = useState(data);
  if (seen !== data) {
    setSeen(data);
    setRules(data.rules);
    setSends(data.sends);
  }
  const [search, setSearch] = useState("");
  const [statuses, setStatuses] = useState<SendStatus[]>([]);
  const [channel, setChannel] = useState<NpsChannel | "all">("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<DispatchRule | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [sending, setSending] = useState(false);
  const [removing, setRemoving] = useState<DispatchRule | null>(null);

  const clientsById = useMemo(() => new Map(data.clients.map((client) => [client.id, client])), [data.clients]);
  const surveyNames = useMemo(() => new Map(data.surveys.map((survey) => [survey.id, survey.name])), [data.surveys]);
  const surveyName = (id: string) => surveyNames.get(id) ?? "Pesquisa";
  const ruleName = (id: string | null) => (id ? (rules.find((rule) => rule.id === id)?.name ?? "Regra removida") : "Envio manual");
  const now = Date.parse(data.now);

  const sent = useMemo(() => sends.filter((send) => send.status !== "scheduled"), [sends]);
  const queue = useMemo(() => sends.filter((send) => send.status === "scheduled").toSorted((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)), [sends]);

  const rows = useMemo(() => {
    const term = slugify(search.trim(), 80);
    return [...queue, ...sent].filter((send) => {
      const client = clientsById.get(send.clientId);
      if (term && !slugify(`${client?.contact.name} ${client?.contact.company} ${client?.contact.email} ${client?.project.name}`, 300).includes(term)) return false;
      if (statuses.length > 0 && !statuses.includes(send.status)) return false;
      if (channel !== "all" && send.channel !== channel) return false;
      return true;
    });
  }, [queue, sent, search, statuses, channel, clientsById]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const pageRows = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const visibleRules = useMemo(() => {
    const term = slugify(search.trim(), 80);
    return rules.filter((rule) => !term || slugify(`${rule.name} ${rule.message} ${surveyNames.get(rule.surveyId) ?? ""}`, 300).includes(term));
  }, [rules, search, surveyNames]);

  const ruleStats = (id: string) => {
    const list = sent.filter((send) => send.ruleId === id && send.sentAt && now - Date.parse(send.sentAt) < 30 * DAY);
    return { sent: list.length, answered: list.filter((send) => send.status === "answered").length };
  };


  const viewing = viewingId ? (rules.find((rule) => rule.id === viewingId) ?? null) : null;
  const duplicateOf = (rule: DispatchRule): DispatchRule => ({ ...rule, id: `${rule.id}-copia-${rules.length + 1}`, name: `${rule.name} (cópia)`, active: false });

  const openEditor = (rule: DispatchRule) => {
    setEditorKey((key) => key + 1);
    setEditing(rule);
  };

  const saveRule = async (rule: DispatchRule): Promise<string | undefined> => {
    const exists = UUID.test(rule.id) && rules.some((item) => item.id === rule.id);
    const { id: _local, ...fields } = rule;
    const result = await callAction(saveRuleAction({ ...fields, id: exists ? rule.id : null }));
    if (!result.ok) return result.error;
    setRules((current) => (exists ? current.map((item) => (item.id === rule.id ? rule : item)) : [...current, { ...rule, id: result.data.id }]));
    setEditing(null);
    toast({ title: exists ? "Regra salva" : "Regra criada", description: rule.active ? `${delayLabel(rule.delayHours)} ${eventLabels[rule.event].after}.` : "Ela fica desligada até você ligar.", tone: "success", feedback: false });
    return undefined;
  };

  const toggleRule = async (rule: DispatchRule) => {
    setRules((current) => current.map((item) => (item.id === rule.id ? { ...item, active: !rule.active } : item)));
    const result = await callAction(setRuleActiveAction({ id: rule.id, active: !rule.active }));
    if (!result.ok) {
      setRules((current) => current.map((item) => (item.id === rule.id ? { ...item, active: rule.active } : item)));
      return toast({ title: "Não deu para mudar a regra", description: result.error, tone: "danger" });
    }
    toast({ title: rule.active ? "Regra desligada" : "Regra ligada", description: rule.active ? "Os próximos eventos não disparam a pesquisa." : "Os próximos eventos já disparam a pesquisa.", tone: "success", feedback: false });
  };

  const resend = async (send: NpsSend, name: string) => {
    const result = await callAction(resendSendAction({ id: send.id }));
    if (!result.ok) return toast({ title: "O envio não saiu", description: result.error, tone: "danger" });
    toast({ title: send.status === "failed" ? "Envio refeito" : "Lembrete enviado", description: `${name} recebe a pesquisa de novo.`, tone: "success", feedback: false });
  };

  const cancel = async (send: NpsSend, name: string) => {
    const result = await callAction(cancelSendAction({ id: send.id }));
    if (!result.ok) return toast({ title: "Não deu para cancelar", description: result.error, tone: "danger" });
    updateSend(send.id, { status: "cancelled" });
    toast({ title: "Envio cancelado", description: `${name} não vai receber a pesquisa.`, tone: "success", feedback: false });
  };

  const copy = async (send: NpsSend) => {
    const link = await callAction(sendLinkAction({ id: send.id }));
    if (!link.ok) return toast({ title: "Não deu para pegar o link", description: link.error, tone: "danger" });
    const url = link.data.url;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copiado", description: "O link é pessoal e aceita uma resposta.", tone: "success", feedback: false });
    } catch {
      toast({ title: "Link da pesquisa", description: url, tone: "neutral" });
    }
  };

  const updateSend = (id: string, patch: Partial<NpsSend>) => setSends((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const ruleMenu = (rule: DispatchRule): DropdownSection[] => [
    {
      id: "open",
      items: [
        { id: "view", label: "Ver regra", icon: EyeIcon, onSelect: () => setViewingId(rule.id) },
        { id: "edit", label: "Editar regra", icon: PencilSimpleIcon, onSelect: () => openEditor(rule) },
      ],
    },
    { id: "state", label: "Situação", items: [{ id: "toggle", label: rule.active ? "Desligar" : "Ligar", icon: PowerIcon, onSelect: () => toggleRule(rule) }] },
    { id: "more", label: "Mais ações", items: [{ id: "duplicate", label: "Duplicar", icon: CopyIcon, onSelect: () => openEditor(duplicateOf(rule)) }] },
    { id: "danger", items: [{ id: "delete", label: "Excluir regra", icon: TrashIcon, tone: "danger", onSelect: () => setRemoving(rule) }] },
  ];

  const sendMenu = (send: NpsSend): DropdownSection[] => {
    const name = clientsById.get(send.clientId)?.contact.name ?? "O cliente";
    return [
      {
        id: "open",
        items: [
          { id: "copy", label: "Copiar link pessoal", icon: CopySimpleIcon, onSelect: () => void copy(send) },
          ...(send.responseId ? [{ id: "response", label: "Ver a resposta", icon: ChatTextIcon, href: `${NPS_BASE}/respostas?id=${send.responseId}` as Route }] : []),
        ],
      },
      ...(send.status === "failed" || send.status === "delivered" || send.status === "read" || send.status === "sent"
        ? [{ id: "resend", label: "Envio", items: [{ id: "resend", label: send.status === "failed" ? "Tentar de novo" : "Mandar lembrete", icon: ArrowClockwiseIcon, onSelect: () => void resend(send, name) }] }]
        : []),
      ...(send.status === "scheduled"
        ? [{ id: "danger", items: [{ id: "cancel", label: "Cancelar envio", icon: XCircleIcon, tone: "danger" as const, onSelect: () => void cancel(send, name) }] }]
        : []),
    ];
  };

  const columns: DataTableColumn<NpsSend>[] = [
    {
      id: "client",
      header: "Cliente",
      sortable: true,
      sortValue: (send) => clientsById.get(send.clientId)?.contact.name ?? "",
      cell: (send) => {
        const client = clientsById.get(send.clientId);
        return <DataTableTitle title={client?.contact.name ?? "Cliente"} caption={client?.contact.company} media={<Avatar name={client?.contact.name ?? "Cliente"} seed={send.clientId} size="xs" />} />;
      },
    },
    { id: "project", header: "Projeto", hideBelow: "lg", cell: (send) => <Text as="span" variant="footnote" tone="secondary">{clientsById.get(send.clientId)?.project.name}</Text> },
    {
      id: "channel",
      header: "Canal",
      cell: (send) => {
        const Glyph = channelGlyphs[send.channel];
        return (
          <span className={styles.inline}>
            <Glyph aria-hidden="true" style={{ color: channelHues[send.channel] }} />
            {channelLabels[send.channel]}
          </span>
        );
      },
    },
    { id: "origin", header: "Origem", hideBelow: "lg", cell: (send) => <Text as="span" variant="footnote" tone="secondary">{ruleName(send.ruleId)}</Text> },
    { id: "date", header: "Data", sortable: true, sortValue: (send) => send.sentAt ?? send.scheduledAt, cell: (send) => <Text as="span" variant="footnote" tone="secondary">{dateTimeLabel(send.sentAt ?? send.scheduledAt)}</Text> },
    {
      id: "status",
      header: "Situação",
      cell: (send) => (
        <span className={styles.badges} title={send.error || undefined}>
          <Badge tone={sendStatusLabels[send.status].tone} size="sm">
            {sendStatusLabels[send.status].label}
          </Badge>
          {send.reminded && (
            <Badge tone="neutral" variant="outline" size="sm">
              Lembrete
            </Badge>
          )}
        </span>
      ),
    },
  ];


  const activeFilters: PageToolbarFilter[] = [
    ...statuses.map((status) => ({ id: `status-${status}`, label: sendStatusLabels[status].label, icon: FlagIcon, onClear: () => setStatuses((list) => list.filter((item) => item !== status)) })),
    ...(channel === "all" ? [] : [{ id: "channel", label: channelLabels[channel], icon: channelGlyphs[channel], onClear: () => setChannel("all") }]),
  ];
  const filtering = Boolean(search.trim()) || activeFilters.length > 0;
  const clear = () => {
    setSearch("");
    setStatuses([]);
    setChannel("all");
  };

  const filterSections: DropdownSection[] = [
    ...(view === "sends"
      ? [
          {
            id: "status",
            label: "Situação",
            items: filterableStatuses.map((status) => ({ kind: "toggle" as const, id: `status-${status}`, label: sendStatusLabels[status].label, icon: FlagIcon, checked: statuses.includes(status), onChange: (on: boolean) => { setPage(1); setStatuses((list) => (on ? [...list, status] : list.filter((item) => item !== status))); } })),
          },
        ]
      : []),
    {
      id: "channel",
      label: "Canal",
      items: (["all", "email", "whatsapp", "link"] as const).map((value) => ({ id: `channel-${value}`, label: value === "all" ? "Todos os canais" : channelLabels[value], icon: value === "all" ? PaperPlaneTiltIcon : channelGlyphs[value], selected: channel === value, keepOpen: true, onSelect: () => { setPage(1); setChannel(value); } })),
    },
  ];

  const ruleColumns: DataTableColumn<DispatchRule>[] = [
    {
      id: "name",
      header: "Regra",
      sortable: true,
      sortValue: (rule) => rule.name,
      cell: (rule) => <DataTableTitle title={rule.name} caption={`${delayLabel(rule.delayHours)} ${eventLabels[rule.event].after}`} onClick={() => setViewingId(rule.id)} />,
    },
    {
      id: "channel",
      header: "Canal",
      cell: (rule) => {
        const Glyph = channelGlyphs[rule.channel];
        return (
          <span className={styles.inline}>
            <Glyph aria-hidden="true" style={{ color: channelHues[rule.channel] }} />
            {channelLabels[rule.channel]}
          </span>
        );
      },
    },
    { id: "survey", header: "Pesquisa", hideBelow: "md", cell: (rule) => <Text as="span" variant="footnote" tone="secondary">{surveyName(rule.surveyId)}</Text> },
    {
      id: "services",
      header: "Projetos",
      hideBelow: "lg",
      cell: (rule) => <Text as="span" variant="footnote" tone="secondary">{rule.services.length >= 4 ? "Todos" : rule.services.map((service) => serviceLabels[service].label).join(", ")}</Text>,
    },
    { id: "sent", header: "Envios em 30 dias", align: "end", sortable: true, sortValue: (rule) => ruleStats(rule.id).sent, cell: (rule) => formatCount(ruleStats(rule.id).sent) },
    {
      id: "answered",
      header: "Responderam",
      align: "end",
      hideBelow: "md",
      sortable: true,
      sortValue: (rule) => share(ruleStats(rule.id).answered, ruleStats(rule.id).sent),
      cell: (rule) => {
        const stats = ruleStats(rule.id);
        return stats.sent > 0 ? formatShare(share(stats.answered, stats.sent)) : <Text as="span" variant="footnote" tone="tertiary">Sem envios</Text>;
      },
    },
    {
      id: "active",
      header: "Situação",
      cell: (rule) => (
        <Badge tone={rule.active ? "success" : "neutral"} size="sm">
          {rule.active ? "Ligada" : "Desligada"}
        </Badge>
      ),
    },
  ];

  return (
    <div className={styles.board}>
      <div className={styles.panel}>
        <PageToolbar
          search={{ value: search, onChange: (value) => { setSearch(value); setPage(1); }, placeholder: view === "rules" ? "Buscar regra, mensagem ou pesquisa" : "Buscar cliente, empresa ou projeto", label: view === "rules" ? "Buscar regras" : "Buscar envios" }}
          filters={view === "rules" ? undefined : filterSections}
          activeFilters={view === "rules" ? undefined : activeFilters}
          view={
            view === "rules"
              ? {
                  value: rulesView,
                  onChange: (next) => setRulesView(next === "cards" ? "cards" : "table"),
                  label: "Jeito de ver as regras",
                  options: [
                    { value: "table", label: "Tabela", icon: <TableIcon /> },
                    { value: "cards", label: "Cartões", icon: <CardsIcon /> },
                  ],
                }
              : undefined
          }
          action={
            view === "rules" ? (
              <HeaderAction label="Nova regra" onClick={() => openEditor(blankRule(data.surveys, rules.length + 1))} />
            ) : (
              <HeaderAction label="Enviar pesquisa" onClick={() => setSending(true)} />
            )
          }
        />

        {view === "rules" &&
          (visibleRules.length === 0 ? (
            <EmptyState icon={LightningIcon} title={filtering ? "Nenhuma regra encontrada" : "Nenhuma regra ainda"} description={filtering ? "Tente outro nome, mensagem ou pesquisa." : "Crie a primeira: dois dias depois da conclusão do projeto, por e-mail."}>
              {filtering && (
                <Button variant="outline" size="sm" radius="md" onClick={clear}>
                  Limpar busca
                </Button>
              )}
              <Button size="sm" radius="md" iconStart={<PlusIcon />} onClick={() => openEditor(blankRule(data.surveys, rules.length + 1))}>
                Criar regra
              </Button>
            </EmptyState>
          ) : rulesView === "table" ? (
            <DataTable
              label="Regras de disparo"
              rows={visibleRules}
              rowKey={(rule) => rule.id}
              columns={ruleColumns}
              onRowClick={(rule) => setViewingId(rule.id)}
              actions={(rule) => <DropdownMenu label={`Ações de ${rule.name}`} triggerLabel={`Abrir ações de ${rule.name}`} sections={ruleMenu(rule)} />}
            />
          ) : (
            <ul className={styles.grid}>
              {visibleRules.map((rule) => {
                const stats = ruleStats(rule.id);
                const Glyph = channelGlyphs[rule.channel];
                return (
                  <li key={rule.id}>
                    <Card
                      as="article"
                      flush
                      title={rule.name}
                      icon={
                        <span className={styles.channelSwatch} style={{ "--swatch": channelHues[rule.channel] } as CSSProperties}>
                          <Glyph weight="fill" />
                        </span>
                      }
                      action={<DropdownMenu label={`Ações de ${rule.name}`} triggerLabel={`Abrir ações de ${rule.name}`} sections={ruleMenu(rule)} />}
                    >
                      <CardButton type="button" onClick={() => setViewingId(rule.id)} aria-label={`Ver ${rule.name}`}>
                        <span className={styles.sentence}>
                          {delayLabel(rule.delayHours)} {eventLabels[rule.event].after}, por {rule.channel === "email" ? "e-mail" : "WhatsApp"}.
                        </span>
                        <span className={styles.rules}>
                          <span>Pesquisa {surveyName(rule.surveyId)}</span>
                          <span>{rule.services.length >= 4 ? "Todos os projetos" : rule.services.map((service) => serviceLabels[service].label).join(", ")}</span>
                          <span>{rule.channel === "email" ? `Assunto “${fillSurveyText(rule.message, { name: "Helena", project: "Rebranding" })}”` : "Modelo com botão para a pesquisa"}</span>
                          <span>
                            Silêncio das {rule.quietFrom} às {rule.quietTo}, não repete por {rule.cooldownDays} dias
                          </span>
                        </span>
                        <span className={styles.foot}>
                          <span className={styles.count}>
                            <strong>{formatCount(stats.sent)}</strong>
                            {stats.sent === 1 ? "envio em 30 dias" : "envios em 30 dias"}
                          </span>
                          {stats.sent > 0 && (
                            <Badge tone="success" variant="outline" size="sm">
                              {formatShare(share(stats.answered, stats.sent))} responderam
                            </Badge>
                          )}
                          <Badge tone={rule.active ? "success" : "neutral"} size="sm">
                            {rule.active ? "Ligada" : "Desligada"}
                          </Badge>
                        </span>
                      </CardButton>
                    </Card>
                  </li>
                );
              })}
            </ul>
          ))}

        {view === "sends" && (
          <DataTable
            label="Envios"
            rows={pageRows}
            rowKey={(send) => send.id}
            columns={columns}
            actions={(send) => <DropdownMenu label={`Ações do envio para ${clientsById.get(send.clientId)?.contact.name ?? "o cliente"}`} triggerLabel="Abrir ações do envio" sections={sendMenu(send)} />}
            range={{ page: current, pageSize: PAGE_SIZE, total: rows.length }}
            footer={pages > 1 ? <Pagination page={current} pageSize={PAGE_SIZE} total={rows.length} onPageChange={setPage} label="Páginas dos envios" /> : undefined}
            empty={
              <EmptyState icon={PaperPlaneTiltIcon} size="sm" title={filtering ? "Nenhum envio neste filtro" : "Nenhum envio ainda"} description={filtering ? "Tire um filtro ou mude a busca." : "Ligue uma regra ou envie uma pesquisa à mão."}>
                {filtering ? (
                  <Button variant="outline" size="sm" radius="md" onClick={clear}>
                    Limpar filtros
                  </Button>
                ) : (
                  <Button size="sm" radius="md" iconStart={<PaperPlaneTiltIcon />} onClick={() => setSending(true)}>
                    Enviar pesquisa
                  </Button>
                )}
              </EmptyState>
            }
          />
        )}

      </div>

      {viewing && (
        <RuleWindow
          rule={viewing}
          surveyName={surveyName(viewing.surveyId)}
          sends={sends.filter((send) => send.ruleId === viewing.id).toSorted((a, b) => (b.sentAt ?? b.scheduledAt).localeCompare(a.sentAt ?? a.scheduledAt))}
          clients={clientsById}
          sender={sender}
          onClose={() => setViewingId(null)}
          onEdit={() => openEditor(viewing)}
          onToggle={() => toggleRule(viewing)}
          onDuplicate={() => {
            setViewingId(null);
            openEditor(duplicateOf(viewing));
          }}
          onRemove={() => setRemoving(viewing)}
        />
      )}
      {editing && <RuleDialog key={editorKey} open rule={editing} surveys={data.surveys} sender={sender} onClose={() => setEditing(null)} onSave={saveRule} />}
      {sending && (
        <SendDialog
          open
          clients={data.clients.filter((client) => UUID.test(client.id))}
          surveys={data.surveys}
          onClose={() => setSending(false)}
          onSent={(sentChannel, name) => toast({ title: sentChannel === "link" ? "Link gerado" : "Pesquisa enviada", description: `Para ${name}.`, tone: "success", feedback: false })}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        title="Excluir esta regra?"
        description={removing ? `“${removing.name}” para de disparar e os envios na fila dela são cancelados. O histórico fica.` : ""}
        confirmLabel="Excluir"
        pendingLabel="Excluindo"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing) {
            const result = await callAction(deleteRuleAction({ id: removing.id }));
            if (!result.ok) return toast({ title: "Não deu para excluir", description: result.error, tone: "danger" });
            setRules((current) => current.filter((rule) => rule.id !== removing.id));
            setSends((list) => list.map((send) => (send.ruleId === removing.id && send.status === "scheduled" ? { ...send, status: "cancelled" } : send)));
            toast({ title: "Regra excluída", description: removing.name, tone: "success", feedback: false });
          }
          setRemoving(null);
        }}
      />
    </div>
  );
}
