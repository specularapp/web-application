/** Criar ou salvar uma regra de disparo do NPS: sem `id` cria, com `id` salva a que existe. */
import { saveRuleSchema } from "@/features/nps/schemas";
import { saveRule } from "@/features/nps/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "nps-rule-save");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, saveRuleSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await saveRule(supabase, organizationId, userId, body.data));
}
