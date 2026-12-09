import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicSurveyView } from "@/features/nps/components/public-survey";
import { loadPublicSurveyPage } from "@/features/nps/public";
import { createMetadata } from "@/lib/metadata";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const data = await loadPublicSurveyPage(token);
  if (!data) return createMetadata({ title: "Pesquisa", description: "Esta pesquisa não está mais disponível.", noIndex: true });
  return createMetadata({ title: data.survey.name, description: `Pesquisa de satisfação de ${data.organization.name}.`, path: `/pesquisa/${token}`, noIndex: true, absoluteTitle: true });
}

export default async function PublicSurveyPage({ params }: Props) {
  const { token } = await params;
  const data = await loadPublicSurveyPage(token);
  if (!data) notFound();
  return <PublicSurveyView token={token} data={data} />;
}
