import { z } from "zod";

/*
 * O zod das credenciais: o que chega da tela é entrada de usuário e é fechado aqui, no servidor. Na edição o segredo
 * pode vir vazio, e aí o guardado continua valendo (como o valor mascarado do n8n, que só troca quando se digita).
 */

const name = z.string().trim().min(1, "Dê um nome à credencial.").max(60, "Use até 60 caracteres.");
const secret = (max: number) => z.string().max(max, `Use até ${max} caracteres.`);

export const saveCredentialSchema = z.discriminatedUnion("kind", [
  z.object({
    id: z.uuid().optional(),
    name,
    kind: z.literal("bearer"),
    token: secret(4000),
  }),
  z.object({
    id: z.uuid().optional(),
    name,
    kind: z.literal("basic"),
    user: secret(200),
    password: secret(500),
  }),
  z.object({
    id: z.uuid().optional(),
    name,
    kind: z.literal("header"),
    headerName: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9-]{1,64}$/, "Use letras, números e hífen, como X-API-Key."),
    value: secret(4000),
  }),
  z.object({
    id: z.uuid().optional(),
    name,
    kind: z.literal("query"),
    paramName: z
      .string()
      .trim()
      .regex(/^[\w.-]{1,64}$/, "Use letras, números, ponto, hífen ou sublinhado."),
    value: secret(4000),
  }),
]);

export type SaveCredentialInput = z.infer<typeof saveCredentialSchema>;

export const credentialIdSchema = z.object({ id: z.uuid() });
