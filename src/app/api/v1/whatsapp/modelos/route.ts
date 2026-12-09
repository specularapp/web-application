/** Os modelos do WhatsApp para o aplicativo (2026-12-09): a lista e salvar, com envio para a Meta revisar. */
import { saveTemplateSchema } from "@/features/whatsapp/schemas";
import { loadWhatsappModule, saveTemplate } from "@/features/whatsapp/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "whatsapp-read");
  if ("response" in auth) return auth.response;
  const data = await loadWhatsappModule(auth.session.supabase, createAdminClient(), auth.session.organizationId);
  return Response.json({ connected: data.connected, templates: data.templates });
}

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "whatsapp-template");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, saveTemplateSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await saveTemplate(supabase, createAdminClient(), organizationId, userId, body.data));
}
