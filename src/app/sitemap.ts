import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/metadata";

// O site, as páginas legais e o acesso são indexáveis: o resto do aplicativo é privado e o robots.ts bloqueia.
export default function sitemap(): MetadataRoute.Sitemap {
  const site = { url: `https://${siteConfig.hosts.site}`, changeFrequency: "monthly" } as const;
  const legal = ["/privacidade", "/termos", "/exclusao-de-dados"].map((path) => ({ url: `https://${siteConfig.hosts.site}${path}`, changeFrequency: "yearly" as const }));
  const access = ["/login", "/cadastro"].map((path) => ({
    url: `${siteConfig.url}${path}`,
    changeFrequency: "monthly" as const,
  }));
  return [site, ...legal, ...access];
}
