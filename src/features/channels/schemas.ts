import { z } from "zod";

/** O que chega da tela para conectar um canal: qual, o id externo (só dígitos) e o token de acesso. */
export const connectChannelSchema = z.object({
  channel: z.enum(["whatsapp", "instagram"]),
  externalId: z
    .string()
    .trim()
    .regex(/^[0-9]{5,30}$/, "Só os números do id, como aparecem no painel da Meta"),
  token: z.string().trim().min(20, "O token parece incompleto").max(2000, "Token longo demais"),
});

export type ConnectChannelInput = z.infer<typeof connectChannelSchema>;

export const disconnectChannelSchema = z.object({ channel: z.enum(["whatsapp", "instagram"]) });
