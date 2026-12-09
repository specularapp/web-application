import { z } from "zod";
import { SURVEY_LIMITS } from "./survey-draft";

/*
 * O que entra no NPS, conferido de novo no servidor (2026-12-09). Os limites são os da tabela: o zod recusa antes,
 * com a mensagem certa, o que o banco recusaria com um erro genérico.
 */

const service = z.enum(["site", "app", "branding", "ecommerce", "support"]);
const group = z.enum(["promoter", "passive", "detractor"]);
const hour = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Hora inválida");

export const questionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/i, "Pergunta inválida"),
  kind: z.enum(["nps", "stars", "choice", "multiple", "yesNo", "text"]),
  title: z.string().trim().min(1, "Toda pergunta precisa de enunciado").max(200),
  help: z.string().trim().max(300),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1).max(80)).max(SURVEY_LIMITS.options),
  aspect: z.string().trim().max(40),
  showTo: z.array(group).max(3),
});

const thanks = z.object({ title: z.string().trim().min(1, "Agradecimento sem título").max(120), text: z.string().trim().max(400) });

export const saveSurveySchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().trim().min(3, "Dê um nome de pelo menos 3 letras").max(80),
  status: z.enum(["active", "paused", "draft", "archived"]),
  services: z.array(service).min(1, "Escolha pelo menos um tipo de projeto"),
  intro: z.string().trim().max(600),
  questions: z
    .array(questionSchema)
    .max(SURVEY_LIMITS.questions)
    .refine((questions) => questions.filter((question) => question.kind === "nps").length === 1, "A pesquisa precisa da nota de 0 a 10"),
  thanks: z.object({ promoter: thanks, passive: thanks, detractor: thanks }),
  testimonial: z.boolean(),
  publicLink: z.boolean(),
  accent: z.string().regex(/^(#[0-9a-fA-F]{6}|var\(--sys-[a-z]+\))$/, "Cor inválida"),
});

export const surveyStatusSchema = z.object({ id: z.uuid(), status: z.enum(["active", "paused", "draft", "archived"]) });

export const idSchema = z.object({ id: z.uuid() });

export const saveRuleSchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().trim().min(2, "Dê um nome à regra").max(80),
  active: z.boolean(),
  surveyId: z.uuid("Escolha a pesquisa"),
  services: z.array(service).min(1, "Escolha pelo menos um tipo de projeto"),
  event: z.enum(["projectDone", "deliveryApproved", "chargePaid", "supportCheck"]),
  delayHours: z.number().int().min(0).max(4320),
  channel: z.enum(["email", "whatsapp"]),
  message: z.string().trim().max(300),
  reminderHours: z.number().int().min(1).max(720).nullable(),
  quietFrom: hour,
  quietTo: hour,
  cooldownDays: z.number().int().min(0).max(365),
});

export const createSendSchema = z.object({
  surveyId: z.uuid("Escolha a pesquisa"),
  /** O projeto do cliente, que é o que a pesquisa avalia. */
  projectId: z.uuid("Escolha o cliente"),
  channel: z.enum(["email", "whatsapp", "link"]),
});

export const treatmentEventSchema = z.object({ id: z.uuid(), kind: z.enum(["contact", "note"]), text: z.string().trim().min(1, "Escreva o que aconteceu").max(2000) });

export const treatmentStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(["open", "contacted", "review", "adjustment", "resolved", "noReply"]),
  recovered: z.boolean().nullable(),
});

export const treatmentOwnerSchema = z.object({ id: z.uuid(), ownerId: z.uuid().nullable() });

export const openTreatmentSchema = z.object({ responseId: z.uuid() });

const answer = z.union([z.number().min(0).max(10), z.string().max(2000), z.array(z.string().max(80)).max(SURVEY_LIMITS.options), z.boolean()]);

export const submitResponseSchema = z.object({
  answers: z.record(z.string().max(40), answer),
  name: z.string().trim().max(160).optional(),
  email: z.union([z.email("E-mail inválido").max(254), z.literal("")]).optional(),
});

export type SaveSurveyInput = z.infer<typeof saveSurveySchema>;
export type SaveRuleInput = z.infer<typeof saveRuleSchema>;
export type CreateSendInput = z.infer<typeof createSendSchema>;
export type SubmitResponseInput = z.infer<typeof submitResponseSchema>;
