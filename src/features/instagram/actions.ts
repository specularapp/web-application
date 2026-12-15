"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, guardAction } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { commentPrivateReplySchema, commentReplySchema, mediaCommentSchema } from "./schemas";
import { commentOnInstagramMedia, privateReplyToInstagramComment, replyToInstagramComment } from "./service";

/* As ações da tela de comentários do Instagram (2026-12-13): a resposta pública e a privada. Cascas finas sobre
   `service.ts`, que é quem fala com a Meta e confere as regras da resposta privada. */

export type CommentActionResult = { ok: true } | { ok: false; error: string; field?: string };

export async function replyToCommentAction(input: unknown): Promise<CommentActionResult> {
  const guard = await guardAction("instagram-comment-reply");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = commentReplySchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await replyToInstagramComment(createAdminClient(), guard.context.organizationId, parsed.data.commentId, parsed.data.message);
  if (result.ok) revalidatePath("/instagram/comentarios");
  return result.ok ? { ok: true } : { ok: false, error: result.error };
}

export async function commentOnMediaAction(input: unknown): Promise<CommentActionResult> {
  const guard = await guardAction("instagram-comment-create");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = mediaCommentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await commentOnInstagramMedia(createAdminClient(), guard.context.organizationId, parsed.data.mediaId, parsed.data.message);
  if (result.ok) revalidatePath("/instagram/comentarios");
  return result.ok ? { ok: true } : { ok: false, error: result.error };
}

export async function privateReplyToCommentAction(input: unknown): Promise<CommentActionResult> {
  const guard = await guardAction("instagram-comment-private");
  if (!guard.ok) return { ok: false, error: guard.error };
  const parsed = commentPrivateReplySchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };
  const result = await privateReplyToInstagramComment(createAdminClient(), guard.context.organizationId, { commentId: parsed.data.commentId, mediaId: parsed.data.mediaId, message: parsed.data.message, at: parsed.data.at ?? null, live: parsed.data.live });
  if (result.ok) revalidatePath("/instagram/comentarios");
  return result.ok ? { ok: true } : { ok: false, error: result.error };
}
