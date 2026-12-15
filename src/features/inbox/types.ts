/*
 * O modelo da caixa de entrada dos canais de mensagem (WhatsApp e Instagram), no formato das APIs da Meta: situação de
 * entrega, janela de 24 horas e, no WhatsApp, modelos aprovados. Por enquanto a tela lê dados de exemplo; quando a
 * integração entrar, só a leitura e o envio trocam.
 */

import type { CalendarEvent } from "@/features/calendar/summary";
import type { ConversationQuote } from "@/features/quotes/conversation";

export type DeliveryStatus = "sending" | "sent" | "delivered" | "read" | "failed";

export type MessageAuthor = "contact" | "agent" | "system";

export type MessageKind = "text" | "image" | "audio" | "document" | "template" | "note";

export type MessageAttachment = {
  name: string;
  /** Em bytes. */
  size: number;
  /** Em segundos, para áudio. */
  duration?: number;
};

export type MessageQuote = { id: string; text: string; author: MessageAuthor; kind: MessageKind };

export type InboxMessage = {
  id: string;
  author: MessageAuthor;
  /** Quem da equipe escreveu, ou o nome do modelo. */
  authorName?: string;
  kind: MessageKind;
  text: string;
  at: string;
  /** Só nas mensagens que saem da equipe. */
  status?: DeliveryStatus;
  attachment?: MessageAttachment;
  replyTo?: MessageQuote;
  template?: { header?: string; footer?: string; buttons?: string[] };
  /**
   * Um compromisso da agenda marcado de dentro da conversa (2026-12-14). Não é mensagem guardada: a leitura da caixa
   * monta esta entrada a partir da agenda, na hora em que o compromisso foi marcado, e a conversa desenha o cartão.
   * Nada disto vai ao contato.
   */
  appointment?: CalendarEvent;
  /** Um orçamento gerado de dentro da conversa, pela mesma regra do compromisso: vem dos orçamentos, e não das mensagens. */
  quote?: ConversationQuote;
};

export type ConversationStatus = "aberta" | "aguardando" | "resolvida";

export type ContactSource = "anuncio" | "site" | "indicacao" | "instagram" | "organico";

export type ContactOrigin = {
  campaign?: string;
  ad?: string;
  utmSource?: string;
  utmMedium?: string;
  landingPage?: string;
  device?: string;
  location?: string;
};

export type InboxContact = {
  id: string;
  name: string;
  /** No WhatsApp: só dígitos, com o código do país, como 5511988887777. */
  phone?: string;
  /** No Instagram: o nome do perfil, sem o @. */
  username?: string;
  email?: string;
  company?: string;
  role?: string;
  city?: string;
  tags: string[];
  source: ContactSource;
  origin?: ContactOrigin;
  /** A etapa do funil em que o contato está. */
  stage: string;
  createdAt: string;
};

export type InboxConversation = {
  id: string;
  contact: InboxContact;
  status: ConversationStatus;
  assigneeId: string | null;
  /** Mensagens do contato que a equipe ainda não leu. */
  unread: number;
  pinned: boolean;
  starred: boolean;
  /** Desde quando o contato espera a equipe. */
  waitingSince: string | null;
  /** Até quando a janela de 24 horas fica aberta; nula quando o contato nunca escreveu. */
  windowExpiresAt: string | null;
  /** Com uma pessoa da equipe (2026-12-09): enquanto houver, as automações não respondem esta conversa. */
  handoff: { at: string; reason: string | null } | null;
  messages: InboxMessage[];
};

export type TeamMember = { id: string; name: string; role: string };

export type MessageTemplate = {
  id: string;
  name: string;
  category: "MARKETING" | "UTILITY";
  /** Corpo com {{1}}, {{2}}… */
  body: string;
  variables: string[];
  header?: string;
  footer?: string;
  buttons?: string[];
};

export type QuickReply = { id: string; shortcut: string; title: string; text: string };

export type ContactStage = { id: string; label: string; hue: string };

export type InboxSample = {
  /** O instante em que a amostra foi montada: as datas relativas da tela partem dele. */
  now: string;
  /** Quem está na tela. */
  me: string;
  team: TeamMember[];
  conversations: InboxConversation[];
  templates: MessageTemplate[];
  quickReplies: QuickReply[];
  stages: ContactStage[];
};
