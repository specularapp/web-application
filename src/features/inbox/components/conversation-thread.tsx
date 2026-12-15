"use client";

import {
  ArrowDownIcon,
  ArrowLeftIcon,
  CalculatorIcon,
  CalendarPlusIcon,
  ChatsCircleIcon,
  ChatTextIcon,
  CheckCircleIcon,
  DotsThreeIcon,
  FunnelIcon,
  PaletteIcon,
  LockSimpleIcon,
  LockSimpleOpenIcon,
  PushPinIcon,
  CaretLeftIcon,
  CaretRightIcon,
  StarIcon,
  UserIcon,
  HeadsetIcon,
  RobotIcon,
} from "@/components/ui/icon";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { AppointmentCard } from "@/features/calendar/components/appointment-card";
import type { CalendarEvent } from "@/features/calendar/summary";
import { ConversationQuoteCard } from "@/features/quotes/components/conversation-quote-card";
import type { ConversationQuote } from "@/features/quotes/conversation";
import type { RichKind } from "@/features/channels/rich";
import { IconButton } from "@/components/ui/icon-button";
import { Listbox, type ListboxOption } from "@/components/ui/listbox";
import { firstName, formatDayDivider, formatFull, formatTime, groupByDay, windowOpen } from "../inbox";
import type { MessageQuote, QuickReply, TeamMember, InboxConversation, InboxMessage } from "../types";
import { Composer } from "./composer";
import { MessageBubble } from "./message-bubble";
import { appearanceStyle } from "./appearance-style";
import styles from "./thread.module.css";
import wallpaper from "./wallpaper.module.css";
import type { InboxAppearance } from "../appearance";
import { useInboxChannel } from "../channels";

/** Quão perto do fim a conversa ainda conta como "no fim": a mensagem nova desce junto. */
const BOTTOM_SLACK = 80;


export type ConversationThreadProps = {
  conversation: InboxConversation;
  team: TeamMember[];
  now: string;
  listClosed: boolean;
  panelOpen: boolean;
  replyTo: MessageQuote | null;
  draft: string;
  quickReplies: QuickReply[];
  onBack: () => void;
  onToggleList: () => void;
  onTogglePanel: () => void;
  onPatch: (patch: Partial<InboxConversation>, notice?: string) => void;
  onMarkUnread: () => void;
  onReply: (message: InboxMessage) => void;
  onCancelReply: () => void;
  onDraft: (text: string) => void;
  onSend: (text: string, mode: "text" | "note", files: File[]) => void;
  onRetry: (message: InboxMessage) => void;
  /** Reagir, copiar, editar nota e apagar, pela barra da mensagem (2026-12-14). */
  onReact?: (message: InboxMessage, emoji: string) => void;
  onMessageAction?: (message: InboxMessage, action: "copy" | "edit" | "delete") => void;
  meName?: string;
  onOpenTemplates?: () => void;
  onManageQuickReplies?: () => void;
  /** Abre a janela de agendar um compromisso com o contato; só existe na caixa de verdade. */
  onSchedule?: () => void;
  /** Muda quando a tela escreve no campo por conta própria (a confirmação de um agendamento): o campo remonta com o texto. */
  draftVersion?: number;
  /** Confirma com o contato um compromisso marcado daqui: marca na agenda e manda a frase pela conversa. */
  onConfirmAppointment?: (event: CalendarEvent) => void;
  /** O compromisso com a confirmação em curso, pelo id. */
  confirmingId?: string | null;
  /** Abre a janela de gerar um orçamento para o contato; só existe onde há conversa para abrir. */
  onQuote?: () => void;
  /** O fundo da conversa e a cor do balão de quem está na tela, e quem abre o menu deles (2026-12-14). */
  appearance?: InboxAppearance;
  onAppearance?: () => void;
  richKinds?: readonly RichKind[];
  onRich?: (kind: RichKind) => void;
  /** Envia ao contato um orçamento gerado daqui: marca como enviado e manda o link pela conversa. */
  onSendQuote?: (quote: ConversationQuote) => void;
  /** O orçamento com o envio em curso, pelo id. */
  sendingQuoteId?: string | null;
};

