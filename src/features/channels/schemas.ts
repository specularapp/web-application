import { z } from "zod";

export const channelKindSchema = z.enum(["whatsapp", "instagram", "messenger"]);

const metaId = z
  .string()
  .trim()
  .regex(/^[0-9]{5,30}$/, "Só os números do id, como aparecem no painel da Meta");

/**
 * O que chega da tela para conectar um canal colando o token: qual, o id externo (o número no WhatsApp, a conta no
 * Instagram, a página no Messenger), a conta do WhatsApp Business (opcional, para os modelos aprovados) e o token.
 */
export const connectChannelSchema = z.object({
  channel: channelKindSchema,
  externalId: metaId,
  accountId: metaId.optional().or(z.literal("").transform(() => undefined)),
  token: z.string().trim().min(20, "O token parece incompleto").max(2000, "Token longo demais"),
});

export type ConnectChannelInput = z.infer<typeof connectChannelSchema>;

export const channelOnlySchema = z.object({ channel: channelKindSchema });

export const disconnectChannelSchema = channelOnlySchema;

/** A volta do login da Meta: o código e o `state` assinado, ou o erro que a Meta mandou. */
export const oauthReturnSchema = z.union([
  z.object({ code: z.string().min(10).max(2000), state: z.string().min(20).max(600) }),
  z.object({ error: z.string().max(200), error_description: z.string().max(500).optional(), state: z.string().max(600).optional() }),
]);

/** A volta do cadastro incorporado do WhatsApp: o código do popup (vale cinco minutos) e as dicas do evento. */
export const whatsappSignupSchema = z.object({
  code: z.string().trim().min(10).max(2000),
  wabaId: metaId.optional(),
  phoneNumberId: metaId.optional(),
  businessId: metaId.optional(),
});
