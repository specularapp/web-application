/** Reenviar uma mensagem que não saiu, pelo aplicativo (2026-12-07). */
import { inboxMessageIdSchema } from "@/features/inbox/schemas";
import { retryInboxMessage } from "@/features/inbox/service";
import { authorizeDomain, fromResult } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeDomain(request, "inbox-retry");
  if ("response" in auth) return auth.response;

  const parsed = inboxMessageIdSchema.safeParse({ messageId: (await params).id });
  if (!parsed.success) return Response.json({ error: "Mensagem inválida" }, { status: 400 });

  return fromResult(await retryInboxMessage(auth.session.supabase, createAdminClient(), auth.session.organizationId, parsed.data.messageId));
}
