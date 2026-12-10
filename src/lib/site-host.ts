import { siteConfig } from "@/lib/metadata";

/** Onde mora a página do site. O proxy serve ela na raiz do site, e a pessoa nunca vê este caminho. */
export const SITE_PATH = "/site";

/** O site na máquina de quem desenvolve, já que o `localhost` é o aplicativo. */
export const LOCAL_SITE_HOST = "www.localhost";

/* O site é o domínio sem subdomínio e o www, os dois públicos. */
const siteHosts = new Set<string>([siteConfig.hosts.site, siteConfig.hosts.site.replace(/^www\./, ""), LOCAL_SITE_HOST]);

export function isSiteHost(host: string) {
  return siteHosts.has(host.toLowerCase());
}

/* As páginas legais: públicas no site e no aplicativo, porque a Meta exige que as do app fiquem no domínio dele. */
const legalPaths = new Set(["/privacidade", "/termos", "/exclusao-de-dados"]);

export function isLegalPath(pathname: string) {
  return legalPaths.has(pathname) || pathname.startsWith("/exclusao-de-dados/");
}
