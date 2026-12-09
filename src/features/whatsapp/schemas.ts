import { z } from "zod";

/**
 * O zod do módulo do WhatsApp (2026-12-09): o que chega das janelas de modelo, segmento e transmissão é entrada de
 * usuário e é fechado aqui, no servidor. As regras de forma do modelo são as da Meta, para a recusa sair aqui, em
 * português, e não da Meta depois.
 */

const idSchema = z.uuid();

const buttonSchema = z
  .object({
    type: z.enum(["QUICK_REPLY", "URL"]),
    text: z.string().trim().min(1, "Dê um texto ao botão").max(25, "O botão tem no máximo 25 caracteres"),
    url: z.string().trim().max(2000).optional(),
  })
  .refine((button) => button.type !== "URL" || /^https:\/\/\S+$/.test(button.url ?? ""), { path: ["url"], message: "O link do botão precisa começar com https://" });

export const saveTemplateSchema = z
  .object({
    id: idSchema.nullable(),
    name: z
      .string()
      .trim()
      .min(1, "Dê um nome ao modelo")
      .max(512)
      .regex(/^[a-z0-9_]+$/, "Use só letras minúsculas, números e sublinhado, como boas_vindas"),
    language: z.enum(["pt_BR", "en_US", "es_ES"]),
    category: z.enum(["MARKETING", "UTILITY", "AUTHENTICATION"]),
    headerText: z.string().trim().max(60, "O cabeçalho tem no máximo 60 caracteres"),
    body: z.string().trim().min(1, "Escreva a mensagem").max(1024, "A mensagem tem no máximo 1024 caracteres"),
    footer: z.string().trim().max(60, "O rodapé tem no máximo 60 caracteres"),
    buttons: z.array(buttonSchema).max(10, "No máximo 10 botões"),
    examples: z.array(z.string().trim().max(200)).max(20),
    submit: z.boolean(),
  })
  .superRefine((value, context) => {
    const numbers = [...new Set((value.body.match(/\{\{(\d+)\}\}/g) ?? []).map((match) => Number(match.replace(/\D/g, ""))))].sort((a, b) => a - b);
    if (numbers.some((number, index) => number !== index + 1)) {
      context.addIssue({ code: "custom", path: ["body"], message: "As variáveis precisam ser {{1}}, {{2}}, {{3}}, em sequência" });
    }
    if (/^\s*\{\{\d+\}\}|\{\{\d+\}\}\s*$/.test(value.body)) {
      context.addIssue({ code: "custom", path: ["body"], message: "A Meta não aceita a mensagem começando ou terminando com variável" });
    }
    if (value.submit && value.examples.filter(Boolean).length < numbers.length) {
      context.addIssue({ code: "custom", path: ["examples"], message: "Dê um exemplo para cada variável: a Meta usa na revisão" });
    }
  });

const rulesSchema = z.object({
  source: z.enum(["clients", "conversations", "both"]),
  kinds: z.array(z.enum(["customer", "supplier", "both"])).max(3),
  tags: z.array(z.string().trim().max(30)).max(20),
  city: z.string().trim().max(80),
  activeOnly: z.boolean(),
  favoritesOnly: z.boolean(),
  statuses: z.array(z.enum(["aberta", "aguardando", "resolvida"])).max(3),
  lastContactDays: z.number().int().min(1).max(3650).nullable(),
});

export const saveSegmentSchema = z.object({
  id: idSchema.nullable(),
  name: z.string().trim().min(2, "Dê um nome ao segmento").max(80, "O nome está longo demais"),
  description: z.string().trim().max(300, "A descrição está longa demais"),
  rules: rulesSchema,
});

export const previewSegmentSchema = z.object({ rules: rulesSchema });

export const createBroadcastSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome à transmissão").max(120, "O nome está longo demais"),
  templateId: idSchema,
  segmentId: idSchema,
  variables: z.array(z.object({ source: z.enum(["name", "firstName", "company", "fixed"]), value: z.string().trim().max(200) })).max(20),
});

export const idSchemaInput = z.object({ id: idSchema });

export type SaveTemplateInput = z.infer<typeof saveTemplateSchema>;
export type SaveSegmentInput = z.infer<typeof saveSegmentSchema>;
export type CreateBroadcastInput = z.infer<typeof createBroadcastSchema>;
