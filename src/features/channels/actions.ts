"use server";

import { firstIssue, guardAction, revalidateDomain } from "@/features/organizations/context";
import { connectChannelSchema, disconnectChannelSchema } from "./schemas";
import { connectChannel, disconnectChannel, type ChannelConnection } from "./service";

export type ActionError = { ok: false; error: string; field?: string };

/** Conecta (ou reconecta) um canal: confere o token na Meta antes de guardar. Só dono e administradores. */
export async function connectChannelAction(input: unknown): Promise<{ ok: true; connection: ChannelConnection } | ActionError> {
  const guard = await guardAction("channel-connect");
  if (!guard.ok) return { ok: false, error: guard.error };
  if (guard.context.role !== "owner" && guard.context.role !== "admin") return { ok: false, error: "Só o dono e os administradores conectam canais." };

  const parsed = connectChannelSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const result = await connectChannel(guard.context.supabase, guard.context.organizationId, guard.context.user.id, parsed.data);
  if (!result.ok) return result;
  await revalidateDomain(guard.context.organizationId, [], ["/configuracoes/integracoes/canais"]);
  return result;
}

export async function disconnectChannelAction(input: unknown): Promise<{ ok: true } | ActionError> {
  const guard = await guardAction("channel-disconnect");
  if (!guard.ok) return { ok: false, error: guard.error };
  if (guard.context.role !== "owner" && guard.context.role !== "admin") return { ok: false, error: "Só o dono e os administradores desconectam canais." };

  const parsed = disconnectChannelSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const result = await disconnectChannel(guard.context.supabase, guard.context.organizationId, parsed.data.channel);
  if (!result.ok) return result;
  await revalidateDomain(guard.context.organizationId, [], ["/configuracoes/integracoes/canais"]);
  return { ok: true };
}
