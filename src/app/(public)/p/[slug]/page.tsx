import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PortfolioPublic } from "@/features/portfolio/components/portfolio-public";
import { loadPublicPortfolio, portfolioBasePath } from "@/features/portfolio/public";
import { createMetadata } from "@/lib/metadata";

type Params = { slug: string };

/** O que a rede social mostra ao desdobrar o link: o nome da equipe e quantos projetos há na vitrine. */
export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const portfolio = await loadPublicPortfolio(slug);
  if (!portfolio) return createMetadata({ title: "Portfólio", description: "Este portfólio não está disponível.", noIndex: true });

  const count = portfolio.projects.length;
  /* O nome da conta de quem é dono da equipe, como na vitrine; sem ele, o da equipe. */
  const owner = portfolio.team.person?.name || portfolio.team.name;
  return createMetadata({
    title: `${owner}: portfólio`,
    description: portfolio.team.person?.headline || (count > 0 ? `${count} ${count === 1 ? "projeto publicado" : "projetos publicados"} por ${owner}.` : `O portfólio de ${owner}.`),
    path: `/p/${slug}`,
    absoluteTitle: true,
  });
}

// A vitrine pública da equipe (2026-09-17): por slug da casa ou por domínio conferido. Vitrine que não existe
// cai no 404, como todo link público inválido.
export default async function PublicPortfolioPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const portfolio = await loadPublicPortfolio(slug);
  if (!portfolio) notFound();

  return <PortfolioPublic {...portfolio} basePath={await portfolioBasePath(slug)} />;
}
