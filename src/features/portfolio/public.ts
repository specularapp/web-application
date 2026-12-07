import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/server";
import { PORTFOLIO_DOMAIN_HEADER } from "./domain";
import { getPublicPortfolio, type Portfolio, type PortfolioOwner, type PortfolioProject } from "./service";

/** O endereço de uma pessoa (ou o slug de equipe dos links antigos), ou um nome de domínio: nada além disso chega à função do banco. */
const SLUG_OR_HOST = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/;

const PROJECT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A leitura pública do portfólio, a que `/p/<slug>` usa. Sem sessão, a consulta passa pela chave secreta e o
 * teto de requisições é por endereço de origem, para o endereço não virar porta de varredura de slugs. Uma leitura
 * por requisição: os metadados e a página dividem a mesma.
 */
export const loadPublicPortfolio = cache(async (slug: string): Promise<Portfolio | null> => {
  const value = slug.trim().toLowerCase();
  if (!SLUG_OR_HOST.test(value) || value.length > 253) return null;

  const ip = clientIp(await headers());
  const { allowed } = await checkRateLimit("publicLink", `portfolio:${ip}`, crypto.randomUUID());
  if (!allowed) return null;

  return getPublicPortfolio(createAdminClient(), value);
});

export type PublicProject = { owner: PortfolioOwner; project: PortfolioProject; related: PortfolioProject[] };

/** Um projeto do portfólio, com até quatro outros da mesma pessoa. Nulo quando ele não está no portfólio. */
export async function loadPublicProject(slug: string, id: string): Promise<PublicProject | null> {
  if (!PROJECT_ID.test(id)) return null;
  const portfolio = await loadPublicPortfolio(slug);
  const project = portfolio?.projects.find((item) => item.id === id);
  if (!portfolio || !project) return null;
  return { owner: portfolio.owner, project, related: portfolio.projects.filter((item) => item.id !== id).slice(0, 4) };
}

/** Onde a vitrine mora no endereço visitado: na raiz do domínio próprio, ou em `/p/<slug>` na casa. */
export async function portfolioBasePath(slug: string) {
  return (await headers()).has(PORTFOLIO_DOMAIN_HEADER) ? "" : `/p/${slug}`;
}
