/** As transmissões do WhatsApp para o aplicativo: a lista com o andamento e disparar um modelo para um segmento. */
import { inboxAuthor } from "@/features/inbox/service";
import { createBroadcastSchema } from "@/features/whatsapp/schemas";
import { createBroadcast, loadWhatsappModule } from "@/features/whatsapp/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "whatsapp-read");
  if ("response" in auth) return auth.response;
  const data = await loadWhatsappModule(auth.session.supabase, createAdminClient(), auth.session.organizationId);
  return Response.json({ broadcasts: data.broadcasts });
}

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "whatsapp-broadcast");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, createBroadcastSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await createBroadcast(supabase, createAdminClient(), organizationId, await inboxAuthor(supabase, userId), body.data));
}
