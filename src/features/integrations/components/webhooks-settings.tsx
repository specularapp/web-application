"use client";

import {
  ArrowClockwiseIcon,
  InfoIcon,
  CalendarBlankIcon,
  CardsIcon,
  GlobeSimpleIcon,
  LightningIcon,
  ArrowCounterClockwiseIcon,
  CheckIcon,
  ChecksIcon,
  ClockIcon,
  CurrencyCircleDollarIcon,
  EyeIcon,
  FileTextIcon,
  KeyIcon,
  PaperPlaneRightIcon,
  PauseIcon,
  PencilSimpleIcon,
  PlayIcon,
  PlusIcon,
  SignatureIcon,
  TableIcon,
  TrashIcon,
  UsersIcon,
  WarningCircleIcon,
  WebhooksLogoIcon,
  XCircleIcon,
} from "@/components/ui/icon";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, DataTableDate, DataTableStatus, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowFields, WindowForm, WindowFormAlert, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import type { AiUsage } from "@/features/ai/summary";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { callAction } from "@/lib/action";
import {
  createWebhookAction,
  deleteWebhookAction,
  loadDeliveriesAction,
  redeliverWebhookAction,
  rotateWebhookSecretAction,
  setWebhookActiveAction,
  testWebhookAction,
  updateWebhookAction,
} from "../actions";
import { MAX_WEBHOOKS, eventLabel, webhookEvents, webhookName, type WebhookDeliveryView, type WebhookView } from "../catalog";
import { ago, ChoicePicker, dateTime, normalize, SecretDialog, useCopy, type ChoiceGroup, type ChoiceShortcut, type SecretReveal } from "./shared";
import styles from "./integrations.module.css";

type StatusFilter = "all" | "active" | "paused";
type View = "table" | "cards";

const allEvents = webhookEvents.map((event) => event.id);

const eventsLabel = (webhook: WebhookView) => (webhook.events.length === allEvents.length ? `Todos, ${allEvents.length}` : webhook.events.length === 1 ? eventLabel(webhook.events[0]) : `${webhook.events.length} eventos`);

/** A resposta de uma entrega em palavras, com o tom do glifo. */
function deliveryResult(delivery: WebhookDeliveryView | null) {
  if (!delivery) return { label: "Sem entregas", tone: "neutral", icon: ClockIcon } as const;
  if (delivery.status === "pending") return { label: "Aguardando envio", tone: "warning", icon: ClockIcon } as const;
  if (delivery.status === "delivered") return { label: `Entregue, HTTP ${delivery.responseStatus ?? ""}`.trim(), tone: "success", icon: CheckIcon } as const;
  return { label: delivery.responseStatus ? `Falhou, HTTP ${delivery.responseStatus}` : "Sem resposta", tone: "danger", icon: WarningCircleIcon } as const;
}

function DeliveryResult({ delivery }: { delivery: WebhookDeliveryView | null }) {
  const result = deliveryResult(delivery);
  return (
    <span className={styles.result} data-tone={result.tone}>
      <result.icon aria-hidden="true" weight="bold" />
      {result.label}
    </span>
  );
}

/**
 * Os webhooks da equipe (2026-10-29, a pedido: "integração deixe completo tudo igual temos na Le Ange, crie uma
 * página dedicada para cada"; enxugada em 2026-12-06, a pedido: "tire esse título, descrição e botão, já cai direto na
 * tabela"). A página abre na busca com o filtro de situação e na tabela (ou nos cartões, sempre no celular) com o destino, os eventos, a situação e a
 * última entrega; "Novo webhook" mora no topo fixo. A linha abre o detalhe, com as entregas, o reenvio e o teste; o
 * leque testa, edita, pausa, gira o segredo e apaga. O bloco "Como conferir a assinatura" saiu no mesmo pedido.
 */
