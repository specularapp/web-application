/**
 * A meta de cada colaborador para o aplicativo: ler todas, com o que cada um já fez no mês, e salvar. Mesma regra
 * da web, pelo mesmo `service.ts`. Só a sessão de uma pessoa entra; quem escreve é dono ou administrador, pela RLS.
 */
import { saveMemberGoalsSchema } from "@/features/goals/schemas";
import { getMemberGoals, saveMemberGoals } from "@/features/goals/service";
import { authorizeDomain, fromMutation, readPayload } from "@/lib/api/domain";
import { cacheTags } from "@/lib/cache/tags";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "goals-members-read");
  if ("response" in auth) return auth.response;

  const { supabase, organizationId } = auth.session;
  return Response.json(await getMemberGoals(supabase, organizationId));
}

export async function PUT(request: Request) {
  const auth = await authorizeDomain(request, "goals-members-save");
  if ("response" in auth) return auth.response;

  const payload = await readPayload(request, saveMemberGoalsSchema);
  if ("response" in payload) return payload.response;

  const { supabase, organizationId, userId } = auth.session;
  return fromMutation(await saveMemberGoals(supabase, organizationId, userId, payload.data), organizationId, [cacheTags.goals]);
}
