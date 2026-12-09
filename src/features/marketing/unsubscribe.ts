import "server-only";
import { headers } from "next/headers";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/server";
import { unsubscribe, unsubscribeTarget } from "./email-service";

/** Quem o link de descadastro tira da lista, com o teto dos links públicos por endereço. */
export async function loadUnsubscribe(token: string) {
  const { allowed } = await checkRateLimit("publicLink", `unsubscribe:${clientIp(await headers())}`, crypto.randomUUID());
  if (!allowed) return null;
  return unsubscribeTarget(createAdminClient(), token);
}

export async function confirmUnsubscribe(token: string) {
  const { allowed } = await checkRateLimit("publicForm", `unsubscribe:${token.slice(0, 12)}:${clientIp(await headers())}`, crypto.randomUUID());
  if (!allowed) return { ok: false as const, error: "Muitas tentativas. Aguarde alguns minutos." };
  return unsubscribe(createAdminClient(), token);
}
