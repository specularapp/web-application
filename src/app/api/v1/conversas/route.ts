/**
 * A caixa de entrada dos canais da Meta para o aplicativo (2026-12-07): as conversas de um canal (`?canal=whatsapp`,
 * `instagram` ou `messenger`) com as mensagens, e a conversa nova do WhatsApp, que abre por modelo aprovado.
 */
import { listInboxSchema, startInboxConversationSchema } from "@/features/inbox/schemas";
import { inboxAuthor, listInboxConversations, startInboxConversation } from "@/features/inbox/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "inbox-list");
  if ("response" in auth) return auth.response;

  const parsed = listInboxSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return Response.json({ error: "Informe o canal: whatsapp, instagram ou messenger" }, { status: 400 });

  return Response.json({ conversations: await listInboxConversations(auth.session.supabase, auth.session.organizationId, parsed.data.canal) });
}

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "inbox-start");
  if ("response" in auth) return auth.response;

  const body = await readPayload(request, startInboxConversationSchema);
  if ("response" in body) return body.response;

  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await startInboxConversation(supabase, createAdminClient(), organizationId, await inboxAuthor(supabase, userId), body.data));
}
