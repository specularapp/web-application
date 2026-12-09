import type { ContactStage, InboxSample, QuickReply } from "./types";

/*
 * O que a caixa de entrada traz de fábrica (2026-12-09): as etapas do contato, que são do produto e moram na tabela como
 * lista fechada, e as respostas rápidas de partida, que valem até a equipe salvar as dela.
 */

export const contactStages: ContactStage[] = [
  { id: "novo", label: "Novo contato", hue: "var(--sys-gray)" },
  { id: "conversa", label: "Em conversa", hue: "var(--sys-blue)" },
  { id: "proposta", label: "Proposta enviada", hue: "var(--sys-orange)" },
  { id: "negociacao", label: "Negociação", hue: "var(--sys-purple)" },
  { id: "fechado", label: "Fechado", hue: "var(--sys-green)" },
];

export const starterQuickReplies: QuickReply[] = [
  { id: "inicial-oi", shortcut: "oi", title: "Saudação", text: "Oi, {nome}! Tudo bem? Obrigado por chamar. Como posso ajudar?" },
  { id: "inicial-orcamento", shortcut: "orcamento", title: "Pedido de orçamento", text: "Para montar o orçamento, me conta: qual o objetivo do projeto, o prazo que você imagina e se já tem algum material de referência?" },
  { id: "inicial-reuniao", shortcut: "reuniao", title: "Agendar reunião", text: "Que tal uma chamada rápida de 30 minutos para alinharmos tudo? Me diz o melhor dia e horário para você." },
  { id: "inicial-obrigado", shortcut: "obrigado", title: "Agradecimento", text: "Muito obrigado, {nome}! Qualquer coisa, estou por aqui." },
];

/** A caixa sem conversa nenhuma: o canal ainda não conectado. */
export const emptyInbox = (now: Date): InboxSample => ({ now: now.toISOString(), me: "", team: [], conversations: [], templates: [], quickReplies: starterQuickReplies, stages: contactStages });
