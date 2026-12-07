/** Mandar um modelo aprovado numa conversa do WhatsApp, pelo aplicativo (2026-12-07). */
import { sendInboxTemplateSchema } from "@/features/inbox/schemas";
import { inboxAuthor, sendInboxTemplate } from "@/features/inbox/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeDomain(request, "inbox-template");
  if ("response" in auth) return auth.response;

  const { id } = await params;
  const body = await readPayload(request, { safeParse: (value: unknown) => sendInboxTemplateSchema.safeParse({ ...(value && typeof value === "object" ? value : {}), conversationId: id }) });
  if ("response" in body) return body.response;

  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await sendInboxTemplate(supabase, createAdminClient(), organizationId, await inboxAuthor(supabase, userId), body.data));
}
