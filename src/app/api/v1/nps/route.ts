/** O NPS inteiro para o aplicativo: pesquisas, regras, envios, respostas e tratativas, como as telas leem. */
import { loadNps } from "@/features/nps/service";
import { authorizeDomain } from "@/lib/api/domain";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "nps-read");
  if ("response" in auth) return auth.response;
  return Response.json(await loadNps(auth.session.supabase, auth.session.organizationId));
}
