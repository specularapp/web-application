import { headers } from "next/headers";
import { SitePage } from "@/features/site/components/site-page";
import { resolveSiteLocale } from "@/features/site/locales";
import { createSiteMetadata, siteConfig } from "@/lib/metadata";

export const metadata = createSiteMetadata({ title: siteConfig.name, description: siteConfig.description, path: "/", absoluteTitle: true });

/** Quem chega de dentro do próprio site (trocou o idioma, por exemplo) não assiste à abertura de novo. */
function cameFromSite(referer: string | null, host: string | null) {
  if (!referer || !host) return false;
  try {
    return new URL(referer).host === host;
  } catch {
    return false;
  }
}

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  const [{ lang }, store] = await Promise.all([searchParams, headers()]);
  return <SitePage locale={resolveSiteLocale(lang)} opening={!cameFromSite(store.get("referer"), store.get("host"))} />;
}
