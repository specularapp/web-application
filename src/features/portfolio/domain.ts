import { siteConfig } from "@/lib/metadata";

/** O cabeçalho que o proxy põe quando a vitrine chega pelo domínio próprio da equipe, e só ele. */
export const PORTFOLIO_DOMAIN_HEADER = "x-portfolio-domain";

/* Os endereços da própria casa: o do aplicativo, o configurado, o da máquina de quem desenvolve e os da Vercel
   (produção e preview). Qualquer outro nome é o domínio próprio de uma equipe. */
const houseHosts = new Set<string>([siteConfig.hosts.app, new URL(siteConfig.url).hostname, "localhost", "127.0.0.1", "0.0.0.0"]);

/**
 * Se o nome é da casa, e não de uma equipe. O proxy usa para saber quando servir a vitrine, e o cadastro de domínio
 * usa para recusar o que a casa nunca serviria como portfólio (2026-12-06: `specular.com.br` entrava na lista).
 */
export function isHouseHost(host: string) {
  const name = host.toLowerCase();
  return houseHosts.has(name) || name.endsWith(".vercel.app") || name === "specular.com.br" || name.endsWith(".specular.com.br") || /^[0-9.]+$/.test(name);
}
