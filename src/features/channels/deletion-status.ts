import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/server";
import { getDeletionStatus } from "./compliance";

/** O pedido de exclusão pelo código, para a página pública de acompanhamento, com o teto dos links públicos. */
export const loadDeletionStatus = cache(async function loadDeletionStatus(code: string) {
  const ip = clientIp(await headers());
  const { allowed } = await checkRateLimit("publicLink", `meta-deletion:${ip}`, crypto.randomUUID());
  if (!allowed) return null;
  return getDeletionStatus(createAdminClient(), code);
});
