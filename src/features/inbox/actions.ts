"use server";

import { refresh, revalidatePath } from "next/cache";
import { firstIssue, guardAction } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { editInboxNoteSchema, inboxMessageIdSchema, quickReplyIdSchema, reactInboxMessageSchema, sendInboxRichSchema, quickReplySchema, sendInboxMessageSchema, sendInboxTemplateSchema, startInboxConversationSchema, updateInboxConversationSchema } from "./schemas";
import { syncInstagramDirect, deleteQuickReply, editInboxNote, saveInboxAppearance, reactToInboxMessage, removeInboxMessage, retryInboxMessage, sendInboxRich, saveQuickReply, sendInboxMessage, sendInboxTemplate, startInboxConversation, updateInboxConversation, type SentMessage } from "./service";
import type { InboxConversation, MessageReaction } from "./types";
import { appearanceSchema, type InboxAppearance } from "./appearance";

/*
 * As ações da caixa de entrada dos canais da Meta (2026-12-07): mandar, reenviar, modelo aprovado, conversa nova no
 * WhatsApp e o que é da equipe na conversa. Cascas finas sobre `service.ts`, que o aplicativo usa por `api/v1/conversas`.
 */

export type ActionError = { ok: false; error: string; field?: string };

const authorOf = (context: { user: { id: string; email: string | null; fullName: string | null } }) => ({
  userId: context.user.id,
  name: context.user.fullName || context.user.email || "Equipe",
});

export async function sendInboxMessageAction(input: unknown): Promise<{ ok: true; data: SentMessage } | ActionError> {
  const guard = await guardAction("inbox-send");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = sendInboxMessageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return sendInboxMessage(guard.context.supabase, createAdminClient(), guard.context.organizationId, authorOf(guard.context), parsed.data);
}

export async function retryInboxMessageAction(input: unknown): Promise<{ ok: true; data: SentMessage } | ActionError> {
  const guard = await guardAction("inbox-retry");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = inboxMessageIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return retryInboxMessage(guard.context.supabase, createAdminClient(), guard.context.organizationId, parsed.data.messageId);
}

/** Uma mensagem além do texto: pergunta com opções, Pix, link, localização, pedir localização ou contato (2026-12-14). */
export async function sendInboxRichAction(input: unknown): Promise<{ ok: true; data: SentMessage & { fallback: boolean; qrError: string | null; receivableError: string | null } } | ActionError> {
  const guard = await guardAction("inbox-rich");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = sendInboxRichSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return sendInboxRich(guard.context.supabase, createAdminClient(), guard.context.organizationId, authorOf(guard.context), parsed.data);
}

/** Reagir a uma mensagem do contato, ou tirar a reação: sai pela Meta e fica na mensagem (2026-12-14). */
export async function reactInboxMessageAction(input: unknown): Promise<{ ok: true; data: { reactions: MessageReaction[] } } | ActionError> {
  const guard = await guardAction("inbox-react");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = reactInboxMessageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return reactToInboxMessage(guard.context.supabase, createAdminClient(), guard.context.organizationId, authorOf(guard.context), parsed.data);
}

/** Apagar uma mensagem no Specular; no aparelho do contato ela continua. */
export async function removeInboxMessageAction(input: unknown): Promise<{ ok: true; data: undefined } | ActionError> {
  const guard = await guardAction("inbox-remove");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = inboxMessageIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return removeInboxMessage(guard.context.supabase, createAdminClient(), guard.context.organizationId, authorOf(guard.context), parsed.data.messageId);
}

/** Corrigir o texto de uma nota interna, pela pessoa que escreveu. */
export async function editInboxNoteAction(input: unknown): Promise<{ ok: true; data: { text: string } } | ActionError> {
  const guard = await guardAction("inbox-note");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = editInboxNoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return editInboxNote(guard.context.supabase, createAdminClient(), guard.context.organizationId, authorOf(guard.context), parsed.data);
}

export async function sendInboxTemplateAction(input: unknown): Promise<{ ok: true; data: SentMessage } | ActionError> {
  const guard = await guardAction("inbox-template");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = sendInboxTemplateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return sendInboxTemplate(guard.context.supabase, createAdminClient(), guard.context.organizationId, authorOf(guard.context), parsed.data);
}

export async function startInboxConversationAction(input: unknown): Promise<{ ok: true; data: { conversation: InboxConversation; error: string | null } } | ActionError> {
  const guard = await guardAction("inbox-start");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = startInboxConversationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return startInboxConversation(guard.context.supabase, createAdminClient(), guard.context.organizationId, authorOf(guard.context), parsed.data);
}

export async function updateInboxConversationAction(input: unknown): Promise<{ ok: true } | ActionError> {
  const guard = await guardAction("inbox-update");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = updateInboxConversationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await updateInboxConversation(guard.context.supabase, guard.context.organizationId, parsed.data);
  return result.ok ? { ok: true } : result;
}

/* Onde as respostas rápidas aparecem: as três caixas, que as usam, e a página que as gerencia. */
const QUICK_REPLY_PATHS = ["/whatsapp", "/instagram", "/messenger", "/whatsapp/respostas-rapidas"];

export async function saveQuickReplyAction(input: unknown): Promise<{ ok: true; id: string } | ActionError> {
  const guard = await guardAction("inbox-quick-reply");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = quickReplySchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await saveQuickReply(guard.context.supabase, guard.context.organizationId, guard.context.user.id, parsed.data);
  if (!result.ok) return result;
  for (const path of QUICK_REPLY_PATHS) revalidatePath(path);
  refresh();
  return { ok: true, id: result.data.id };
}

export async function deleteQuickReplyAction(input: unknown): Promise<{ ok: true } | ActionError> {
  const guard = await guardAction("inbox-quick-reply-delete");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = quickReplyIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await deleteQuickReply(guard.context.supabase, guard.context.organizationId, parsed.data.id);
  if (!result.ok) return result;
  for (const path of QUICK_REPLY_PATHS) revalidatePath(path);
  refresh();
  return { ok: true };
}

/** O fundo da conversa e a cor do balão de quem está na tela, guardados na conta dele (2026-12-14). */
export async function saveInboxAppearanceAction(input: unknown): Promise<{ ok: true; data: InboxAppearance } | ActionError> {
  const guard = await guardAction("inbox-appearance");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = appearanceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  return saveInboxAppearance(guard.context.supabase, parsed.data);
}

/** Busca as DMs do Instagram pela API (2026-12-18): a caixa chama ao abrir e a cada minuto, enquanto está aberta. */
export async function syncInstagramDirectAction(): Promise<{ ok: true; imported: number } | ActionError> {
  const guard = await guardAction("instagram-direct-sync");
  if (!guard.ok) return guard;
  const synced = await syncInstagramDirect(createAdminClient(), guard.context.organizationId);
  return synced.ok ? { ok: true, imported: synced.data.imported } : synced;
}
