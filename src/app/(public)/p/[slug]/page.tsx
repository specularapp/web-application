import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PortfolioPublic } from "@/features/portfolio/components/portfolio-public";
import { loadPublicPortfolio, portfolioBasePath } from "@/features/portfolio/public";
import { createMetadata } from "@/lib/metadata";

type Params = { slug: string };

/** O que a rede social mostra ao desdobrar o link: o nome da pessoa e quantos projetos há no portfólio. */
export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const portfolio = await loadPublicPortfolio(slug);
  if (!portfolio) return createMetadata({ title: "Portfólio", description: "Este portfólio não está disponível.", noIndex: true });

  const count = portfolio.projects.length;
  const owner = portfolio.owner.name || `@${portfolio.owner.slug}`;
  return createMetadata({
    title: `${owner}: portfólio`,
    description: portfolio.owner.headline || (count > 0 ? `${count} ${count === 1 ? "projeto publicado" : "projetos publicados"} por ${owner}.` : `O portfólio de ${owner}.`),
    path: `/p/${slug}`,
    absoluteTitle: true,
    ownImage: true,
  });
}

// O portfólio público da pessoa (2026-09-17; pessoal desde 2026-12-07): pelo endereço dela, por domínio conferido
// ou pelo slug de equipe dos links antigos. Portfólio que não existe cai no 404, como todo link público inválido.
export default async function PublicPortfolioPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const portfolio = await loadPublicPortfolio(slug);
  if (!portfolio) notFound();

  return <PortfolioPublic {...portfolio} basePath={await portfolioBasePath(slug)} />;
}