export function WebhooksSettings({ webhooks: initial, canManage, ai }: { webhooks: WebhookView[]; canManage: boolean; ai: AiUsage }) {
  const { toast } = useToast();
  const [webhooks, setWebhooks] = useState(initial);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [view, setView] = useState<View>("table");
  const mobile = useMediaQuery(MOBILE_QUERY);
  const asTable = view === "table" && !mobile;
  const [editing, setEditing] = useState<WebhookView | "new" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [reveal, setReveal] = useState<SecretReveal | null>(null);
  const [removing, setRemoving] = useState<WebhookView | null>(null);
  const [rotating, setRotating] = useState<WebhookView | null>(null);
  const [pending, setPending] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [lastTest, setLastTest] = useState<WebhookDeliveryView | null>(null);

  const opened = webhooks.find((webhook) => webhook.id === openId) ?? null;
  const full = webhooks.length >= MAX_WEBHOOKS;

  const visible = useMemo(() => {
    const search = normalize(query.trim());
    return webhooks.filter((webhook) => {
      if (status === "active" && !webhook.active) return false;
      if (status === "paused" && webhook.active) return false;
      if (!search) return true;
      return normalize([webhook.description, webhook.url, ...webhook.events, ...webhook.events.map(eventLabel)].join(" ")).includes(search);
    });
  }, [webhooks, query, status]);

  const replace = (next: WebhookView) => setWebhooks((current) => current.map((webhook) => (webhook.id === next.id ? { ...next, lastDelivery: next.lastDelivery ?? webhook.lastDelivery } : webhook)));

  const test = async (webhook: WebhookView) => {
    setTesting(webhook.id);
    const result = await callAction(testWebhookAction({ id: webhook.id }));
    setTesting(null);
    if (!result.ok) {
      toast({ title: "Não deu para testar", description: result.error, tone: "danger" });
      return;
    }
    setWebhooks((current) => current.map((item) => (item.id === webhook.id ? { ...item, lastDelivery: result.delivery } : item)));
    setLastTest(result.delivery);
    if (result.delivery.status === "delivered")
      toast({ title: "Teste entregue", description: `HTTP ${result.delivery.responseStatus} em ${result.delivery.durationMs} ms.`, tone: "success" });
    else toast({ title: "Teste não entregue", description: result.delivery.error ?? "O destino não confirmou o recebimento.", tone: "warning" });
  };

  const toggle = async (webhook: WebhookView) => {
    const result = await callAction(setWebhookActiveAction({ id: webhook.id, enabled: !webhook.active }));
    if (!result.ok) {
      toast({ title: webhook.active ? "Não deu para pausar" : "Não deu para ativar", description: result.error, tone: "danger" });
      return;
    }
    replace(result.webhook);
    toast({
      title: result.webhook.active ? "Webhook ativo" : "Webhook pausado",
      description: result.webhook.active ? `${webhookName(result.webhook)} volta a receber eventos.` : `${webhookName(result.webhook)} não recebe nada até ser ativado.`,
      tone: "success",
    });
  };

  const rotate = async () => {
    if (!rotating) return;
    setPending(true);
    const result = await callAction(rotateWebhookSecretAction({ id: rotating.id }));
    setPending(false);
    if (!result.ok) {
      toast({ title: "Não deu para girar o segredo", description: result.error, tone: "danger" });
      return;
    }
    replace(result.webhook);
    setRotating(null);
    setReveal({ title: "Segredo novo", description: webhookName(result.webhook), secret: result.secret });
  };

  const remove = async () => {
    if (!removing) return;
    setPending(true);
    const result = await callAction(deleteWebhookAction({ id: removing.id }));
    setPending(false);
    if (!result.ok) {
      toast({ title: "Não deu para apagar", description: result.error, tone: "danger" });
      return;
    }
    setWebhooks((current) => current.filter((webhook) => webhook.id !== removing.id));
    if (openId === removing.id) setOpenId(null);
    toast({ title: "Webhook apagado", description: webhookName(removing), tone: "success" });
    setRemoving(null);
  };

  const columns: DataTableColumn<WebhookView>[] = [
    {
      id: "name",
      header: "Webhook",
      sortable: true,
      sortValue: (webhook) => webhookName(webhook),
      cell: (webhook) => <DataTableTitle title={webhookName(webhook)} caption={webhook.description ? new URL(webhook.url).host : undefined} onClick={() => setOpenId(webhook.id)} />,
    },
    { id: "url", header: "Destino", hideBelow: "md", cell: (webhook) => <span className={styles.url}>{webhook.url}</span> },
    {
      id: "events",
      header: "Eventos",
      cell: (webhook) => (
        <Badge tone="neutral" size="sm">
          {eventsLabel(webhook)}
        </Badge>
      ),
    },
    {
      id: "status",
      header: "Situação",
      sortable: true,
      sortValue: (webhook) => (webhook.active ? 0 : 1),
      cell: (webhook) => <DataTableStatus tone={webhook.active ? "success" : "neutral"}>{webhook.active ? "Ativo" : "Pausado"}</DataTableStatus>,
    },
    { id: "result", header: "Última resposta", cell: (webhook) => <DeliveryResult delivery={webhook.lastDelivery} /> },
    {
      id: "latency",
      header: "Latência",
      hideBelow: "lg",
      align: "end",
      sortable: true,
      sortValue: (webhook) => webhook.lastDelivery?.durationMs ?? null,
      cell: (webhook) => <span className={styles.muted}>{webhook.lastDelivery?.durationMs != null ? `${webhook.lastDelivery.durationMs} ms` : "Sem medida"}</span>,
    },
    {
      id: "last",
      header: "Última entrega",
      hideBelow: "lg",
      sortable: true,
      sortValue: (webhook) => webhook.lastDelivery?.createdAt ?? null,
      cell: (webhook) => <span className={styles.muted}>{webhook.lastDelivery ? ago(webhook.lastDelivery.createdAt) : "Nunca"}</span>,
    },
    { id: "created", header: "Criado", hideBelow: "lg", sortable: true, sortValue: (webhook) => webhook.createdAt, cell: (webhook) => <DataTableDate iso={webhook.createdAt.slice(0, 10)} /> },
  ];

  const menuOf = (webhook: WebhookView) => (
    <DropdownMenu
      label={`Ações de ${webhookName(webhook)}`}
      triggerLabel={`Abrir ações de ${webhookName(webhook)}`}
      size="sm"
      sections={[
        {
          id: "view",
          items: [
            { id: "details", label: "Ver detalhes e entregas", icon: EyeIcon, onSelect: () => setOpenId(webhook.id) },
            ...(canManage && webhook.active ? [{ id: "test", label: "Enviar teste", icon: PaperPlaneRightIcon, onSelect: () => void test(webhook) }] : []),
          ],
        },
        ...(canManage
          ? [
              {
                id: "manage",
                items: [
                  { id: "edit", label: "Editar", icon: PencilSimpleIcon, onSelect: () => setEditing(webhook) },
                  { id: "toggle", label: webhook.active ? "Pausar" : "Ativar", icon: webhook.active ? PauseIcon : PlayIcon, onSelect: () => void toggle(webhook) },
                  { id: "rotate", label: "Girar segredo", icon: KeyIcon, onSelect: () => setRotating(webhook) },
                ],
              },
              { id: "danger", items: [{ id: "remove", label: "Apagar", icon: TrashIcon, tone: "danger" as const, onSelect: () => setRemoving(webhook) }] },
            ]
          : []),
      ]}
    />
  );

  const filteredEmpty = (
    <Text variant="footnote" tone="secondary">
      Nenhum webhook com essa busca ou situação.
    </Text>
  );

  const filterSections: DropdownSection[] = [
    {
      id: "status",
      label: "Situação",
      items: (
        [
          ["all", `Todos, ${webhooks.length}`],
          ["active", `Ativos, ${webhooks.filter((webhook) => webhook.active).length}`],
          ["paused", `Pausados, ${webhooks.filter((webhook) => !webhook.active).length}`],
        ] as const
      ).map(([value, label]) => ({ id: `status-${value}`, label, selected: status === value, keepOpen: true, onSelect: () => setStatus(value) })),
    },
  ];

  return (
    <SettingsPage ai={ai}>
      {canManage && (
        <HeaderSlot position="action">
          <HeaderAction label="Novo webhook" full icon={PlusIcon} disabled={full} onClick={() => setEditing("new")} />
        </HeaderSlot>
      )}

      {webhooks.length === 0 ? (
        <div className={styles.empty}>
          <EmptyState
            icon={WebhooksLogoIcon}
            title="Nenhum webhook"
            description="Cadastre um endereço seu para receber um aviso a cada cliente novo, orçamento respondido, contrato assinado e pagamento recebido."
          >
            {canManage && (
              <Button size="sm" radius="md" iconStart={<PlusIcon />} onClick={() => setEditing("new")}>
                Criar webhook
              </Button>
            )}
          </EmptyState>
        </div>
      ) : (
        <>
          <PageToolbar
            search={{ value: query, onChange: setQuery, placeholder: "Buscar webhook", label: "Buscar webhook pela descrição, endereço ou evento" }}
            filters={filterSections}
            activeFilters={status === "all" ? [] : [{ id: "status", label: status === "active" ? "Ativos" : "Pausados", icon: status === "active" ? PlayIcon : PauseIcon, onClear: () => setStatus("all") }]}
            view={{ value: view, onChange: (next) => setView(next === "cards" ? "cards" : "table"), label: "Jeito de ver os webhooks", options: [{ value: "table", label: "Tabela", icon: <TableIcon /> }, { value: "cards", label: "Cartões", icon: <CardsIcon /> }] }}
          />
          {asTable ? (
            <DataTable label="Webhooks" rows={visible} rowKey={(webhook) => webhook.id} columns={columns} onRowClick={(webhook) => setOpenId(webhook.id)} actions={menuOf} empty={filteredEmpty} />
          ) : visible.length === 0 ? (
            filteredEmpty
          ) : (
            <ul className={styles.grid} aria-label="Webhooks">
              {visible.map((webhook) => {
                const name = webhookName(webhook);
                const delivery = webhook.lastDelivery;
                return (
                  <li key={webhook.id}>
                    <Card
                      as="article"
                      flush
                      title={name}
                      icon={
                        <span className={styles.swatch}>
                          <WebhooksLogoIcon weight="fill" />
                        </span>
                      }
                      action={menuOf(webhook)}
                    >
                      <button type="button" className={styles.cardButton} onClick={() => setOpenId(webhook.id)} aria-label={`Abrir ${name}`}>
                        <span className={styles.facts}>
                          <span className={styles.url}>{webhook.url}</span>
                          <span>{eventsLabel(webhook)}</span>
                          <span>{delivery ? `Última entrega ${ago(delivery.createdAt)}${delivery.durationMs != null ? `, ${delivery.durationMs} ms` : ""}` : "Nenhuma entrega ainda"}</span>
                        </span>
                        <span className={styles.foot}>
                          <span className={styles.when}>
                            <DeliveryResult delivery={delivery} />
                          </span>
                          <Badge tone={webhook.active ? "success" : "neutral"} size="sm">
                            {webhook.active ? "Ativo" : "Pausado"}
                          </Badge>
                        </span>
                      </button>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
          <Text variant="footnote" tone="secondary">
            {webhooks.length} de {MAX_WEBHOOKS} webhooks
          </Text>
        </>
      )}

      {!canManage && (
        <Text variant="footnote" tone="secondary">
          Só o dono e os administradores do time cadastram, testam e apagam webhooks.
        </Text>
      )}

      {editing && (
        <WebhookDialog
          webhook={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(webhook, secret) => {
            if (secret) {
              setWebhooks((current) => [...current, webhook]);
              setReveal({ title: "Webhook criado", description: webhookName(webhook), secret });
            } else {
              replace(webhook);
              toast({ title: "Webhook salvo", description: webhookName(webhook), tone: "success" });
            }
            setEditing(null);
          }}
        />
      )}

      {opened && (
        <WebhookDetails
          key={opened.id}
          webhook={opened}
          canManage={canManage}
          testing={testing === opened.id}
          lastTest={lastTest}
          onClose={() => setOpenId(null)}
          onTest={() => void test(opened)}
          onEdit={() => setEditing(opened)}
          onRotate={() => setRotating(opened)}
          onRemove={() => setRemoving(opened)}
          onDelivered={(delivery) => setWebhooks((current) => current.map((item) => (item.id === delivery.endpointId ? { ...item, lastDelivery: delivery } : item)))}
        />
      )}

      <SecretDialog reveal={reveal} onClose={() => setReveal(null)} />

      <ConfirmDialog
        open={rotating !== null}
        pending={pending}
        title="Girar o segredo?"
        description="As próximas entregas saem assinadas com um segredo novo, e o antigo para de bater na hora. Troque o segredo no sistema que recebe logo em seguida."
        confirmLabel="Girar segredo"
        pendingLabel="Girando"
        onClose={() => setRotating(null)}
        onConfirm={() => void rotate()}
      />

      <ConfirmDialog
        open={removing !== null}
        pending={pending}
        tone="danger"
        title="Apagar este webhook?"
        description={removing ? `${webhookName(removing)} para de receber eventos na hora, e o histórico de entregas sai junto.` : ""}
        confirmLabel="Apagar webhook"
        pendingLabel="Apagando"
        onClose={() => setRemoving(null)}
        onConfirm={() => void remove()}
      />
    </SettingsPage>
  );
}

/* Os segmentos da janela de criar e editar: para onde vão os avisos, e o que dispara um aviso com a situação. */
type WebhookStep = "destination" | "events";

/* Onde mora cada campo: um erro do servidor nele leva a pessoa para o segmento certo. */
const webhookFieldSteps: Record<string, WebhookStep> = { url: "destination", description: "destination", events: "events" };

/**
 * Cadastrar e editar (refeita em 2026-12-06, a pedido: "melhore o modal para adicionar, seguindo os padrões da
 * aplicação"), agora na janela em segmentos da casa (2026-12-08, a pedido: "precisa usar o mesmo modelo que temos para
 * adicionar [...] igual tem do adicionar WhatsApp"), a mesma do detalhe: à esquerda os segmentos (o destino, e os
 * eventos com os atalhos de todos e limpar e a situação), no alto do quadro a identidade do webhook vestida com o
 * rascunho, no lugar da prévia que ficava à direita, e embaixo cancelar e salvar. No celular a coluna vira fila e
 * salvar e cancelar moram na barra flutuante. Erro de campo leva ao segmento do campo; erro sem campo fica no pé, que
 * aparece em qualquer segmento.
 */
function WebhookDialog({ webhook, onClose, onSaved }: { webhook: WebhookView | null; onClose: () => void; onSaved: (webhook: WebhookView, secret?: string) => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [description, setDescription] = useState(webhook?.description ?? "");
  const [url, setUrl] = useState(webhook?.url ?? "");
  const [active, setActive] = useState(webhook?.active ?? true);
  const [events, setEvents] = useState<string[]>(webhook?.events ?? allEvents);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<WebhookStep>("destination");

  const close = () => {
    if (!saving) onClose();
  };

  const fail = (message: string, field?: string) => {
    setError({ message, field });
    /* O erro de campo abre o segmento onde o campo mora, para a pessoa ver o que corrigir. */
    const target = field ? webhookFieldSteps[field.split(".")[0]] : undefined;
    if (target) setStep(target);
  };

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const values = { description, url, active, events };
    if (webhook) {
      const result = await callAction(updateWebhookAction({ ...values, id: webhook.id }));
      setSaving(false);
      if (!result.ok) return fail(result.error, result.field);
      onSaved(result.webhook);
    } else {
      const result = await callAction(createWebhookAction(values));
      setSaving(false);
      if (!result.ok) return fail(result.error, result.field);
      onSaved(result.webhook, result.secret);
    }
  };

  const action = webhook ? "Salvar" : "Criar webhook";

  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : action, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Cancelar", onClick: close },
  };

  const errorField = error?.field?.split(".")[0];
  const fieldError = (field: string) => (errorField === field ? error?.message : undefined);
  const known = errorField !== undefined && errorField in webhookFieldSteps;
  const host = hostOf(url);
  const eventCount = events.length === allEvents.length ? "Todos os eventos" : events.length === 0 ? "Nenhum evento" : `${events.length} ${events.length === 1 ? "evento" : "eventos"}`;

  const destination = (
    <WindowForm>
      <WindowFormSection title="Destino">
        <Field label="Endereço" required error={fieldError("url")}>
          <Input
            type="url"
            inputMode="url"
            value={url}
            maxLength={500}
            placeholder="https://seu-sistema.com/webhooks"
            autoComplete="off"
            spellCheck={false}
            disabled={saving}
            invalid={Boolean(fieldError("url"))}
            onChange={(event) => setUrl(event.target.value)}
          />
        </Field>
        <Text variant="caption1" tone="secondary">
          Só https e endereço público, sem usuário e senha na URL.
        </Text>
        <Field label="Descrição" error={fieldError("description")}>
          <Input value={description} maxLength={80} placeholder="Ex.: planilha de vendas" disabled={saving} onChange={(event) => setDescription(event.target.value)} />
        </Field>
      </WindowFormSection>
    </WindowForm>
  );

  const eventList = (
    <WindowForm>
      <WindowFormSection>
        <ChoicePicker
          label="Avisar quando"
          menuLabel="Eventos do webhook"
          options={webhookEvents}
          groups={eventGroups}
          shortcuts={eventShortcuts}
          words={{ all: "Todos os eventos", empty: "Escolha os eventos" }}
          value={events}
          onChange={setEvents}
          disabled={saving}
          error={fieldError("events")}
        />
      </WindowFormSection>

      {/* Ativo é situação, e não dado do destino: fica no fim, como interruptor. */}
      <WindowFormSection title="Situação">
        <Switch checked={active} disabled={saving} onChange={(event) => setActive(event.target.checked)}>
          Webhook ativo
        </Switch>
        {!active && (
          <Text variant="caption1" tone="secondary">
            Pausado, o webhook não recebe nada, e o que acontecer nesse tempo não fica guardado para depois.
          </Text>
        )}
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow="Webhook"
      title={webhook ? "Editar webhook" : "Novo webhook"}
      formRef={form}
      floating={floating}
      onSubmit={(event) => void save(event)}
      identity={
        /* O webhook como ele vai ficar, tirado do rascunho: o nome, quantos eventos, o destino e como cada entrega sai. */
        <WindowIdentity
          media={<WebhooksLogoIcon />}
          title={description.trim() || host || "Sem descrição"}
          pills={<WindowPill icon={LightningIcon}>{eventCount}</WindowPill>}
          lines={[
            { icon: GlobeSimpleIcon, label: url.trim() || "https://seu-sistema.com/webhooks" },
            { icon: PaperPlaneRightIcon, label: "POST, em JSON" },
            { icon: ClockIcon, label: "Resposta 2xx em até 8 s" },
            { icon: ArrowCounterClockwiseIcon, label: "Reenvio pelo detalhe" },
          ]}
          badges={<DataTableStatus tone={active ? "success" : "neutral"}>{active ? "Ativo" : "Pausado"}</DataTableStatus>}
        />
      }
      segments={[
        { id: "destination", label: "Destino", icon: GlobeSimpleIcon, content: destination },
        { id: "events", label: "Eventos", icon: LightningIcon, count: events.length, content: eventList },
      ]}
      segment={step}
      onSegmentChange={(id) => setStep(id as WebhookStep)}
      footer={
        <>
          {error && !known && <WindowFormAlert>{error.message}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={webhook ? <CheckIcon /> : <PlusIcon />} loading={saving} disabled={!url.trim() || events.length === 0}>
            {saving ? "Salvando" : action}
          </Button>
        </>
      }
    />
  );
}

/* Os eventos por área, para a lista ler em grupos e cada um ter o glifo do domínio de onde sai. */
const eventGroups: ChoiceGroup[] = [
  { label: "Clientes", icon: UsersIcon, match: (id) => id.startsWith("cliente.") },
  { label: "Orçamentos", icon: FileTextIcon, match: (id) => id.startsWith("orcamento.") },
  { label: "Contratos", icon: SignatureIcon, match: (id) => id.startsWith("contrato.") },
  { label: "Pagamentos", icon: CurrencyCircleDollarIcon, match: (id) => id.startsWith("pagamento.") },
];

const eventShortcuts: ChoiceShortcut[] = [
  { label: "Escolher todos", icon: ChecksIcon, ids: allEvents },
  { label: "Limpar escolha", icon: XCircleIcon, ids: [] },
];

/** O domínio do endereço, sem protocolo nem caminho, para a identidade dizer o nome quando não há descrição. */
function hostOf(url: string) {
  try {
    return new URL(url.trim()).host;
  } catch {
    return "";
  }
}

/**
 * O detalhe de um webhook na janela em segmentos (2026-12-06, a pedido: "deixe webhooks na mesma pegada"), a mesma da
 * chave de API: a identidade no alto do quadro (a marca, o nome, os eventos, o endereço, a criação e a última entrega,
 * e a situação) e três segmentos: **Informações**, em grade; **Eventos**, agrupados por área; e **Entregas**, a tabela
 * com o detalhe da entrega escolhida, o corpo enviado, a resposta do destino e o reenvio. Testar, editar, girar o
 * segredo e apagar moram no pé da coluna.
 */
function WebhookDetails({
  webhook,
  canManage,
  testing,
  lastTest,
  onClose,
  onTest,
  onEdit,
  onRotate,
  onRemove,
  onDelivered,
}: {
  webhook: WebhookView;
  canManage: boolean;
  testing: boolean;
  lastTest: WebhookDeliveryView | null;
  onClose: () => void;
  onTest: () => void;
  onEdit: () => void;
  onRotate: () => void;
  onRemove: () => void;
  onDelivered: (delivery: WebhookDeliveryView) => void;
}) {
  const { toast } = useToast();
  const copy = useCopy();
  const [fetched, setFetched] = useState<WebhookDeliveryView[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resending, setResending] = useState<string | null>(null);

  const read = (result: Awaited<ReturnType<typeof loadDeliveriesAction>> | { ok: false; error: string }) => {
    if (result.ok) setFetched(result.deliveries);
    else toast({ title: "Não deu para ler as entregas", description: result.error, tone: "danger" });
  };

  /* As entregas descem quando a janela abre; ela nasce de novo para cada webhook, pela chave. */
  useEffect(() => {
    let alive = true;
    void callAction(loadDeliveriesAction({ id: webhook.id })).then((result) => {
      if (!alive) return;
      if (result.ok) setFetched(result.deliveries);
      else {
        setFetched([]);
        toast({ title: "Não deu para ler as entregas", description: result.error, tone: "danger" });
      }
    });
    return () => {
      alive = false;
    };
  }, [webhook.id, toast]);

  const refresh = async () => {
    setLoading(true);
    read(await callAction(loadDeliveriesAction({ id: webhook.id })));
    setLoading(false);
  };

  /* Um teste enviado com a janela aberta entra no topo sem pedir a lista de novo. */
  const deliveries =
    fetched && lastTest && lastTest.endpointId === webhook.id && !fetched.some((item) => item.id === lastTest.id) ? [lastTest, ...fetched] : fetched;
  const selected = deliveries?.find((delivery) => delivery.id === selectedId) ?? null;

  const resend = async (delivery: WebhookDeliveryView) => {
    setResending(delivery.id);
    const result = await callAction(redeliverWebhookAction({ id: delivery.id }));
    setResending(null);
    if (!result.ok) {
      toast({ title: "Não deu para reenviar", description: result.error, tone: "danger" });
      return;
    }
    setFetched((current) => [result.delivery, ...(current ?? [])]);
    setSelectedId(result.delivery.id);
    onDelivered(result.delivery);
    if (result.delivery.status === "delivered") toast({ title: "Reenviada", description: `HTTP ${result.delivery.responseStatus} em ${result.delivery.durationMs} ms.`, tone: "success" });
    else toast({ title: "Reenvio não entregue", description: result.delivery.error ?? "O destino não confirmou o recebimento.", tone: "warning" });
  };

  const columns: DataTableColumn<WebhookDeliveryView>[] = [
    { id: "at", header: "Quando", cell: (delivery) => <span className={styles.muted}>{dateTime(delivery.createdAt)}</span> },
    { id: "event", header: "Evento", cell: (delivery) => <DataTableTitle title={eventLabel(delivery.event)} caption={delivery.redeliveryOf ? "Reenvio" : undefined} onClick={() => setSelectedId(delivery.id)} /> },
    { id: "result", header: "Resposta", cell: (delivery) => <DeliveryResult delivery={delivery} /> },
    { id: "latency", header: "Latência", align: "end", hideBelow: "md", cell: (delivery) => <span className={styles.muted}>{delivery.durationMs != null ? `${delivery.durationMs} ms` : "Sem medida"}</span> },
  ];

  const information = (
    <WindowFields
      sections={[
        {
          fields: [
            { label: "Endereço", value: <code>{webhook.url}</code>, span: "total" },
            { label: "Assinatura", value: `HMAC SHA256, segredo versão ${webhook.secretVersion}${webhook.secretRotatedAt ? `, girado ${ago(webhook.secretRotatedAt)}` : ""}`, span: 2 },
            { label: "Criado", value: dateTime(webhook.createdAt), span: 2 },
            { label: "Identificador", value: <code>{webhook.id}</code>, span: "total" },
          ],
        },
      ]}
    />
  );

  const events = (
    <WindowFields
      sections={eventGroups.map((group) => ({
        title: group.label,
        fields: webhookEvents
          .filter((item) => group.match(item.id) && webhook.events.includes(item.id))
          .map((item) => ({ label: item.label, value: <code>{item.id}</code>, span: 2 as const })),
      }))}
    />
  );

  const deliveryList = (
    <section className={styles.dialogSection} aria-label="Entregas do webhook">
      <div className={styles.sectionHead}>
        <Text as="p" variant="footnote" tone="secondary">
          {deliveries ? `${deliveries.length} ${deliveries.length === 1 ? "entrega" : "entregas"}, as mais recentes primeiro` : "Lendo as entregas"}
        </Text>
        <Button variant="outline" size="sm" radius="md" iconStart={<ArrowClockwiseIcon />} loading={loading} onClick={() => void refresh()}>
          Atualizar
        </Button>
      </div>
      <DataTable
        label="Entregas do webhook"
        rows={deliveries ?? []}
        loading={deliveries === null}
        loadingRows={3}
        rowKey={(delivery) => delivery.id}
        columns={columns}
        onRowClick={(delivery) => setSelectedId(delivery.id)}
        empty={
          <Text variant="footnote" tone="secondary">
            Nenhuma entrega ainda. Envie um teste para ver como chega.
          </Text>
        }
      />
      {selected && (
        <div className={styles.dialogSection} aria-live="polite">
          <div className={styles.sectionHead}>
            <Text as="h3" variant="subheadline" weight="semibold">
              {eventLabel(selected.event)}, {dateTime(selected.createdAt)}
            </Text>
            <span className={styles.heroActions}>
              <Button variant="ghost" size="sm" radius="md" onClick={() => setSelectedId(null)}>
                Fechar entrega
              </Button>
              {canManage && (
                <Button variant="outline" size="sm" radius="md" iconStart={<ArrowCounterClockwiseIcon />} loading={resending === selected.id} disabled={!webhook.active} onClick={() => void resend(selected)}>
                  Reenviar
                </Button>
              )}
            </span>
          </div>
          {selected.error && <Text variant="footnote" className={styles.problem}>{selected.error}</Text>}
          <WindowFields
            sections={[
              {
                fields: [
                  { label: "Resposta", value: <DeliveryResult delivery={selected} />, span: 2 },
                  { label: "Latência", value: selected.durationMs != null ? `${selected.durationMs} ms` : "Sem medida", span: 2 },
                  { label: "Id do evento", value: <code>{selected.eventId}</code>, span: "total" },
                ],
              },
            ]}
          />
          <div className={styles.codeHead}>
            <Text as="span" variant="footnote" weight="semibold">
              Corpo enviado
            </Text>
            <Button variant="ghost" size="sm" radius="md" onClick={() => void copy(JSON.stringify(selected.payload, null, 2))}>
              Copiar
            </Button>
          </div>
          <pre className={styles.code}>{JSON.stringify(selected.payload, null, 2)}</pre>
          {selected.responseExcerpt && (
            <>
              <Text as="span" variant="footnote" weight="semibold">
                Resposta do destino
              </Text>
              <pre className={styles.code}>{selected.responseExcerpt}</pre>
            </>
          )}
        </div>
      )}
    </section>
  );

  const last = deliveries?.[0] ?? webhook.lastDelivery ?? null;

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Webhook"
      title={webhookName(webhook)}
      identity={
        <WindowIdentity
          media={<WebhooksLogoIcon />}
          title={webhookName(webhook)}
          pills={
            <WindowPill icon={LightningIcon}>
              {webhook.events.length === allEvents.length ? "Todos os eventos" : `${webhook.events.length} ${webhook.events.length === 1 ? "evento" : "eventos"}`}
            </WindowPill>
          }
          lines={[
            { icon: GlobeSimpleIcon, label: hostOf(webhook.url) || webhook.url },
            { icon: CalendarBlankIcon, label: `Criado em ${dateTime(webhook.createdAt)}` },
            { icon: ClockIcon, label: last ? `Última entrega ${ago(last.createdAt)}` : "Sem entregas" },
          ]}
          badges={
            <>
              <DataTableStatus tone={webhook.active ? "success" : "neutral"}>{webhook.active ? "Ativo" : "Pausado"}</DataTableStatus>
              {last && <DeliveryResult delivery={last} />}
            </>
          }
        />
      }
      segments={[
        { id: "info", label: "Informações", icon: InfoIcon, content: information },
        { id: "events", label: "Eventos", icon: LightningIcon, count: webhook.events.length, content: events },
        { id: "deliveries", label: "Entregas", icon: PaperPlaneRightIcon, count: deliveries?.length, content: deliveryList },
      ]}
      actions={
        canManage
          ? [
              { label: testing ? "Enviando teste" : "Enviar teste", icon: PaperPlaneRightIcon, onClick: onTest, disabled: testing || !webhook.active },
              { label: "Editar", icon: PencilSimpleIcon, onClick: onEdit },
              { label: "Girar segredo", icon: KeyIcon, onClick: onRotate },
              { label: "Apagar", icon: TrashIcon, onClick: onRemove, tone: "danger" },
            ]
          : undefined
      }
    />
  );
}
