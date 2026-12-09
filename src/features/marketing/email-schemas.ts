import { z } from "zod";

/*
 * O que entra no e-mail marketing, conferido no servidor (2026-12-09). O documento do editor vai como objeto e é
 * conferido por forma e tamanho; quem o desenha é o próprio editor, e quem o lê é `renderEmail`.
 */

const doc = z
  .object({ settings: z.record(z.string(), z.unknown()), rows: z.array(z.record(z.string(), z.unknown())).max(80) })
  .refine((value) => JSON.stringify(value).length <= 900_000, "O e-mail ficou grande demais. Tire imagens coladas ou blocos repetidos.");

const audienceId = z.union([z.literal("todos"), z.uuid()]);

export const saveCampaignSchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().trim().min(1, "Dê um nome ao e-mail").max(120),
  subject: z.string().trim().max(200),
  preheader: z.string().trim().max(200),
  fromName: z.string().trim().max(80),
  fromEmail: z.union([z.email("E-mail de resposta inválido").max(254), z.literal("")]),
  audience: z.array(audienceId).max(20),
  templateId: z.string().max(60).nullable(),
  doc,
});

export const scheduleCampaignSchema = z.object({ id: z.uuid(), at: z.iso.datetime({ offset: true }) });

export const campaignIdsSchema = z.object({ ids: z.array(z.uuid()).min(1).max(100) });

export const campaignIdSchema = z.object({ id: z.uuid() });

export const saveEmailTemplateSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome ao modelo").max(80),
  description: z.string().trim().max(200),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  subject: z.string().trim().max(200),
  preheader: z.string().trim().max(200),
  doc,
});

export type SaveCampaignInput = z.infer<typeof saveCampaignSchema>;
export type SaveEmailTemplateInput = z.infer<typeof saveEmailTemplateSchema>;
