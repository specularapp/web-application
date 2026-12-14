import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PortfolioProject } from "@/features/portfolio/components/portfolio-project";
import { loadPublicProject, portfolioBasePath } from "@/features/portfolio/public";
import { createMetadata } from "@/lib/metadata";

type Params = { slug: string; projeto: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, projeto } = await params;
  const data = await loadPublicProject(slug, projeto);
  if (!data) return createMetadata({ title: "Projeto", description: "Este projeto não está disponível.", noIndex: true });

  return createMetadata({
    title: `${data.project.name}: ${data.owner.name || `@${data.owner.slug}`}`,
    description: data.project.description || `${data.project.name}, um projeto de ${data.owner.name || `@${data.owner.slug}`}.`,
    path: `/p/${slug}/${projeto}`,
    absoluteTitle: true,
    ownImage: true,
  });
}

// Um projeto do portfólio público (2026-12-06): só existe enquanto está no portfólio da pessoa; fora dele, 404.
export default async function PublicProjectPage({ params }: { params: Promise<Params> }) {
  const { slug, projeto } = await params;
  const data = await loadPublicProject(slug, projeto);
  if (!data) notFound();

  return <PortfolioProject {...data} basePath={await portfolioBasePath(slug)} />;
}
