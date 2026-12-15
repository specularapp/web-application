/**
 * Uma mensagem além do texto numa conversa, pelo aplicativo (2026-12-14): `POST { "message": { "type": ... } }` com
 * `options` (pergunta com opções), `pix`, `link`, `location`, `location_request` ou `contact`, no que o canal aceita.
 */
import { z } from "zod";
import { richMessageSchema } from "@/features/inbox/schemas";
import { inboxAuthor, sendInboxRich } from "@/features/inbox/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

const richBody = z.object({ message: richMessageSchema });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeDomain(request, "inbox-rich");
  if ("response" in auth) return auth.response;
  const conversationId = z.uuid().safeParse((await params).id);
  if (!conversationId.success) return Response.json({ error: "Conversa inválida" }, { status: 400 });
  const body = await readPayload(request, richBody);
  if ("response" in body) return body.response;

  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await sendInboxRich(supabase, createAdminClient(), organizationId, await inboxAuthor(supabase, userId), { conversationId: conversationId.data, message: body.data.message }));
}
