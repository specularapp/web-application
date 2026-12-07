/** O que é da equipe numa conversa, pelo aplicativo (2026-12-07): situação, responsável, fixar, favoritar e lida. */
import { updateInboxConversationSchema } from "@/features/inbox/schemas";
import { updateInboxConversation } from "@/features/inbox/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeDomain(request, "inbox-update");
  if ("response" in auth) return auth.response;

  const { id } = await params;
  const body = await readPayload(request, { safeParse: (value: unknown) => updateInboxConversationSchema.safeParse({ ...(value && typeof value === "object" ? value : {}), id }) });
  if ("response" in body) return body.response;

  return fromResult(await updateInboxConversation(auth.session.supabase, auth.session.organizationId, body.data));
}
