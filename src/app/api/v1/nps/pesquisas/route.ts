/** Criar ou salvar uma pesquisa de NPS: sem `id` cria, com `id` salva a que existe. */
import { saveSurveySchema } from "@/features/nps/schemas";
import { saveSurvey } from "@/features/nps/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "nps-survey-save");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, saveSurveySchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await saveSurvey(supabase, organizationId, userId, body.data));
}
