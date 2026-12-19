"use client";

import { CalendarPlusIcon, ChatTextIcon, ChatsCircleIcon, LightningIcon, LinkIcon, NotePencilIcon, PlusIcon, UserIcon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { usePresence } from "@/hooks/use-presence";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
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
import { editInboxNoteAction, reactInboxMessageAction, removeInboxMessageAction, saveInboxAppearanceAction, sendInboxRichAction, retryInboxMessageAction, sendInboxMessageAction, sendInboxTemplateAction, startInboxConversationAction, syncInstagramDirectAction, updateInboxConversationAction } from "../actions";
import { byLastMessage, fillTemplate, firstName, formatPhone, windowOpen, type InboxTab } from "../inbox";
import type { DeliveryStatus, MessageKind, MessageQuote, MessageReaction, MessageTemplate, InboxContact, InboxConversation, InboxMessage, InboxSample } from "../types";
import { channels, InboxChannelProvider, type ChannelId } from "../channels";
import { whatsappPlain } from "../format";
import { pixCodeOf, richByChannel, richSummary, type RichKind, type RichMessage } from "@/features/channels/rich";
import { ContactPanel } from "./contact-panel";
import { RichMessageDialog } from "./rich-message-dialog";
import { generatePaymentAction } from "@/features/payments/actions";
import { AppearanceDialog } from "./appearance-dialog";
import { defaultAppearance, type InboxAppearance } from "../appearance";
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

const quoteOf = (message: InboxMessage): MessageQuote => ({ id: message.id, text: message.text, author: message.author, kind: message.kind, ...(message.attachment ? { attachment: message.attachment } : {}) });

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

  /* As DMs do Instagram pela API (2026-12-18, a pedido: "faça pela API"): a Meta não manda o aviso das mensagens
     diretas, então a caixa do Instagram busca as conversas ao abrir e a cada minuto, enquanto está à vista. */
  useEffect(() => {
    if (!live || channelId !== "instagram") return;
    let alive = true;
    let warned = false;
    const pull = async () => {
      if (document.visibilityState !== "visible") return;
      const result = await callAction(syncInstagramDirectAction());
      if (!alive) return;
      if (result.ok && result.imported > 0) router.refresh();
      if (!result.ok && !warned) {
        warned = true;
        toast({ title: "Não deu para buscar as DMs do Instagram", description: result.error, tone: "warning" });
      }
    };
    void pull();
    const timer = window.setInterval(() => void pull(), 60_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [live, channelId, router, toast]);

  /* O compromisso marcado entra na conversa como cartão, na hora; a próxima leitura da caixa traz o mesmo cartão da
     agenda, com o mesmo id, e toma o lugar deste. */
  const scheduled = (conversationId: string, event: CalendarEvent, confirm: boolean) => {
    setScheduleOpen(false);
    setConversations((list) => list.map((conversation) => (conversation.id === conversationId ? { ...conversation, messages: [...conversation.messages, appointmentMessage(event)] } : conversation)));
    /* A confirmação sai direto para o contato e nunca passa pelo campo de mensagem (2026-12-18, a pedido: "na verdade
       nunca deve aparecer no input"). Com a janela de 24 horas fechada, só a agenda muda. */
    const conversation = conversations.find((entry) => entry.id === conversationId);
    const canSend = Boolean(confirm && conversation && windowOpen(conversation.windowExpiresAt, new Date().toISOString()));
    if (canSend) send(confirmationText(event), "text", []);
    toast({
      title: "Compromisso agendado",
      description: !confirm ? event.title : canSend ? `A confirmação foi enviada para ${firstName(conversation?.contact.name ?? "")}.` : "A janela de 24 horas está fechada, então a confirmação não foi enviada.",
      tone: confirm && !canSend ? "warning" : "success",
    });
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
  const persist = (id: string, change: { status?: InboxConversation["status"]; assigneeId?: string | null; developerIds?: string[]; soldValue?: number | null; negotiationValue?: number | null; pinned?: boolean; starred?: boolean; unread?: 0 | 1; stage?: string; tags?: string[]; handoff?: boolean }) => {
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
            ...files.map((file): InboxMessage => ({ ...base, id: localId("arquivo"), kind: kindOf(file), text: "", status: "sending", attachment: { name: file.name, size: file.size, ...(file.type.startsWith("image/") ? { url: URL.createObjectURL(file) } : {}) } })),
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

  /* ---------- Fundo da conversa e cor do balão, de cada pessoa (2026-12-14) ---------- */

  const [appearance, setAppearance] = useState<InboxAppearance>(sample.appearance ?? defaultAppearance);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const appearanceTimer = useRef<number | undefined>(undefined);

  /* Vale na hora na tela; a conta guarda depois de uma pausa curta, para não gravar a cada toque nas bolinhas. */
  const latestAppearance = useRef(appearance);
  const changeAppearance = (patch: Partial<InboxAppearance>) => {
    const next = { ...latestAppearance.current, ...patch };
    latestAppearance.current = next;
    setAppearance(next);
    window.clearTimeout(appearanceTimer.current);
    appearanceTimer.current = window.setTimeout(() => {
      void callAction(saveInboxAppearanceAction(latestAppearance.current)).then((result) => {
        if (!result.ok) toast({ title: "Não deu para guardar a aparência", description: result.error, tone: "warning" });
      });
    }, 600);
  };

  /* ---------- Enquete, Pix, link, localização, pedir localização e contato (2026-12-14) ---------- */

  const [richKind, setRichKind] = useState<RichKind | null>(null);
  const [sendingRich, setSendingRich] = useState(false);

  const sendRich = async (sent: RichMessage) => {
    let message = sent;
    if (!current) return;
    const conversationId = current.id;
    if (!live) {
      /* A conversa de exemplo: a mensagem fica só na tela, como sairia, e anda até entregue. Com uma conta de
         recebimento escolhida, o Pix e o link são gerados de verdade nela (2026-12-15, a pedido: "conectei, agora como
         faço para enviar link e Pix"), para a equipe testar a conta antes de conectar o WhatsApp; nada sai para ninguém. */
      const provider = message.type === "pix" ? message.provider : message.payment?.provider;
      if (provider) {
        setSendingRich(true);
        const generated = await callAction(
          generatePaymentAction({
            provider,
            kind: message.type,
            amount: message.type === "pix" ? message.amount : (message.payment?.amount ?? 0),
            title: (message.type === "pix" ? message.description : message.text).slice(0, 120) || `Cobrança para ${current.contact.name}`,
            payerEmail: message.type === "pix" ? (message.payerEmail ?? null) : null,
            payerName: current.contact.name,
          }),
        );
        setSendingRich(false);
        if (!generated.ok) return toast({ title: "A cobrança não foi gerada", description: generated.error, tone: "danger" });
        message = message.type === "pix" ? { ...message, code: generated.payment.code ?? undefined } : { ...message, url: generated.payment.url ?? "" };
        toast({ title: message.type === "pix" ? "Pix gerado na sua conta" : "Link gerado na sua conta", description: "É uma conversa de exemplo: nada foi enviado ao contato.", tone: "success" });
      }
      const reference = `demo${Date.now().toString(36)}`;
      const summary = richSummary(message, reference);
      const entry: InboxMessage = {
        id: localId("rica"),
        author: "agent",
        authorName: meName,
        at: new Date().toISOString(),
        kind: "text",
        text: summary.text,
        status: "sending",
        template: { footer: summary.footer, buttons: summary.buttons, rich: message.type, ...(message.type === "pix" ? { amount: message.amount, code: pixCodeOf(message, reference) } : {}) },
      };
      append(conversationId, [entry]);
      deliver(conversationId, [entry.id]);
      setRichKind(null);
      return;
    }
    setSendingRich(true);
    const result = await callAction(sendInboxRichAction({ conversationId, message }));
    setSendingRich(false);
    if (!result.ok) return toast({ title: "A mensagem não saiu", description: result.error, tone: "danger" });
    append(conversationId, [result.data.message]);
    setRichKind(null);
    if (result.data.error) toast({ title: `O ${channel.name} não entregou`, description: result.data.error, tone: "danger" });
    else if (result.data.fallback) toast({ title: "O Pix saiu como texto", description: "A conta do WhatsApp não está habilitada para pagamentos: o contato recebeu o código copia e cola.", tone: "warning" });
    if (result.data.qrError) toast({ title: "O QR Code do Pix não saiu", description: result.data.qrError, tone: "warning" });
    if (result.data.receivableError) toast({ title: "A conta a receber não foi criada", description: `${result.data.receivableError} Lance em Financeiro, Contas a receber.`, tone: "warning" });
  };

  /* ---------- Reagir, copiar, editar nota e apagar (2026-12-14) ---------- */

  const [removing, setRemoving] = useState<{ message: InboxMessage; busy: boolean } | null>(null);
  const [editing, setEditing] = useState<{ message: InboxMessage; text: string; busy: boolean } | null>(null);

  const patchMessage = (conversationId: string, messageId: string, change: (message: InboxMessage) => InboxMessage) =>
    patch(conversationId, (conversation) => ({ ...conversation, messages: conversation.messages.map((message) => (message.id === messageId ? change(message) : message)) }));

  /* A reação aparece na hora; com o canal de verdade ela sai pela Meta, e se a Meta recusar volta a de antes. */
  const react = (message: InboxMessage, emoji: string) => {
    if (!current) return;
    const conversationId = current.id;
    const before = message.reactions ?? [];
    const next = before.find((reaction) => reaction.from === "agent")?.emoji === emoji ? "" : emoji;
    const after: MessageReaction[] = [...before.filter((reaction) => reaction.from !== "agent"), ...(next ? [{ from: "agent" as const, emoji: next, by: meName }] : [])];
    patchMessage(conversationId, message.id, (entry) => ({ ...entry, reactions: after }));
    if (!live) return;
    void callAction(reactInboxMessageAction({ messageId: message.id, emoji: next })).then((result) => {
      if (result.ok) patchMessage(conversationId, message.id, (entry) => ({ ...entry, reactions: result.data.reactions }));
      else {
        patchMessage(conversationId, message.id, (entry) => ({ ...entry, reactions: before }));
        toast({ title: next ? "A reação não saiu" : "A reação não saiu do WhatsApp", description: result.error, tone: "danger" });
      }
    });
  };

  const messageAction = (message: InboxMessage, action: "copy" | "edit" | "delete") => {
    if (action === "copy") {
      void navigator.clipboard
        ?.writeText(whatsappPlain(message.text))
        .then(() => notify("Texto copiado"))
        .catch(() => toast({ title: "Não deu para copiar", description: "O navegador não deixou usar a área de transferência.", tone: "warning" }));
      return;
    }
    if (action === "edit") setEditing({ message, text: message.text, busy: false });
    else setRemoving({ message, busy: false });
  };

  const confirmRemove = async () => {
    if (!current || !removing) return;
    const conversationId = current.id;
    const { message } = removing;
    if (live) {
      setRemoving({ message, busy: true });
      const result = await callAction(removeInboxMessageAction({ messageId: message.id }));
      if (!result.ok) {
        setRemoving({ message, busy: false });
        toast({ title: "Não deu para apagar", description: result.error, tone: "danger" });
        return;
      }
    }
    patch(conversationId, (conversation) => ({ ...conversation, messages: conversation.messages.filter((entry) => entry.id !== message.id) }));
    setRemoving(null);
    notify(message.kind === "note" ? "Nota apagada" : "Mensagem apagada do Specular");
  };

  const saveNote = async () => {
    if (!current || !editing) return;
    const conversationId = current.id;
    const text = editing.text.trim();
    if (!text || text === editing.message.text) return setEditing(null);
    if (live) {
      setEditing({ ...editing, busy: true });
      const result = await callAction(editInboxNoteAction({ messageId: editing.message.id, text }));
      if (!result.ok) {
        setEditing({ ...editing, busy: false });
        toast({ title: "Não deu para salvar a nota", description: result.error, tone: "danger" });
        return;
      }
    }
    patchMessage(conversationId, editing.message.id, (entry) => ({ ...entry, text }));
    setEditing(null);
    notify("Nota salva");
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
      developerIds: [],
        soldValue: null,
        negotiationValue: null,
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
            onReact={usable ? react : undefined}
            onMessageAction={usable ? messageAction : undefined}
            meName={meName}
            onOpenTemplates={openTemplates}
            onManageQuickReplies={live ? () => setRepliesOpen(true) : undefined}
            onSchedule={live || demo ? () => setScheduleOpen(true) : undefined}
            onConfirmAppointment={(event) => void confirmAppointment(current, event)}
            confirmingId={confirmingId}
            onQuote={usable ? () => setQuoteOpen(true) : undefined}
            appearance={appearance}
            onAppearance={() => setAppearanceOpen(true)}
            richKinds={usable ? richByChannel[channelId] : []}
            onRich={usable ? setRichKind : undefined}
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
                <Button size="sm" radius="md" variant="secondary" iconStart={<PlusIcon />} onClick={openNew}>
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
            onValuesChange={(values) => {
              patch(current.id, (conversation) => ({ ...conversation, ...values }));
              persist(current.id, values);
              notify("Valor salvo");
            }}
            onDevelopersChange={(developerIds) => {
              patch(current.id, (conversation) => ({ ...conversation, developerIds }));
              persist(current.id, { developerIds });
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

      {usable && current && (
        <RichMessageDialog kind={richKind} channel={channelId} channelName={channel.name} contactName={current.contact.name} sender={sample.sender} pixKeys={sample.pixKeys} providers={sample.paymentProviders} contactEmail={current.contact.email} sending={sendingRich} onClose={() => setRichKind(null)} onSend={(message) => void sendRich(message)} />
      )}

      <AppearanceDialog open={appearanceOpen} value={appearance} onChange={changeAppearance} onClose={() => setAppearanceOpen(false)} />

      <ConfirmDialog
        open={removing !== null}
        pending={removing?.busy}
        title={removing?.message.kind === "note" ? "Apagar a nota?" : "Apagar do Specular?"}
        description={
          removing?.message.kind === "note"
            ? "A nota some da conversa para toda a equipe."
            : `A mensagem some desta conversa para toda a equipe. No ${channel.name} do contato ela continua: a API da Meta não apaga mensagens no aparelho dele.`
        }
        confirmLabel="Apagar"
        onClose={() => setRemoving(null)}
        onConfirm={() => void confirmRemove()}
      />

      <Dialog open={editing !== null} onClose={() => !editing?.busy && setEditing(null)} label="Editar nota interna" size="sm" surface="solid">
        {editing && (
          <>
            <DialogHeader title="Editar nota interna" description="Só a equipe vê." onClose={() => setEditing(null)} closeDisabled={editing.busy} />
            <div className={styles.noteEditor}>
              <Textarea rows={5} value={editing.text} maxLength={4096} aria-label="Texto da nota" disabled={editing.busy} onChange={(change) => setEditing({ ...editing, text: change.target.value })} />
            </div>
            <DialogFooter mobile="always">
              <Button variant="outline" radius="md" disabled={editing.busy} onClick={() => setEditing(null)}>
                Cancelar
              </Button>
              <Button radius="md" loading={editing.busy} disabled={!editing.text.trim() || editing.text.trim() === editing.message.text} onClick={() => void saveNote()}>
                Salvar nota
              </Button>
            </DialogFooter>
          </>
        )}
      </Dialog>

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
