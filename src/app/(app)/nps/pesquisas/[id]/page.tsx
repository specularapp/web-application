import { notFound } from "next/navigation";
import { getAiUsageData } from "@/features/ai/queries";
import { NpsScreen } from "@/features/nps/components/nps-screen";
import { SurveyEditor } from "@/features/nps/components/survey-editor";
import { getSurveyBrand, loadSurvey } from "@/features/nps/queries";
import { newSurvey } from "@/features/nps/survey-draft";
import { createMetadata } from "@/lib/metadata";
import { first } from "@/lib/utils/search-params";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function surveyFor(id: string) {
  return UUID.test(id) ? loadSurvey(`/nps/pesquisas/${id}`, id) : null;
}

export async function generateMetadata({ params }: PageProps<"/nps/pesquisas/[id]">) {
  const { id } = await params;
  const survey = id === "nova" ? null : await surveyFor(id);
  return createMetadata({
    title: survey ? `Editar ${survey.name}` : "Nova pesquisa de NPS",
    description: "Perguntas, agradecimentos e caminhos da pesquisa, com a prévia de como o cliente vê",
    path: `/nps/pesquisas/${id}`,
    noIndex: true,
  });
}

export default async function NpsSurveyEditorPage({ params, searchParams }: PageProps<"/nps/pesquisas/[id]">) {
  const [{ id }, query, ai] = await Promise.all([params, searchParams, getAiUsageData()]);
  const [organization, found] = await Promise.all([getSurveyBrand(`/nps/pesquisas/${id}`), id === "nova" ? null : surveyFor(id)]);
  const survey = id === "nova" ? newSurvey(first(query.nome)?.slice(0, 60) || "Nova pesquisa", new Date().toISOString()) : found;
  if (!survey) notFound();

  return (
    <NpsScreen title={id === "nova" ? "Nova pesquisa" : "Editor de pesquisa"} ai={ai}>
      <SurveyEditor key={survey.id} survey={survey} organization={organization} link={found?.link ?? null} />
    </NpsScreen>
  );
}
