/** Os segmentos do WhatsApp para o aplicativo: a lista com a contagem de agora e salvar. */
import { saveSegmentSchema } from "@/features/whatsapp/schemas";
import { loadWhatsappModule, saveSegment } from "@/features/whatsapp/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "whatsapp-read");
  if ("response" in auth) return auth.response;
  const data = await loadWhatsappModule(auth.session.supabase, createAdminClient(), auth.session.organizationId);
  return Response.json({ segments: data.segments });
}

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "whatsapp-segment");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, saveSegmentSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await saveSegment(supabase, organizationId, userId, body.data));
}
