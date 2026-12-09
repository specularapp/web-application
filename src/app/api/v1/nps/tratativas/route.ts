/** Abrir a tratativa de uma resposta à mão (a de detrator já nasce sozinha). */
import { openTreatmentSchema } from "@/features/nps/schemas";
import { openTreatment } from "@/features/nps/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "nps-treatment-open");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, openTreatmentSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await openTreatment(supabase, organizationId, userId, body.data.responseId));
}
