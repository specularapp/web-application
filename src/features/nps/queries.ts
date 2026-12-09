import "server-only";
import { after } from "next/server";
import { cache } from "react";
import { requireOrganization } from "@/features/organizations/context";
import { getIssuer } from "@/features/organizations/service";
import { createAdminClient } from "@/lib/supabase/server";
import { getSurvey, loadNps, processDueNpsSends } from "./service";

/** A identidade da equipe que assina a pesquisa: o nome, a logo, o banner e o site, para o topo da página dela. */
export async function getSurveyBrand(next: string) {
  const { supabase, organizationId } = await requireOrganization(next);
  const issuer = await getIssuer(supabase, organizationId);
  return { name: issuer.name, logoUrl: issuer.logoUrl, bannerUrl: issuer.bannerUrl, website: issuer.website ?? null };
}

/**
 * Tudo que as telas do NPS leem, direto do banco: as respostas e a fila mudam a cada minuto. Depois da resposta, o
 * que venceu na fila da equipe sai (`after`), para a entrega não depender só do relógio.
 */
export async function loadNpsData(next: string) {
  const { supabase, organizationId } = await requireOrganization(next);
  after(() => processDueNpsSends(createAdminClient(), organizationId).catch((error) => console.error("fila do NPS falhou:", error)));
  return loadNps(supabase, organizationId);
}

/** Uma pesquisa, lida uma vez por pedido: os metadados e a página pedem a mesma. */
export const loadSurvey = cache(async function loadSurvey(next: string, id: string) {
  const { supabase, organizationId } = await requireOrganization(next);
  return getSurvey(supabase, organizationId, id);
});
