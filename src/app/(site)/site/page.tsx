import { SiteHome } from "@/components/layout/site-home";
import { createSiteMetadata, siteConfig } from "@/lib/metadata";

export const metadata = createSiteMetadata({ title: siteConfig.name, description: siteConfig.description, path: "/", absoluteTitle: true });

export default function SitePage() {
  return <SiteHome />;
}
