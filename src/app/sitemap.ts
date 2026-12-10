import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/metadata";

// O site e o acesso são indexáveis: o resto do aplicativo é privado e o robots.ts bloqueia.
export default function sitemap(): MetadataRoute.Sitemap {
  const site = { url: `https://${siteConfig.hosts.site}`, changeFrequency: "monthly" } as const;
  const access = ["/login", "/cadastro"].map((path) => ({
    url: `${siteConfig.url}${path}`,
    changeFrequency: "monthly" as const,
  }));
  return [site, ...access];
}