/**
 * A conversa aberta: o cabeçalho com quem é, a janela de 24 horas e as ações (situação, responsável, favorita, mais
 * ações e a ficha), as mensagens por dia sobre o fundo pontilhado e o campo no pé.
 */
export function ConversationThread({
  conversation,
  team,
  now,
  listClosed,
  panelOpen,
  replyTo,
  draft,
  quickReplies,
  onBack,
  onToggleList,
  onTogglePanel,
  onPatch,
  onMarkUnread,
  onReply,
  onCancelReply,
  onDraft,
  onSend,
  onRetry,
  onReact,
  onMessageAction,
  meName,
  onOpenTemplates,
  onManageQuickReplies,
  onSchedule,
  draftVersion = 0,
  onConfirmAppointment,
  confirmingId = null,
  onQuote,
  appearance,
  onAppearance,
  richKinds,
  onRich,
  onSendQuote,
  sendingQuoteId = null,
}: ConversationThreadProps) {
  const { contact } = conversation;
  const name = firstName(contact.name);
  const open = windowOpen(conversation.windowExpiresAt, now);
  const days = useMemo(() => groupByDay(conversation.messages), [conversation.messages]);
  const assignee = team.find((member) => member.id === conversation.assigneeId) ?? null;
  const scroller = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);

  // A conversa abre no fim e desce junto quando chega mensagem, a menos que a pessoa tenha subido para ler
  const lastId = conversation.messages.at(-1)?.id;
  const stickToBottom = useRef(true);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element && stickToBottom.current) element.scrollTop = element.scrollHeight;
  }, [conversation.id, lastId]);

  const onScroll = () => {
    const element = scroller.current;
    if (!element) return;
    const bottom = element.scrollHeight - element.scrollTop - element.clientHeight < BOTTOM_SLACK;
    stickToBottom.current = bottom;
    if (bottom !== atBottom) setAtBottom(bottom);
  };

  const channel = useInboxChannel();
  const windowHint =
    open && conversation.windowExpiresAt
      ? `Janela de 24 horas aberta até ${formatTime(conversation.windowExpiresAt)}`
      : channel.templates
        ? "Janela de 24 horas fechada: só modelos aprovados"
        : "Janela de 24 horas fechada: só nota interna";

  const assigneeOptions: ListboxOption<string>[] = [
    {
      value: "",
      label: "Sem responsável",
      media: (
        <span className={styles.noAssignee} aria-hidden="true">
          <UserIcon />
        </span>
      ),
    },
    ...team.map((member) => ({ value: member.id, label: member.name, caption: member.role, media: <Avatar name={member.name} src={member.avatarUrl ?? undefined} seed={member.id} size="xs" /> })),
  ];

  return (
    <>
      <header className={styles.head}>
        <span className={styles.listToggle}>
          <IconButton label={listClosed ? "Mostrar a lista de conversas" : "Recolher a lista de conversas"} variant="ghost" size="sm" aria-pressed={listClosed} onClick={onToggleList}>
            {listClosed ? <CaretRightIcon /> : <CaretLeftIcon />}
          </IconButton>
        </span>
        <span className={styles.back}>
          <IconButton label="Voltar para a lista" variant="ghost" size="sm" onClick={onBack}>
            <ArrowLeftIcon />
          </IconButton>
        </span>
        <Avatar name={contact.name} seed={contact.id} size="sm" />
        <span className={styles.name}>
          <span className={styles.title}>
            <strong>{contact.name}</strong>
            <Badge size="sm" tone={open ? "success" : "warning"} icon={open ? <LockSimpleOpenIcon /> : <LockSimpleIcon />} label={windowHint} title={windowHint} />
            {conversation.handoff && <Badge size="sm" tone="info" icon={<HeadsetIcon />} label="Com atendente" title={conversation.handoff.reason ? `Com atendente: ${conversation.handoff.reason}` : "Com atendente: as automações não respondem"} />}
          </span>
          <span className={styles.subline}>{channel.address(contact)}</span>
        </span>

        <div className={styles.actions}>
          <span className={`${styles.assignee} ${styles.optional}`} title={assignee ? `Vendedor responsável: ${assignee.name}` : "Sem vendedor responsável"}>
            <Listbox
              label="Vendedor responsável pela conversa"
              value={conversation.assigneeId ?? ""}
              options={assigneeOptions}
              iconOnly
              icon={assignee ? <Avatar name={assignee.name} src={assignee.avatarUrl ?? undefined} seed={assignee.id} size="xs" /> : <UserIcon />}
              searchable
              searchPlaceholder="Buscar pessoa da equipe"
              emptyLabel="Ninguém da equipe com esse nome."
              onChange={(id) => {
                const member = team.find((item) => item.id === id);
                onPatch({ assigneeId: member?.id ?? null, ...(member ? { waitingSince: null } : {}) }, member ? `Vendedor: ${firstName(member.name)}` : "Conversa sem vendedor responsável");
              }}
            />
          </span>
          <span className={styles.optional}>
            <IconButton
              label={conversation.starred ? "Tirar das favoritas" : "Favoritar a conversa"}
              variant="ghost"
              size="sm"
              className={styles.starToggle}
              aria-pressed={conversation.starred}
              onClick={() => onPatch({ starred: !conversation.starred })}
            >
              <StarIcon weight={conversation.starred ? "fill" : "regular"} />
            </IconButton>
          </span>
          <DropdownMenu
            label="Mais ações"
            triggerLabel="Mais ações da conversa"
            icon={<DotsThreeIcon />}
            size="sm"
            searchable={false}
            sections={[
              {
                id: "conversa",
                items: [
                  {
                    id: "fixar",
                    label: conversation.pinned ? "Desafixar" : "Fixar no topo",
                    icon: PushPinIcon,
                    onSelect: () => onPatch({ pinned: !conversation.pinned }, conversation.pinned ? "Conversa desafixada" : "Conversa fixada"),
                  },
                  { id: "nao-lida", label: "Marcar como não lida", icon: ChatsCircleIcon, onSelect: onMarkUnread },
                  conversation.handoff
                    ? { id: "automacao", label: "Devolver para a automação", icon: RobotIcon, onSelect: () => onPatch({ handoff: null }, "As automações voltam a responder esta conversa") }
                    : { id: "assumir", label: "Assumir o atendimento", icon: HeadsetIcon, accent: "var(--sys-blue)", onSelect: () => onPatch({ handoff: { at: new Date().toISOString(), reason: "Assumida pela equipe" } }, "Conversa com você: as automações param de responder") },
                  conversation.status === "resolvida"
                    ? { id: "reabrir", label: "Reabrir conversa", icon: ChatsCircleIcon, onSelect: () => onPatch({ status: "aberta" }, "Conversa reaberta") }
                    : { id: "resolver", label: "Resolver conversa", icon: CheckCircleIcon, accent: "var(--sys-green)", onSelect: () => onPatch({ status: "resolvida", waitingSince: null }, "Conversa resolvida") },
                ],
              },
              {
                id: "atendimento",
                items: [
                  ...(channel.templates && onOpenTemplates ? [{ id: "modelo", label: "Enviar modelo aprovado", icon: ChatTextIcon, onSelect: onOpenTemplates }] : []),
                  ...(onSchedule ? [{ id: "agendar", label: "Agendar compromisso", icon: CalendarPlusIcon, accent: "var(--sys-red)", onSelect: onSchedule }] : []),
                  ...(onQuote ? [{ id: "orcamento", label: "Gerar orçamento", icon: CalculatorIcon, accent: "var(--sys-orange)", onSelect: onQuote }] : []),
                  { id: "funil", label: "Abrir o funil de vendas", icon: FunnelIcon, accent: "var(--sys-teal)", href: "/crm" },
                ],
              },
              ...(onAppearance ? [{ id: "aparencia", items: [{ id: "aparencia", label: "Fundo e cor do balão", icon: PaletteIcon, accent: "var(--sys-pink)", onSelect: onAppearance }] }] : []),
            ]}
          />
          <IconButton label={panelOpen ? "Esconder a ficha do contato" : "Mostrar a ficha do contato"} variant="ghost" size="sm" aria-pressed={panelOpen} onClick={onTogglePanel}>
            {panelOpen ? <CaretRightIcon /> : <CaretLeftIcon />}
          </IconButton>
        </div>
      </header>

      {/* O fundo da conversa vai por trás das mensagens e do campo, que flutua por cima dele (2026-12-14, a pedido: "o bg
          tem que ficar atrás do input"); as mensagens terminam onde o campo começa, então o texto não passa por trás. */}
      <div className={`${styles.stage} ${wallpaper.wallpaper}`} data-wallpaper={appearance?.wallpaper} style={appearance ? appearanceStyle(appearance) : undefined}>
      <div className={styles.body}>
        <div className={styles.messages} ref={scroller} onScroll={onScroll}>
          {days.length === 0 ? (
            <p className={styles.noMessages}>{channel.templates ? `Nenhuma mensagem ainda. Envie um modelo aprovado para começar a conversa com ${name}.` : "Nenhuma mensagem ainda."}</p>
          ) : (
            days.map((day) => (
              <section key={day.key} className={styles.dayGroup} aria-label={formatDayDivider(day.at, now)}>
                <div className={styles.day}>
                  <span title={formatFull(day.at).split(" às")[0]}>{formatDayDivider(day.at, now)}</span>
                </div>
                {day.items.map(({ message, first }) =>
                  message.appointment ? (
                    /* O compromisso marcado daqui entra como cartão, do lado da equipe, e não como balão. */
                    <div key={message.id} className={styles.row} data-out="" data-first="">
                      <AppointmentCard
                        event={message.appointment}
                        team={team}
                        confirming={confirmingId === message.appointment.id}
                        onConfirm={onConfirmAppointment ? () => onConfirmAppointment(message.appointment!) : undefined}
                      />
                    </div>
                  ) : message.quote ? (
                    <div key={message.id} className={styles.row} data-out="" data-first="">
                      <ConversationQuoteCard quote={message.quote} sending={sendingQuoteId === message.quote.id} onSend={onSendQuote ? () => onSendQuote(message.quote!) : undefined} />
                    </div>
                  ) : (
                    <MessageBubble key={message.id} message={message} first={first} contactName={name} onReply={onReply} onRetry={onRetry} onReact={onReact} onAction={onMessageAction} meName={meName} authorAvatarUrl={message.author === "contact" ? null : (team.find((member) => member.name === message.authorName)?.avatarUrl ?? null)} />
                  ),
                )}
              </section>
            ))
          )}
        </div>

        {!atBottom && (
          <span className={styles.toBottom}>
            <IconButton
              label="Ir para as mensagens mais recentes"
              variant="outline"
              size="sm"
              radius="md"
              onClick={() => {
                stickToBottom.current = true;
                setAtBottom(true);
                scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
              }}
            >
              <ArrowDownIcon />
            </IconButton>
          </span>
        )}
      </div>

      <Composer
        key={`${conversation.id}:${draftVersion}`}
        contactName={name}
        open={open}
        closedAt={conversation.windowExpiresAt}
        replyTo={replyTo}
        onCancelReply={onCancelReply}
        draft={draft}
        onDraft={onDraft}
        quickReplies={quickReplies}
        onSend={onSend}
        onOpenTemplates={onOpenTemplates}
        onManageQuickReplies={onManageQuickReplies}
        onSchedule={onSchedule}
        onQuote={onQuote}
        richKinds={richKinds}
        onRich={onRich}
      />
      </div>
    </>
  );
}
