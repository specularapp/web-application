/**
 * Uma mensagem da caixa pelo aplicativo (2026-12-14): `PATCH` corrige o texto de uma nota interna (`{ "text": "..." }`)
 * e `DELETE` apaga a mensagem no Specular (no aparelho do contato ela continua). A reação fica em `/reacao`.
 */
import { z } from "zod";
import { editInboxNoteSchema, inboxMessageIdSchema } from "@/features/inbox/schemas";
import { editInboxNote, inboxAuthor, removeInboxMessage } from "@/features/inbox/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

const noteBody = z.object({ text: editInboxNoteSchema.shape.text });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeDomain(request, "inbox-note");
  if ("response" in auth) return auth.response;
  const id = inboxMessageIdSchema.safeParse({ messageId: (await params).id });
  if (!id.success) return Response.json({ error: "Mensagem inválida" }, { status: 400 });
  const body = await readPayload(request, noteBody);
  if ("response" in body) return body.response;

  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await editInboxNote(supabase, createAdminClient(), organizationId, await inboxAuthor(supabase, userId), { messageId: id.data.messageId, text: body.data.text }));
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeDomain(request, "inbox-remove");
  if ("response" in auth) return auth.response;
  const id = inboxMessageIdSchema.safeParse({ messageId: (await params).id });
  if (!id.success) return Response.json({ error: "Mensagem inválida" }, { status: 400 });

  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await removeInboxMessage(supabase, createAdminClient(), organizationId, await inboxAuthor(supabase, userId), id.data.messageId));
}
