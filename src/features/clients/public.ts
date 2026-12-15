import "server-only";
import { headers } from "next/headers";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { isShareToken } from "@/lib/security/share-token";
import { createAdminClient } from "@/lib/supabase/server";
import { getClientProfileByToken } from "./profile-service";

/** A ficha pública pelo token do endereço: forma conferida, teto de leituras por endereço de origem e a função do banco. */
export async function loadPublicClientProfile(token: string) {
  if (!isShareToken(token)) return null;
  const ip = clientIp(await headers());
  const limit = await checkRateLimit("publicLink", `client-profile:${ip}`, crypto.randomUUID());
  if (!limit.allowed) return null;
  return getClientProfileByToken(createAdminClient(), token);
}
