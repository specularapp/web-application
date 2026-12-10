import type { Metadata } from "next";
import { SiteHome } from "@/components/layout/site-home";
import { createMetadata, siteConfig } from "@/lib/metadata";

const siteUrl = `https://${siteConfig.hosts.site}`;
const base = createMetadata({ title: siteConfig.name, description: siteConfig.description, absoluteTitle: true });

export const metadata: Metadata = {
  ...base,
  alternates: { canonical: siteUrl },
  openGraph: { ...base.openGraph, url: siteUrl },
};

export default function SitePage() {
  return <SiteHome />;
}
