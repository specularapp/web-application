"use client";

import { CalendarPlusIcon, ChatTextIcon, ChatsCircleIcon, LightningIcon, LinkIcon, NotePencilIcon, UserIcon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { usePresence } from "@/hooks/use-presence";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { QuickRepliesDialog } from "./quick-replies-dialog";
import { ScheduleDialog } from "@/features/calendar/components/schedule-dialog";
import { confirmCalendarEventAction } from "@/features/calendar/actions";
import { confirmationText } from "@/features/calendar/share";
import type { CalendarEvent } from "@/features/calendar/summary";
import { QuoteComposeDialog } from "@/features/quotes/components/quote-compose-dialog";
import { markQuoteStatusAction } from "@/features/quotes/actions";
import { quoteMessage, type ConversationQuote } from "@/features/quotes/conversation";
import { appointmentMessage, quoteEntry } from "../appointments";
import { callAction } from "@/lib/action";
import { retryInboxMessageAction, sendInboxMessageAction, sendInboxTemplateAction, startInboxConversationAction, updateInboxConversationAction } from "../actions";
import { byLastMessage, fillTemplate, firstName, formatPhone, windowOpen, type InboxTab } from "../inbox";
import type { DeliveryStatus, MessageKind, MessageQuote, MessageTemplate, InboxContact, InboxConversation, InboxMessage, InboxSample } from "../types";
import { channels, InboxChannelProvider, type ChannelId } from "../channels";
import { whatsappPlain } from "../format";
import { ContactPanel } from "./contact-panel";
import { ConversationList } from "./conversation-list";
import { ConversationThread } from "./conversation-thread";
import styles from "./inbox.module.css";
import { NewConversationDialog, type NewConversationInput } from "./new-conversation-dialog";
import { TemplateDialog } from "./template-dialog";

/** Onde cabem lista, conversa e ficha lado a lado: a ficha abre sozinha na primeira conversa. */
const WIDE_QUERY = "(min-width: 90.0625rem)";

/** Quanto a mensagem de exemplo leva para passar de enviando a enviada e de enviada a entregue. */
const SENT_AFTER = 700;
const DELIVERED_AFTER = 1800;

const kindOf = (file: File): MessageKind => (file.type.startsWith("image/") || file.type.startsWith("video/") ? "image" : file.type.startsWith("audio/") ? "audio" : "document");

let sequence = 0;
const LOCAL = "local";
const localId = (prefix: string) => `${LOCAL}-${prefix}-${Date.now().toString(36)}-${(sequence++).toString(36)}`;
const isLocal = (id: string) => id.startsWith(`${LOCAL}-`);

/** De quanto em quanto tempo a caixa de verdade busca o que chegou pela Meta. */
const LIVE_REFRESH = 15_000;

/* O servidor manda a lista de verdade; as mensagens que ainda estão saindo desta tela ficam no fim da conversa delas. */
function mergeLive(server: InboxConversation[], local: InboxConversation[]) {
  return server.map((conversation) => {
    const pending = local.find((entry) => entry.id === conversation.id)?.messages.filter((message) => isLocal(message.id)) ?? [];
    return pending.length > 0 ? { ...conversation, messages: [...conversation.messages, ...pending] } : conversation;
  });
}

const quoteOf = (message: InboxMessage): MessageQuote => ({ id: message.id, text: message.text, author: message.author, kind: message.kind });

export type ChannelInboxProps = {
  /** O canal pelo id, e não o objeto: a tela é Server Component e não passa função para o navegador. */
  channel: ChannelId;
  sample: InboxSample;
  /** A caixa de verdade, com o canal conectado na Meta: mandar e mudar a conversa saem para o servidor. */
  live?: boolean;
  /** A caixa de exemplo (local e homologação): há conversa para abrir e agendar, mas nada é gravado na caixa nem enviado. */
  demo?: boolean;
};

/**
 * A caixa de entrada de um canal: a lista, a conversa aberta e a ficha do contato. Com o canal conectado na Meta
 * (`live`, 2026-12-07), mandar, reenviar, o modelo aprovado, a conversa nova e o que é da equipe na conversa saem pelas
 * actions de `features/inbox`, e a tela busca o que chegou a cada 15 segundos. Sem conexão, tudo fica na tela, sobre os
 * dados de exemplo. A ficha do contato ainda não é guardada nos dois casos. O que muda de um canal para outro mora em
 * `channels.tsx`.
 */
export function ChannelInbox({ channel: channelId, sample, live = false, demo = false }: ChannelInboxProps) {
  const channel = channels[channelId];
  const router = useRouter();
  const { toast } = useToast();
  const { now, me, team, stages, templates } = sample;
  const meName = team.find((member) => member.id === me)?.name ?? "Você";
  const [conversations, setConversations] = useState(sample.conversations);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<InboxTab>("todas");
  const [query, setQuery] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const panelChosen = useRef(false);
  const [listClosed, setListClosed] = useState(false);
  /* Liga a animação do conteúdo da lista só depois que a pessoa recolhe ou abre: na primeira carga ela não pisca. */
  const [listMoved, setListMoved] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [replyTo, setReplyTo] = useState<MessageQuote | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [repliesOpen, setRepliesOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  /* Soma um quando a tela escreve no campo por conta própria, para o campo remontar com o texto novo. */
  const [draftVersion, setDraftVersion] = useState(0);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [sendingQuoteId, setSendingQuoteId] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  const [synced, setSynced] = useState(sample.conversations);

  if (live && synced !== sample.conversations) {
    setSynced(sample.conversations);
    setConversations((list) => mergeLive(sample.conversations, list));
  }

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, LIVE_REFRESH);
    return () => window.clearInterval(timer);
  }, [live, router]);

  /** Escreve no campo da conversa sem enviar: mandar continua sendo um gesto da pessoa. */
  const write = (conversationId: string, text: string) => {
    setDrafts((list) => ({ ...list, [conversationId]: text }));
    setDraftVersion((version) => version + 1);
  };

  /* O compromisso marcado entra na conversa como cartão, na hora; a próxima leitura da caixa traz o mesmo cartão da
     agenda, com o mesmo id, e toma o lugar deste. */
  const scheduled = (conversationId: string, event: CalendarEvent, confirm: boolean) => {
    setScheduleOpen(false);
    setConversations((list) => list.map((conversation) => (conversation.id === conversationId ? { ...conversation, messages: [...conversation.messages, appointmentMessage(event)] } : conversation)));
    if (confirm) write(conversationId, confirmationText(event));
    toast({ title: "Compromisso agendado", description: confirm ? "A confirmação está escrita no campo, é só enviar." : event.title, tone: "success" });
  };

  /* Enviar o orçamento: ele passa a enviado e o link público sai para o contato pelo mesmo caminho de qualquer
     mensagem do campo. Com a janela de 24 horas fechada o canal não aceita texto: nada muda, porque marcar como
     enviado o que não saiu faria a situação mentir, e o aviso manda copiar o link. */
  const sendQuote = async (conversation: InboxConversation, quote: ConversationQuote) => {
    if (!windowOpen(conversation.windowExpiresAt, new Date().toISOString())) {
      toast({ title: "A janela de 24 horas está fechada", description: "O canal não aceita mensagem agora. Abra o orçamento e copie o link para mandar por outro caminho.", tone: "warning" });
      return;
    }
    setSendingQuoteId(quote.id);
    const result = await callAction(markQuoteStatusAction({ id: quote.id, status: "sent" }));
    setSendingQuoteId(null);
    if (!result.ok) {
      toast({ title: "Não deu para enviar o orçamento", description: result.error, tone: "danger" });
      return;
    }
    const entry = quoteEntry({ ...quote, status: "sent" });
    patch(conversation.id, (item) => ({ ...item, messages: item.messages.map((message) => (message.id === entry.id ? entry : message)) }));
    send(quoteMessage(quote), "text", []);
    toast({ title: "Orçamento enviado", description: `O link foi para ${firstName(conversation.contact.name)}.`, tone: "success" });
  };

  /* Há conversa para abrir: a caixa de verdade ou a de exemplo. */
  const usable = live || demo;

  /* Confirmar o compromisso: fica confirmado na agenda e a frase de confirmação sai para o contato pelo mesmo
     caminho de qualquer mensagem escrita no campo. Com a janela de 24 horas fechada o canal não deixa mandar texto,
     então só a agenda muda, e o aviso diz isso. */
  const confirmAppointment = async (conversation: InboxConversation, event: CalendarEvent) => {
    setConfirmingId(event.id);
    const result = await callAction(confirmCalendarEventAction({ id: event.id }));
    setConfirmingId(null);
    if (!result.ok) {
      toast({ title: "Não deu para confirmar o compromisso", description: result.error, tone: "danger" });
      return;
    }
    const entry = appointmentMessage(result.event);
    patch(conversation.id, (item) => ({ ...item, messages: item.messages.map((message) => (message.id === entry.id ? entry : message)) }));
    const canSend = windowOpen(conversation.windowExpiresAt, new Date().toISOString());
    if (canSend) send(confirmationText(result.event), "text", []);
    toast({
      title: "Compromisso confirmado",
      description: canSend ? `A confirmação foi enviada para ${firstName(conversation.contact.name)}.` : "A janela de 24 horas está fechada, então a mensagem de confirmação não foi enviada.",
      tone: canSend ? "success" : "warning",
    });
  };

  const sorted = useMemo(() => conversations.toSorted(byLastMessage), [conversations]);
  const current = conversations.find((conversation) => conversation.id === selectedId) ?? null;

  const patch = (id: string, change: (conversation: InboxConversation) => InboxConversation) =>
    setConversations((list) => list.map((conversation) => (conversation.id === id ? change(conversation) : conversation)));

  const later = (delay: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, delay));
  };

  const setStatus = (conversationId: string, messageId: string, status: DeliveryStatus) =>
    patch(conversationId, (conversation) => ({ ...conversation, messages: conversation.messages.map((message) => (message.id === messageId ? { ...message, status } : message)) }));

  /** A mensagem entra na conversa enviando e anda sozinha até entregue, como faria com o canal de verdade. */
  const deliver = (conversationId: string, messageIds: string[]) => {
    later(SENT_AFTER, () => messageIds.forEach((id) => setStatus(conversationId, id, "sent")));
    later(DELIVERED_AFTER, () => messageIds.forEach((id) => setStatus(conversationId, id, "delivered")));
  };

  const append = (conversationId: string, messages: InboxMessage[]) =>
    patch(conversationId, (conversation) => ({
      ...conversation,
      messages: [...conversation.messages, ...messages],
      unread: 0,
      ...(messages.some((message) => message.kind !== "note") ? { status: "aberta" as const, waitingSince: null, assigneeId: conversation.assigneeId ?? me } : {}),
    }));

  /* Na caixa de verdade, o que muda na conversa vai para o servidor; a tela já mostrou, e a falha só avisa. */
  const persist = (id: string, change: { status?: InboxConversation["status"]; assigneeId?: string | null; pinned?: boolean; starred?: boolean; unread?: 0 | 1; stage?: string; tags?: string[]; handoff?: boolean }) => {
    if (!live || Object.keys(change).length === 0) return;
    void callAction(updateInboxConversationAction({ id, ...change })).then((result) => {
      if (!result.ok) toast({ title: "Não deu para guardar a mudança", description: result.error, tone: "danger" });
    });
  };

  const select = (id: string) => {
    setSelectedId(id);
    setReplyTo(null);
    if (!panelChosen.current && window.matchMedia(WIDE_QUERY).matches) setPanelOpen(true);
    if ((conversations.find((conversation) => conversation.id === id)?.unread ?? 0) > 0) persist(id, { unread: 0 });
    patch(id, (conversation) => (conversation.unread > 0 ? { ...conversation, unread: 0 } : conversation));
  };

  /* A mensagem que saiu desta tela troca pela que o servidor gravou, com a situação que a Meta devolveu. */
  const settle = (conversationId: string, localMessageId: string, message: InboxMessage, error: string | null) => {
    patch(conversationId, (conversation) => ({
      ...conversation,
      messages: conversation.messages.filter((entry) => entry.id !== message.id || entry.id === localMessageId).map((entry) => (entry.id === localMessageId ? message : entry)),
    }));
    if (error) toast({ title: `O ${channel.name} não entregou`, description: error, tone: "danger" });
  };

  const drop = (conversationId: string, localMessageId: string, error: string) => {
    patch(conversationId, (conversation) => ({ ...conversation, messages: conversation.messages.filter((entry) => entry.id !== localMessageId) }));
    toast({ title: "A mensagem não saiu", description: error, tone: "danger" });
  };

  const sendLive = (text: string, mode: "text" | "note", files: File[]) => {
    if (!current) return;
    if (files.length > 0) toast({ title: "Anexos ainda não saem pelo canal", description: "Só o texto foi enviado.", tone: "warning" });
    if (!text) return;
    const conversationId = current.id;
    const quote = replyTo && !isLocal(replyTo.id) ? replyTo : null;
    const optimistic: InboxMessage = { id: localId(mode === "note" ? "nota" : "mensagem"), author: "agent", authorName: meName, at: new Date().toISOString(), kind: mode === "note" ? "note" : "text", text, ...(mode === "note" ? {} : { status: "sending" as const }), ...(quote ? { replyTo: quote } : {}) };
    append(conversationId, [optimistic]);
    setReplyTo(null);
    setDrafts((list) => ({ ...list, [conversationId]: "" }));
    void callAction(sendInboxMessageAction({ conversationId, text, mode, ...(quote ? { replyToId: quote.id } : {}) })).then((result) => {
      if (result.ok) settle(conversationId, optimistic.id, result.data.message, result.data.error);
      else {
        drop(conversationId, optimistic.id, result.error);
        setDrafts((list) => ({ ...list, [conversationId]: list[conversationId] || text }));
      }
    });
  };

  const send = (text: string, mode: "text" | "note", files: File[]) => {
    if (live) return sendLive(text, mode, files);
    if (!current) return;
    const at = new Date().toISOString();
    const base = { author: "agent" as const, authorName: meName, at };
    const outgoing: InboxMessage[] =
      mode === "note"
        ? [{ ...base, id: localId("nota"), kind: "note", text }]
        : [
            ...files.map((file): InboxMessage => ({ ...base, id: localId("arquivo"), kind: kindOf(file), text: "", status: "sending", attachment: { name: file.name, size: file.size } })),
            ...(text ? [{ ...base, id: localId("mensagem"), kind: "text" as const, text, status: "sending" as const, ...(replyTo ? { replyTo } : {}) }] : []),
          ];
    append(current.id, outgoing);
    setReplyTo(null);
    setDrafts((list) => ({ ...list, [current.id]: "" }));
    if (mode !== "note") deliver(current.id, outgoing.map((message) => message.id));
  };

  const sendTemplate = (conversationId: string, template: MessageTemplate, values: string[]) => {
    if (live) {
      const optimistic: InboxMessage = { id: localId("modelo"), author: "agent", authorName: template.name, kind: "template", text: fillTemplate(template.body, values), at: new Date().toISOString(), status: "sending", template: { header: template.header, footer: template.footer, buttons: template.buttons } };
      append(conversationId, [optimistic]);
      void callAction(sendInboxTemplateAction({ conversationId, templateId: template.id, values })).then((result) => {
        if (result.ok) settle(conversationId, optimistic.id, result.data.message, result.data.error);
        else drop(conversationId, optimistic.id, result.error);
      });
      return;
    }
    const message: InboxMessage = {
      id: localId("modelo"),
      author: "agent",
      authorName: template.name,
      kind: "template",
      text: fillTemplate(template.body, values),
      at: new Date().toISOString(),
      status: "sending",
      template: { header: template.header, footer: template.footer, buttons: template.buttons },
    };
    append(conversationId, [message]);
    deliver(conversationId, [message.id]);
  };

  const retry = (message: InboxMessage) => {
    if (!current) return;
    if (live) {
      const conversationId = current.id;
      setStatus(conversationId, message.id, "sending");
      void callAction(retryInboxMessageAction({ messageId: message.id })).then((result) => {
        if (result.ok) settle(conversationId, message.id, result.data.message, result.data.error);
        else {
          setStatus(conversationId, message.id, "failed");
          toast({ title: "A mensagem não saiu", description: result.error, tone: "danger" });
        }
      });
      return;
    }
    setStatus(current.id, message.id, "sending");
    deliver(current.id, [message.id]);
  };

  const notify = (title: string) =>
    toast({ title, description: live ? "Mudança guardada para a equipe." : "Conecte o canal para guardar as conversas.", tone: live ? "success" : "info", feedback: false });

  const startLive = ({ phone, name, template, values }: NewConversationInput) => {
    setNewOpen(false);
    void callAction(startInboxConversationAction({ phone, name, templateId: template.id, values })).then((result) => {
      if (!result.ok) {
        toast({ title: "Não deu para abrir a conversa", description: result.error, tone: "danger" });
        return;
      }
      const { conversation, error } = result.data;
      setConversations((list) => [conversation, ...list.filter((entry) => entry.id !== conversation.id)]);
      setTab("todas");
      setQuery("");
      setSelectedId(conversation.id);
      if (error) toast({ title: "O WhatsApp não entregou o modelo", description: error, tone: "danger" });
      else toast({ title: "Conversa aberta", description: "O modelo saiu. Quando o contato responder, a janela de 24 horas abre.", tone: "success", feedback: false });
    });
  };

  const startConversation = (input: NewConversationInput) => {
    if (live) return startLive(input);
    const { phone, name, template, values } = input;
    const id = localId("conversa");
    const at = new Date().toISOString();
    const contact: InboxContact = { id: localId("contato"), name: name || formatPhone(phone), phone, tags: [], source: "organico", stage: "novo", createdAt: at };
    const conversation: InboxConversation = {
      id,
      contact,
      status: "aberta",
      assigneeId: me,
      unread: 0,
      pinned: false,
      handoff: null,
      starred: false,
      waitingSince: null,
      windowExpiresAt: null,
      messages: [],
    };
    setConversations((list) => [conversation, ...list]);
    sendTemplate(id, template, values);
    setNewOpen(false);
    setTab("todas");
    setQuery("");
    select(id);
    toast({ title: "Conversa aberta", description: "O modelo saiu. Quando o contato responder, a janela de 24 horas abre.", tone: "success", feedback: false });
  };

  /* No canal sem formatação, os marcadores das respostas rápidas sairiam como asteriscos: vão sem eles. */
  const quickReplies = useMemo(
    () =>
      current
        ? sample.quickReplies.map((reply) => {
            const text = reply.text.replaceAll("{nome}", firstName(current.contact.name));
            return { ...reply, text: channel.formatting ? text : whatsappPlain(text) };
          })
        : [],
    [current, sample.quickReplies, channel.formatting],
  );

  const panel = usePresence(panelOpen && current !== null);

  const openNew = channel.startsConversation ? () => setNewOpen(true) : undefined;
  const openTemplates = channel.templates ? () => setTemplatesOpen(true) : undefined;

  return (
    <InboxChannelProvider channel={channel}>
    <div className={styles.screen} data-open={current ? "" : undefined} data-panel={(panelOpen && current) || undefined} data-list={listClosed && current ? "closed" : undefined} data-list-motion={listMoved || undefined}>
      <ConversationList
        unconnected={!live}
        conversations={sorted}
        team={team}
        stages={stages}
        selectedId={selectedId}
        tab={tab}
        query={query}
        me={me}
        now={now}
        drafts={drafts}
        rail={listClosed && Boolean(current)}
        onTab={setTab}
        onQuery={setQuery}
        onSelect={select}
        onNewConversation={openNew}
      />

      <section className={styles.thread} aria-label={current ? `Conversa com ${current.contact.name}` : "Conversa"}>
        {current ? (
          <ConversationThread
            key={current.id}
            conversation={current}
            team={team}
            now={now}
            listClosed={listClosed}
            panelOpen={panelOpen}
            replyTo={replyTo}
            draft={drafts[current.id] ?? ""}
            quickReplies={quickReplies}
            onBack={() => setSelectedId(null)}
            onToggleList={() => {
              setListMoved(true);
              setListClosed((value) => !value);
            }}
            onTogglePanel={() => {
              panelChosen.current = true;
              setPanelOpen((value) => !value);
            }}
            onPatch={(change, notice) => {
              patch(current.id, (conversation) => ({ ...conversation, ...change }));
              persist(current.id, {
                ...(change.status ? { status: change.status } : {}),
                ...(change.assigneeId !== undefined ? { assigneeId: change.assigneeId } : {}),
                ...(change.pinned !== undefined ? { pinned: change.pinned } : {}),
                ...(change.starred !== undefined ? { starred: change.starred } : {}),
                ...(change.handoff !== undefined ? { handoff: change.handoff !== null } : {}),
              });
              if (notice) notify(notice);
            }}
            onMarkUnread={() => {
              persist(current.id, { unread: 1 });
              patch(current.id, (conversation) => ({ ...conversation, unread: Math.max(1, conversation.unread) }));
              setSelectedId(null);
              notify("Conversa marcada como não lida");
            }}
            onReply={(message) => setReplyTo(quoteOf(message))}
            onCancelReply={() => setReplyTo(null)}
            onDraft={(text) => setDrafts((list) => ({ ...list, [current.id]: text }))}
            onSend={send}
            onRetry={retry}
            onOpenTemplates={openTemplates}
            onManageQuickReplies={live ? () => setRepliesOpen(true) : undefined}
            onSchedule={live || demo ? () => setScheduleOpen(true) : undefined}
            draftVersion={draftVersion}
            onConfirmAppointment={(event) => void confirmAppointment(current, event)}
            confirmingId={confirmingId}
            onQuote={usable ? () => setQuoteOpen(true) : undefined}
            onSendQuote={(quote) => void sendQuote(current, quote)}
            sendingQuoteId={sendingQuoteId}
          />
        ) : (
          <div className={styles.threadEmpty}>
            {/* O vazio no desenho do vazio das tabelas (2026-12-14, a pedido), com o glifo do canal no meio. */}
            <EmptyState
              icon={usable ? ChatsCircleIcon : channel.icon}
              satellites={[channel.icon, ChatTextIcon, NotePencilIcon, UserIcon, CalendarPlusIcon, LightningIcon]}
              title={usable ? "Selecione uma conversa" : `Conecte o ${channel.name}`}
              description={
                !usable
                  ? `As conversas do ${channel.name} da equipe chegam aqui depois de conectar a conta em Configurações, Canais.`
                  : openNew
                    ? `As mensagens do ${channel.name} da equipe aparecem aqui. Escolha uma conversa na lista ou comece uma nova.`
                    : `As mensagens diretas do ${channel.name} da equipe aparecem aqui. Escolha uma conversa na lista.`
              }
            >
              {!usable && (
                <Button size="sm" radius="md" variant="secondary" iconStart={<LinkIcon />} href="/configuracoes/integracoes/canais">
                  Conectar o {channel.name}
                </Button>
              )}
              {live && openNew && (
                <Button size="sm" radius="md" variant="secondary" iconStart={<NotePencilIcon />} onClick={openNew}>
                  Nova conversa
                </Button>
              )}
            </EmptyState>
          </div>
        )}
      </section>

      {current && panel.present && (
        <div className={styles.panel} data-state={panel.state} onAnimationEnd={panel.onAnimationEnd}>
          <ContactPanel
            key={current.id}
            conversation={current}
            team={team}
            stages={stages}
            now={now}
            onClose={() => {
              panelChosen.current = true;
              setPanelOpen(false);
            }}
            onContactChange={(change, notice) => {
              patch(current.id, (conversation) => ({ ...conversation, contact: { ...conversation.contact, ...change } }));
              if (live) persist(current.id, { ...(change.stage ? { stage: change.stage } : {}), ...(change.tags ? { tags: change.tags } : {}) });
              if (notice) notify(notice);
            }}
          />
        </div>
      )}

      {live && <QuickRepliesDialog open={repliesOpen} replies={sample.quickReplies} onClose={() => setRepliesOpen(false)} />}

      {(live || demo) && current && (
        <ScheduleDialog
          open={scheduleOpen}
          onClose={() => setScheduleOpen(false)}
          /* Só a conversa de verdade existe no banco; a de exemplo agenda sem vínculo, e o cartão fica na tela. */
          conversationId={live ? current.id : null}
          contactName={current.contact.name}
          channelName={channel.name}
          me={me}
          onScheduled={(event, confirm) => scheduled(current.id, event, confirm)}
        />
      )}

      {usable && current && (
        <QuoteComposeDialog
          open={quoteOpen}
          onClose={() => setQuoteOpen(false)}
          /* Só a conversa de verdade existe no banco; a de exemplo gera sem vínculo, e o cartão fica na tela. */
          conversationId={live ? current.id : null}
          contact={{ name: current.contact.name, phone: current.contact.phone, email: current.contact.email, company: current.contact.company, city: current.contact.city }}
          channelName={channel.name}
          onCreated={(quote) => {
            setQuoteOpen(false);
            setConversations((list) => list.map((conversation) => (conversation.id === current.id ? { ...conversation, messages: [...conversation.messages, quoteEntry(quote)] } : conversation)));
            toast({ title: "Orçamento gerado", description: `${quote.number} está em rascunho. Envie pelo cartão da conversa.`, tone: "success" });
          }}
        />
      )}

      {channel.templates && (
      <TemplateDialog
        open={templatesOpen}
        templates={templates}
        contactName={current?.contact.name ?? ""}
        me={meName}
        onClose={() => setTemplatesOpen(false)}
        onSend={(template, values) => {
          if (current) sendTemplate(current.id, template, values);
          setTemplatesOpen(false);
        }}
      />
      )}

      {channel.startsConversation && (
      <NewConversationDialog
        open={newOpen}
        templates={templates}
        conversations={conversations}
        me={meName}
        onClose={() => setNewOpen(false)}
        onStart={startConversation}
        onOpenExisting={(id) => {
          setNewOpen(false);
          setTab("todas");
          setQuery("");
          select(id);
          toast({ title: "Essa conversa já existe", description: "Abrimos a conversa com esse número.", tone: "info", feedback: false });
        }}
      />
      )}
    </div>
    </InboxChannelProvider>
  );
}
