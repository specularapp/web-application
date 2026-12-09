import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/server";
import { loadPublicSurvey } from "./service";

/** A pesquisa pelo link do cliente, com o teto dos links públicos por endereço. Uma leitura por pedido de página. */
export const loadPublicSurveyPage = cache(async function loadPublicSurveyPage(token: string) {
  const ip = clientIp(await headers());
  const { allowed } = await checkRateLimit("publicLink", `nps:${ip}`, crypto.randomUUID());
  if (!allowed) return null;
  return loadPublicSurvey(createAdminClient(), token);
});
