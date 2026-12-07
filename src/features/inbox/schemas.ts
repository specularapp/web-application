import { z } from "zod";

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
    pinned: z.boolean().optional(),
    starred: z.boolean().optional(),
    /** Zero marca como lida; um, como não lida. */
    unread: z.union([z.literal(0), z.literal(1)]).optional(),
  })
  .refine((value) => Object.keys(value).length > 1, "Nada para mudar");

export const inboxMessageIdSchema = z.object({ messageId: z.uuid() });

export type SendInboxMessageInput = z.infer<typeof sendInboxMessageSchema>;
export type SendInboxTemplateInput = z.infer<typeof sendInboxTemplateSchema>;
export type StartInboxConversationInput = z.infer<typeof startInboxConversationSchema>;
export type UpdateInboxConversationInput = z.infer<typeof updateInboxConversationSchema>;
