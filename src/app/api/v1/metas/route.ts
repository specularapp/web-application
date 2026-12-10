/**
 * As metas do mês para o aplicativo. Mesma regra da web, pelo mesmo `service.ts`; aqui só muda a casca, que
 * autentica por Bearer. Só a sessão de uma pessoa entra: chave de API não lê nem ajusta meta.
 */
import { saveGoalsSchema } from "@/features/goals/schemas";
import { canEditGoals, getGoalsSummary, saveGoals } from "@/features/goals/service";
import { cacheTags } from "@/lib/cache/tags";
import { authorizeDomain, fromMutation, readPayload } from "@/lib/api/domain";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "goals-read");
  if ("response" in auth) return auth.response;

  const { supabase, organizationId, userId } = auth.session;
  const canEdit = await canEditGoals(supabase, organizationId, userId);
  return Response.json(await getGoalsSummary(supabase, organizationId, canEdit));
}

export async function PUT(request: Request) {
  const auth = await authorizeDomain(request, "goals-save");
  if ("response" in auth) return auth.response;

  const payload = await readPayload(request, saveGoalsSchema);
  if ("response" in payload) return payload.response;

  const { supabase, organizationId, userId } = auth.session;
  return fromMutation(await saveGoals(supabase, organizationId, userId, payload.data), organizationId, [cacheTags.goals]);
}
