import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { getIssuer } from "@/features/organizations/service";

/** A identidade da equipe que assina a pesquisa: o nome, a logo, o banner e o site, para o topo da página dela. */
export async function getSurveyBrand(next: string) {
  const { supabase, organizationId } = await requireOrganization(next);
  const issuer = await getIssuer(supabase, organizationId);
  return { name: issuer.name, logoUrl: issuer.logoUrl, bannerUrl: issuer.bannerUrl, website: issuer.website ?? null };
}
