/**
 * Reagir a uma mensagem do contato pelo aplicativo (2026-12-14): `POST { "emoji": "👍" }`, um dos emojis da barra, ou
 * `{ "emoji": "" }` para tirar a reação da equipe. A reação sai pela Meta antes de ser gravada.
 */
import { z } from "zod";
import { reactInboxMessageSchema } from "@/features/inbox/schemas";
import { inboxAuthor, reactToInboxMessage } from "@/features/inbox/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

const reactionBody = z.object({ emoji: reactInboxMessageSchema.shape.emoji });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeDomain(request, "inbox-react");
  if ("response" in auth) return auth.response;
  const messageId = (await params).id;
  const body = await readPayload(request, reactionBody);
  if ("response" in body) return body.response;
  const parsed = reactInboxMessageSchema.safeParse({ messageId, emoji: body.data.emoji });
  if (!parsed.success) return Response.json({ error: "Mensagem inválida" }, { status: 400 });

  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await reactToInboxMessage(supabase, createAdminClient(), organizationId, await inboxAuthor(supabase, userId), parsed.data));
}
