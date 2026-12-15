import { z } from "zod";
import { pixKeyTypes, richLimits } from "@/features/channels/rich";
import { QUICK_REACTIONS } from "./types";

/*
 * O zod da caixa de entrada: o que chega da tela e do aplicativo é fechado aqui, no servidor. O modelo aprovado do
 * WhatsApp viaja como `nome:idioma`, que é como a Meta o identifica.
 */

export const inboxChannelSchema = z.enum(["whatsapp", "instagram", "messenger"]);

export const templateIdSchema = z.string().regex(/^[a-z0-9_]{1,512}:[A-Za-z_]{2,15}$/, "Modelo inválido");

const templateValues = z.array(z.string().trim().min(1, "Preencha todas as variáveis do modelo").max(1024)).max(20);

export const listInboxSchema = z.object({ canal: inboxChannelSchema });

export const sendInboxMessageSchema = z.object({
  conversationId: z.uuid(),
  text: z.string().trim().min(1, "Escreva a mensagem").max(4096, "Use até 4096 caracteres"),
  mode: z.enum(["text", "note"]).default("text"),
  replyToId: z.uuid().optional(),
});

const body = z.string().trim().min(1, "Escreva a mensagem").max(richLimits.body, `Use até ${richLimits.body} caracteres`);

/**
 * As mensagens além do texto (2026-12-14): o Pix e o botão com link. Os limites são os das docs da Meta.
 */
const richProvider = z.enum(["stripe", "mercadopago", "asaas", "pagarme"]);

export const richMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("pix"),
    amount: z.number().int().min(1, "Informe o valor").max(100_000_000_00, "Valor alto demais"),
    description: z.string().trim().max(richLimits.pixDescription, "Descrição longa demais").default(""),
    /* A chave, quem recebe e a cidade só valem para o Pix pela chave: o gerado pela conta conectada vem com o código. */
    key: z.string().trim().max(77, "Chave longa demais").default(""),
    keyType: z.enum(pixKeyTypes),
    merchantName: z.string().trim().max(richLimits.merchantName, `Até ${richLimits.merchantName} caracteres`).default(""),
    merchantCity: z.string().trim().max(richLimits.merchantCity, `Até ${richLimits.merchantCity} caracteres`).default(""),
    code: z.string().trim().max(512, "Código longo demais").optional(),
    /** Gerar o Pix na conta conectada (2026-12-15): hoje, o Mercado Pago, que pede o e-mail de quem paga. */
    provider: richProvider.optional(),
    payerEmail: z.email("Confira o e-mail de quem paga").max(160).optional(),
  }),
  z.object({
    type: z.literal("link"),
    text: body,
    label: z.string().trim().min(1, "Escreva o texto do botão").max(richLimits.linkLabel, `Até ${richLimits.linkLabel} caracteres`),
    /* Vazio quando o link é gerado pela conta conectada: o servidor põe o endereço do provedor. */
    url: z.union([z.literal(""), z.url({ protocol: /^https?$/, message: "Use um endereço que começa com https://" }).max(2000)]),
    payment: z.object({ provider: richProvider, amount: z.number().int().min(100, "O valor mínimo é R$ 1,00").max(100_000_000, "Confira o valor") }).optional(),
  }),
]).superRefine((message, context) => {
  if (message.type === "pix" && !message.provider) {
    if (message.key.length < 3) context.addIssue({ code: "custom", path: ["key"], message: "Informe a chave Pix" });
    if (message.merchantName.length < 2) context.addIssue({ code: "custom", path: ["merchantName"], message: "Informe quem recebe" });
    if (message.merchantCity.length < 2) context.addIssue({ code: "custom", path: ["merchantCity"], message: "Informe a cidade" });
  }
  if (message.type === "pix" && message.provider && !message.payerEmail) context.addIssue({ code: "custom", path: ["payerEmail"], message: "Informe o e-mail de quem paga" });
  if (message.type === "link" && !message.payment && !message.url) context.addIssue({ code: "custom", path: ["url"], message: "Use um endereço que começa com https://" });
});

export const sendInboxRichSchema = z.object({ conversationId: z.uuid(), message: richMessageSchema });

export type SendInboxRichInput = z.infer<typeof sendInboxRichSchema>;

export const sendInboxTemplateSchema = z.object({
  conversationId: z.uuid(),
  templateId: templateIdSchema,
  values: templateValues,
});

export const startInboxConversationSchema = z.object({
  phone: z
    .string()
    .transform((value) => value.replace(/\D/g, ""))
    .pipe(z.string().regex(/^[0-9]{10,15}$/, "Informe o número com DDD")),
  name: z.string().trim().max(120).default(""),
  templateId: templateIdSchema,
  values: templateValues,
});

export const updateInboxConversationSchema = z
  .object({
    id: z.uuid(),
    status: z.enum(["aberta", "aguardando", "resolvida"]).optional(),
    assigneeId: z.uuid().nullable().optional(),
    /** Os desenvolvedores responsáveis da conversa; a lista inteira, que substitui a anterior. */
    developerIds: z.array(z.uuid()).max(20, "No máximo 20 desenvolvedores").optional(),
    /** Os valores da ficha, em centavos; nulo apaga o digitado e a ficha volta a somar os orçamentos. */
    soldValue: z.number().int().min(0).max(100_000_000_000).nullable().optional(),
    negotiationValue: z.number().int().min(0).max(100_000_000_000).nullable().optional(),
    pinned: z.boolean().optional(),
    starred: z.boolean().optional(),
    /** Zero marca como lida; um, como não lida. */
    unread: z.union([z.literal(0), z.literal(1)]).optional(),
    /** A ficha do contato: a etapa do funil e as etiquetas. */
    stage: z.enum(["novo", "conversa", "proposta", "negociacao", "fechado"]).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    /** Verdadeiro: uma pessoa assume e as automações param; falso: devolve para as automações. */
    handoff: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 1, "Nada para mudar");

export const inboxMessageIdSchema = z.object({ messageId: z.uuid() });

/** Reagir a uma mensagem do contato: um dos emojis da barra, ou vazio para tirar a reação da equipe. */
export const reactInboxMessageSchema = z.object({
  messageId: z.uuid(),
  emoji: z.union([z.enum(QUICK_REACTIONS, { message: "Reação inválida" }), z.literal("")]),
});

/** O texto novo de uma nota interna, que é só da equipe e pode ser corrigido. */
export const editInboxNoteSchema = z.object({
  messageId: z.uuid(),
  text: z.string().trim().min(1, "Escreva a nota").max(4096, "Nota longa demais"),
});

export type ReactInboxMessageInput = z.infer<typeof reactInboxMessageSchema>;
export type EditInboxNoteInput = z.infer<typeof editInboxNoteSchema>;

export type SendInboxMessageInput = z.infer<typeof sendInboxMessageSchema>;
export type SendInboxTemplateInput = z.infer<typeof sendInboxTemplateSchema>;
export type StartInboxConversationInput = z.infer<typeof startInboxConversationSchema>;
export type UpdateInboxConversationInput = z.infer<typeof updateInboxConversationSchema>;

export const quickReplySchema = z.object({
  id: z.uuid().nullable(),
  shortcut: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{1,30}$/, "Atalho com letras sem acento, números e hífen"),
  title: z.string().trim().min(1, "Dê um título").max(60),
  text: z.string().trim().min(1, "Escreva a resposta").max(1000),
});

export const quickReplyIdSchema = z.object({ id: z.uuid() });

export type QuickReplyInput = z.infer<typeof quickReplySchema>;
