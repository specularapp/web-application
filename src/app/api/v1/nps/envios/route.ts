/** Mandar a pesquisa à mão para o cliente de um projeto, por e-mail, WhatsApp ou só o link. */
import { createSendSchema } from "@/features/nps/schemas";
import { createSend } from "@/features/nps/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "nps-send");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, createSendSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await createSend(supabase, createAdminClient(), organizationId, userId, body.data));
}
