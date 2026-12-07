/** Mandar uma mensagem (ou nota interna) numa conversa, pelo aplicativo (2026-12-07). */
import { sendInboxMessageSchema } from "@/features/inbox/schemas";
import { inboxAuthor, sendInboxMessage } from "@/features/inbox/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeDomain(request, "inbox-send");
  if ("response" in auth) return auth.response;

  const { id } = await params;
  const body = await readPayload(request, { safeParse: (value: unknown) => sendInboxMessageSchema.safeParse({ ...(value && typeof value === "object" ? value : {}), conversationId: id }) });
  if ("response" in body) return body.response;

  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await sendInboxMessage(supabase, createAdminClient(), organizationId, await inboxAuthor(supabase, userId), body.data));
}
