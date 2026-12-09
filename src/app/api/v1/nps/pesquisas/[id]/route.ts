/** Uma pesquisa de NPS: ler, mudar a situação (`status`), duplicar (`duplicar: true`) e excluir. */
import { z } from "zod";
import { surveyStatusSchema } from "@/features/nps/schemas";
import { deleteSurvey, duplicateSurvey, getSurvey, setSurveyStatus } from "@/features/nps/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";

type Context = { params: Promise<{ id: string }> };
const idOf = async (params: Context["params"]) => z.uuid().safeParse((await params).id);
const notFound = () => Response.json({ error: "Pesquisa não encontrada" }, { status: 404 });

export async function GET(request: Request, { params }: Context) {
  const auth = await authorizeDomain(request, "nps-read");
  if ("response" in auth) return auth.response;
  const id = await idOf(params);
  if (!id.success) return notFound();
  const survey = await getSurvey(auth.session.supabase, auth.session.organizationId, id.data);
  return survey ? Response.json(survey) : notFound();
}

const patchSchema = z.union([surveyStatusSchema.omit({ id: true }), z.object({ duplicar: z.literal(true) })]);

export async function PATCH(request: Request, { params }: Context) {
  const auth = await authorizeDomain(request, "nps-survey-status");
  if ("response" in auth) return auth.response;
  const id = await idOf(params);
  if (!id.success) return notFound();
  const body = await readPayload(request, patchSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId, userId } = auth.session;
  if ("duplicar" in body.data) return fromResult(await duplicateSurvey(supabase, organizationId, userId, id.data));
  return fromResult(await setSurveyStatus(supabase, organizationId, userId, id.data, body.data.status));
}

export async function DELETE(request: Request, { params }: Context) {
  const auth = await authorizeDomain(request, "nps-survey-delete");
  if ("response" in auth) return auth.response;
  const id = await idOf(params);
  if (!id.success) return notFound();
  return fromResult(await deleteSurvey(auth.session.supabase, auth.session.organizationId, id.data));
}
