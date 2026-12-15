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
  /**
   * O endereço da foto quando ela existe neste navegador (a que acabou de ser enviada desta tela, um `blob:`). Nunca
   * é gravado: a caixa ainda não baixa a mídia do canal, e sem endereço a foto aparece no espaço reservado.
   */
  url?: string;
};

/** A mensagem citada numa resposta; o anexo vai junto para a citação de foto ou documento mostrar o arquivo. */
/** Uma reação na mensagem, como no WhatsApp: uma da equipe e uma do contato, cada uma com o emoji e de quem é. */
export type MessageReaction = { from: "agent" | "contact"; emoji: string; by?: string };

/** As reações que a barra da mensagem oferece, as mesmas do ERP da Milena Kerbage e do WhatsApp. */
export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"] as const;

export type MessageQuote = { id: string; text: string; author: MessageAuthor; kind: MessageKind; attachment?: MessageAttachment };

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
  /** As reações da equipe e do contato (2026-12-14). */
  reactions?: MessageReaction[];
  /** O modelo aprovado, ou a mensagem além do texto (`rich`: pergunta com opções, Pix, link, localização, contato). */
  template?: { header?: string; footer?: string; buttons?: string[]; rich?: string; amount?: number; code?: string };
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
  /** O vendedor responsável: o do cabeçalho da conversa, que conta nas vendas. */
  assigneeId: string | null;
  /** Os desenvolvedores responsáveis, escolhidos na ficha (2026-12-14); pode ser mais de um. */
  developerIds: string[];
  /** Os valores digitados na ficha, em centavos (2026-12-14); nulos mostram a soma dos orçamentos da conversa. */
  soldValue: number | null;
  negotiationValue: number | null;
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

/** Quem é da equipe na caixa; a foto aparece pequena junto do cliente nas conversas de que a pessoa é responsável. */
export type TeamMember = { id: string; name: string; role: string; avatarUrl?: string | null };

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
  /** O fundo da conversa e a cor do balão que a pessoa escolheu para ela (2026-12-14). */
  appearance?: import("./appearance").InboxAppearance;
  /** As chaves Pix salvas nas contas bancárias, para o Pix da conversa sair sem digitar a chave (2026-12-15). */
  pixKeys?: import("@/features/finance/accounts").SavedPixKey[];
  /** As contas de recebimento conectadas, que geram o Pix e o link de pagamento na conversa (2026-12-15). */
  paymentProviders?: import("@/features/payments/providers").PaymentProvider[];
  /** Quem manda, como o contato vê: o nome e a logo da equipe, para a prévia das mensagens. */
  sender?: { name: string; logoUrl: string | null };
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
