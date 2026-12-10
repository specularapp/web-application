"use server";

import { firstIssue, guardAction, revalidateDomain } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { channelOnlySchema, connectChannelSchema, disconnectChannelSchema, whatsappSignupSchema } from "./schemas";
import { completeWhatsAppSignup, connectChannel, disconnectChannel, startChannelOAuth, type ChannelConnection } from "./service";

export type ActionError = { ok: false; error: string; field?: string };

const CHANNELS_PATH = "/configuracoes/integracoes/canais";

/** Conecta (ou reconecta) um canal com o token colado: confere na Meta antes de guardar. Só dono e administradores. */
export async function connectChannelAction(input: unknown): Promise<{ ok: true; connection: ChannelConnection } | ActionError> {
  const guard = await guardAction("channel-connect");
  if (!guard.ok) return { ok: false, error: guard.error };
  if (guard.context.role !== "owner" && guard.context.role !== "admin") return { ok: false, error: "Só o dono e os administradores conectam canais." };

  const parsed = connectChannelSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const result = await connectChannel(guard.context.supabase, guard.context.organizationId, guard.context.user.id, parsed.data);
  if (!result.ok) return result;
  await revalidateDomain(guard.context.organizationId, [], [CHANNELS_PATH]);
  return result;
}

/** O endereço do login da Meta para o canal: a tela leva a pessoa até lá, e a volta guarda a conexão. */
export async function startChannelOAuthAction(input: unknown): Promise<{ ok: true; url: string } | ActionError> {
  const guard = await guardAction("channel-oauth");
  if (!guard.ok) return { ok: false, error: guard.error };
  if (guard.context.role !== "owner" && guard.context.role !== "admin") return { ok: false, error: "Só o dono e os administradores conectam canais." };

  const parsed = channelOnlySchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  return startChannelOAuth(guard.context.organizationId, guard.context.user.id, parsed.data.channel);
}

export async function disconnectChannelAction(input: unknown): Promise<{ ok: true } | ActionError> {
  const guard = await guardAction("channel-disconnect");
  if (!guard.ok) return { ok: false, error: guard.error };
  if (guard.context.role !== "owner" && guard.context.role !== "admin") return { ok: false, error: "Só o dono e os administradores desconectam canais." };

  const parsed = disconnectChannelSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const result = await disconnectChannel(guard.context.supabase, createAdminClient(), guard.context.organizationId, parsed.data.channel);
  if (!result.ok) return result;
  await revalidateDomain(guard.context.organizationId, [], [CHANNELS_PATH]);
  return { ok: true };
}

/**
 * A volta do cadastro incorporado do WhatsApp (2026-12-09): o código do popup da Meta e o que o evento informou. A troca
 * e a sequência da coexistência rodam no servidor; o token nunca passa pela tela.
 */
export async function connectWhatsAppSignupAction(input: unknown): Promise<{ ok: true; connection: ChannelConnection } | ActionError> {
  const guard = await guardAction("channel-oauth");
  if (!guard.ok) return { ok: false, error: guard.error };
  if (guard.context.role !== "owner" && guard.context.role !== "admin") return { ok: false, error: "Só o dono e os administradores conectam canais." };

  const parsed = whatsappSignupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const { code, ...hint } = parsed.data;
  const result = await completeWhatsAppSignup(createAdminClient(), guard.context.organizationId, guard.context.user.id, code, hint);
  if (!result.ok) return result;
  await revalidateDomain(guard.context.organizationId, [], [CHANNELS_PATH]);
  return result;
}
