import "server-only";
import { after } from "next/server";
import { requireOrganization } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { loadEmail, processDueCampaigns } from "./email-service";

/**
 * O e-mail marketing da equipe, direto do banco: os números do relatório mudam a cada abertura. Depois da resposta,
 * os agendados que venceram saem (`after`), para o envio não depender só do relógio.
 */
export async function loadEmailData(next: string) {
  const { supabase, organizationId, user } = await requireOrganization(next);
  after(() => processDueCampaigns(createAdminClient(), organizationId).catch((error) => console.error("agendados de e-mail falharam:", error)));
  return loadEmail(supabase, organizationId, user.id);
}
