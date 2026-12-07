import type { ContactStage, DeliveryStatus, InboxContact, InboxConversation, InboxMessage, InboxSample, QuickReply, TeamMember } from "./types";

/*
 * O que as amostras dos canais dividem enquanto as integrações não existem: a equipe, as etapas do funil, as respostas
 * rápidas e os montadores de conversa. As datas são relativas ao instante em que a amostra é montada, para a tela sempre
 * ter conversa de hoje, de ontem e da semana passada.
 */

const MINUTE = 60_000;
const DAY_MINUTES = 24 * 60;

export const sampleTeam: TeamMember[] = [
  { id: "u-ana", name: "Ana Ribeiro", role: "Comercial" },
  { id: "u-bruno", name: "Bruno Lima", role: "Design" },
  { id: "u-carla", name: "Carla Mendes", role: "Atendimento" },
  { id: "u-diego", name: "Diego Souza", role: "Desenvolvimento" },
];

export const sampleStages: ContactStage[] = [
  { id: "novo", label: "Novo contato", hue: "var(--sys-gray)" },
  { id: "conversa", label: "Em conversa", hue: "var(--sys-blue)" },
  { id: "proposta", label: "Proposta enviada", hue: "var(--sys-orange)" },
  { id: "negociacao", label: "Negociação", hue: "var(--sys-purple)" },
  { id: "fechado", label: "Fechado", hue: "var(--sys-green)" },
];

export const sampleQuickReplies: QuickReply[] = [
  { id: "r-oi", shortcut: "oi", title: "Saudação", text: "Oi, {nome}! Tudo bem? Obrigada por chamar. Como posso ajudar?" },
  { id: "r-prazo", shortcut: "prazo", title: "Prazo de entrega", text: "Nosso prazo médio para um site institucional é de *4 a 6 semanas*, contando da aprovação do briefing." },
  { id: "r-orcamento", shortcut: "orcamento", title: "Pedido de orçamento", text: "Para montar o orçamento, me conta: qual o objetivo do projeto, quantas páginas imagina e se já tem identidade visual?" },
  { id: "r-pagamento", shortcut: "pagamento", title: "Formas de pagamento", text: "Trabalhamos com entrada de 40% na aprovação e o restante na entrega, por boleto, cartão ou transferência." },
  { id: "r-reuniao", shortcut: "reuniao", title: "Agendar reunião", text: "Que tal uma chamada rápida de 30 minutos para alinharmos tudo? Me diz o melhor dia e horário para você." },
  { id: "r-obrigado", shortcut: "obrigado", title: "Agradecimento", text: "Muito obrigada, {nome}! Qualquer coisa, estou por aqui." },
];

export type MessageSeed = Omit<InboxMessage, "id" | "at"> & { minutesAgo: number };

export function conversation(
  base: number,
  data: Omit<InboxConversation, "messages" | "windowExpiresAt" | "waitingSince" | "contact"> & {
    contact: Omit<InboxContact, "createdAt"> & { createdDaysAgo: number };
    waitingMinutes?: number;
    messages: MessageSeed[];
  },
): InboxConversation {
  const at = (minutesAgo: number) => new Date(base - minutesAgo * MINUTE).toISOString();
  const messages = data.messages.map(({ minutesAgo, ...message }, index) => ({ ...message, id: `${data.id}-m${index + 1}`, at: at(minutesAgo) }));
  const lastFromContact = data.messages.filter((message) => message.author === "contact").at(-1);
  const { createdDaysAgo, ...contact } = data.contact;
  return {
    ...data,
    contact: { ...contact, createdAt: at(createdDaysAgo * DAY_MINUTES) },
    messages,
    waitingSince: data.waitingMinutes === undefined ? null : at(data.waitingMinutes),
    windowExpiresAt: lastFromContact ? at(lastFromContact.minutesAgo - DAY_MINUTES) : null,
  };
}

export const fromContact = (minutesAgo: number, text: string, extra: Partial<MessageSeed> = {}): MessageSeed => ({ minutesAgo, author: "contact", kind: "text", text, ...extra });

export const fromTeam = (minutesAgo: number, text: string, authorName: string, status: DeliveryStatus = "read", extra: Partial<MessageSeed> = {}): MessageSeed => ({
  minutesAgo,
  author: "agent",
  authorName,
  kind: "text",
  text,
  status,
  ...extra,
});


/** A caixa vazia de um canal sem amostra e ainda não conectado (o Messenger): a tela aparece sem conversa nenhuma. */
export const emptyInbox = (now: Date): InboxSample => ({ now: now.toISOString(), me: "", team: [], conversations: [], templates: [], quickReplies: sampleQuickReplies, stages: sampleStages });
