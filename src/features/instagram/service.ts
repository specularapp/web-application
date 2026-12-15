import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { facebookGraph, graph, instagramGraph, type GraphResult } from "@/features/channels/meta";
import { instagramAccess, type InstagramAccess } from "@/features/channels/service";
import { getRedis } from "@/lib/redis/client";
import type { Database } from "@/types/database";
import type { CommentsData, InstagramCommentItem, InstagramMediaItem, InstagramProfile } from "./types";

/*
 * Os comentários, as lives e as menções do Instagram da equipe (2026-12-13, para o app próprio do Instagram na Meta,
 * que pede `instagram_manage_comments`). Tudo é lido e escrito na API da Meta, com a conexão da equipe: as publicações
 * (`/{ig-id}/media`), as transmissões no ar (`/{ig-id}/live_media`), os comentários (`/{ig-media-id}/comments`), a
 * resposta pública (`/{ig-comment-id}/replies`) e a resposta privada, que é um direct preso ao comentário
 * (`/{ig-id}/messages` com `recipient.comment_id`).
 *
 * Nada disto mora no banco. A única coisa guardada é que um comentário já recebeu a resposta privada, no Redis,
 * porque a Meta só deixa uma por comentário, até sete dias depois dele (numa live, só enquanto ela está no ar). A
 * casa confere as três regras antes de chamar a Meta, e a Meta confere de novo.
 */

type Admin = SupabaseClient<Database>;
type Access = Extract<InstagramAccess, { ok: true }>;

export type CommentResult = { ok: true } | { ok: false; error: string; unconnected?: boolean };

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const PRIVATE_TTL_SECONDS = 8 * 24 * 60 * 60;

const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const list = (value: unknown) => (Array.isArray(value) ? value.map(record) : []);
const text = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

export const isInstagramId = (value: string) => /^[0-9_]{5,60}$/.test(value);

/* Pelo login unificado a conta fala por `graph.facebook.com`; pelo login do Instagram, por `graph.instagram.com`. */
const url = (access: Access, path: string) => (access.unified ? facebookGraph : instagramGraph)(path);
const failed = (result: Extract<GraphResult, { ok: false }>, step: string) => `${step}: ${result.error}`;

const privateKey = (commentId: string) => `instagram:resposta-privada:${commentId}`;

/** Os comentários que já receberam a resposta privada. Sem Redis ninguém consta, e a Meta é quem recusa a segunda. */
async function privatelyReplied(commentIds: string[]): Promise<Set<string>> {
  if (commentIds.length === 0) return new Set();
  try {
    const found = await getRedis().mget(...commentIds.map(privateKey));
    return new Set(commentIds.filter((_, index) => found[index]));
  } catch {
    return new Set();
  }
}

/** Reserva a resposta privada do comentário: verdadeiro quando é a primeira. Sem Redis, deixa a Meta decidir. */
async function claimPrivateReply(commentId: string) {
  try {
    return (await getRedis().set(privateKey(commentId), "1", "EX", PRIVATE_TTL_SECONDS, "NX")) === "OK";
  } catch {
    return true;
  }
}

async function releasePrivateReply(commentId: string) {
  try {
    await getRedis().del(privateKey(commentId));
  } catch {
    /* Redis fora do ar. */
  }
}

const mediaKind = (type: string, product: string): InstagramMediaItem["kind"] =>
  product === "REELS" ? "reel" : type === "VIDEO" ? "video" : type === "CAROUSEL_ALBUM" ? "carousel" : "image";

/* A mídia só é aceita da entrega da própria Meta, que é o que a política de conteúdo da casa libera. */
const MEDIA_HOST = /^https:\/\/[a-z0-9.-]+\.(cdninstagram\.com|fbcdn\.net)\//i;
const mediaUrl = (value: unknown) => (MEDIA_HOST.test(text(value)) ? text(value) : null);
const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);

/* A conta respondeu quando há uma resposta dela embaixo; sem saber o nome da conta, qualquer resposta conta. */
const answeredBy = (replies: Record<string, unknown>[], account: string | null) => (account ? replies.some((reply) => text(reply.username) === account) : replies.length > 0);

/* Os comentários sem resposta, entre os que vieram junto da publicação. O que a própria conta comentou não entra. */
function unansweredOf(entry: Record<string, unknown>, account: string | null) {
  if (!("comments" in entry)) return Number(entry.comments_count) > 0 ? null : 0;
  /* O comentário que a conta escondeu não espera resposta: escondê-lo já foi a resposta. */
  return list(record(entry.comments).data).filter((comment) => comment.hidden !== true && text(comment.username) !== account && !answeredBy(list(record(comment.replies).data), account)).length;
}

const toMedia = (entry: Record<string, unknown>, live: boolean, account: string | null): InstagramMediaItem | null => {
  const id = text(entry.id);
  if (!isInstagramId(id)) return null;
  const video = text(entry.media_type) === "VIDEO";
  return {
    id,
    caption: text(entry.caption).slice(0, 2200),
    kind: live ? "live" : mediaKind(text(entry.media_type), text(entry.media_product_type)),
    permalink: /^https:\/\/(www\.)?instagram\.com\//.test(text(entry.permalink)) ? text(entry.permalink) : null,
    at: text(entry.timestamp) || new Date().toISOString(),
    comments: Number(entry.comments_count) > 0 ? Number(entry.comments_count) : 0,
    live,
    image: video ? mediaUrl(entry.thumbnail_url) : mediaUrl(entry.media_url),
    video: video ? mediaUrl(entry.media_url) : null,
    likes: count(entry.like_count),
    unanswered: unansweredOf(entry, account),
  };
};

const MEDIA_FIELDS = "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count";
/* Os comentários vêm junto de cada publicação, só com o que a conta de sem resposta precisa: quem comentou e quem
   respondeu. A Meta pode recusar a expansão; aí o feed vem sem a conta, e a publicação aberta segue mostrando tudo. */
const UNANSWERED_FIELDS = "comments.limit(50){username,hidden,replies.limit(25){username}}";

/** A conta conectada: o nome dela é o que diz qual resposta é da equipe. Sem permissão, o feed segue sem cabeçalho. */
async function profileOf(access: Access): Promise<InstagramProfile | null> {
  const result = await graph(url(access, `${access.accountId}?fields=username,name,profile_picture_url,followers_count,follows_count,media_count,biography,website`), { method: "GET", token: access.token });
  if (!result.ok || !text(result.data.username)) return null;
  return {
    username: text(result.data.username).slice(0, 60),
    name: text(result.data.name).slice(0, 120),
    picture: mediaUrl(result.data.profile_picture_url),
    followers: count(result.data.followers_count),
    following: count(result.data.follows_count),
    posts: count(result.data.media_count),
    bio: text(result.data.biography).slice(0, 300),
    website: /^https?:\/\/[^\s]{3,200}$/.test(text(result.data.website)) ? text(result.data.website) : null,
  };
}

/** As transmissões que estão no ar agora. Sem permissão ou sem live, a lista vem vazia. */
async function liveMedia(access: Access, account: string | null = null): Promise<InstagramMediaItem[]> {
  const result = await graph(url(access, `${access.accountId}/live_media?fields=id,media_type,media_product_type,media_url,permalink,timestamp,comments_count`), { method: "GET", token: access.token });
  if (!result.ok) return [];
  return list(result.data.data).flatMap((entry) => toMedia(entry, true, account) ?? []);
}

async function recentMedia(access: Access, account: string | null): Promise<{ ok: true; media: InstagramMediaItem[] } | { ok: false; error: string }> {
  const read = (fields: string) => graph(url(access, `${access.accountId}/media?fields=${fields}&limit=24`), { method: "GET", token: access.token });
  let result = await read(`${MEDIA_FIELDS},${UNANSWERED_FIELDS}`);
  if (!result.ok) result = await read(MEDIA_FIELDS);
  if (!result.ok) return { ok: false, error: failed(result, "Não deu para ler as publicações") };
  return { ok: true, media: list(result.data.data).flatMap((entry) => toMedia(entry, false, account) ?? []) };
}

/** O que impede a resposta privada de um comentário, ou nada. */
function privateBlock(comment: { at: string }, media: { live: boolean }, replied: boolean) {
  if (replied) return "A resposta privada deste comentário já foi enviada: a Meta permite uma por comentário.";
  if (!media.live && Date.now() - Date.parse(comment.at) > WEEK_MS) return "O comentário tem mais de sete dias: a Meta não aceita mais a resposta privada.";
  return null;
}

async function commentsOf(access: Access, media: InstagramMediaItem, account: string | null): Promise<{ ok: true; comments: InstagramCommentItem[] } | { ok: false; error: string }> {
  const fields = "id,text,username,timestamp,like_count,hidden,replies{id,text,username,timestamp}";
  const result = await graph(url(access, `${media.id}/comments?fields=${fields}&limit=50`), { method: "GET", token: access.token });
  if (!result.ok) return { ok: false, error: failed(result, "Não deu para ler os comentários") };

  const rows = list(result.data.data).filter((entry) => isInstagramId(text(entry.id)));
  const replied = await privatelyReplied(rows.map((entry) => text(entry.id)));
  return {
    ok: true,
    comments: rows.map((entry) => {
      const id = text(entry.id);
      const at = text(entry.timestamp) || new Date().toISOString();
      const block = privateBlock({ at }, media, replied.has(id));
      const replies = list(record(entry.replies).data).filter((reply) => isInstagramId(text(reply.id)));
      return {
        id,
        text: text(entry.text),
        username: text(entry.username),
        at,
        likes: count(entry.like_count) ?? 0,
        hidden: entry.hidden === true,
        answered: entry.hidden === true || text(entry.username) === account || answeredBy(replies, account),
        privateReplied: replied.has(id),
        privateBlock: block,
        replies: replies.map((reply) => ({ id: text(reply.id), text: text(reply.text), username: text(reply.username), at: text(reply.timestamp) || at })),
      };
    }),
  };
}

/**
 * A tela de comentários: a conta, as transmissões no ar e as publicações recentes, cada uma com a mídia e a conta de
 * comentários sem resposta; e, quando uma publicação é pedida, os comentários dela. Busca tudo na Meta na hora: não
 * depende do webhook, que a Meta pode não mandar antes de aprovar o app.
 */
export async function loadInstagramComments(admin: Admin, organizationId: string, mediaId: string | null): Promise<CommentsData> {
  const access = await instagramAccess(admin, organizationId);
  if (!access.ok) return { connected: !access.unconnected, error: access.error, account: null, profile: null, media: [], selected: null, comments: [], commentsError: null };

  const profile = await profileOf(access);
  const account = profile?.username ?? null;
  const base = { connected: true, account: account ?? access.accountId, profile };

  const [live, recent] = await Promise.all([liveMedia(access, account), recentMedia(access, account)]);
  if (!recent.ok && live.length === 0) return { ...base, error: recent.error, media: [], selected: null, comments: [], commentsError: null };

  const media = [...live, ...(recent.ok ? recent.media.filter((item) => !live.some((entry) => entry.id === item.id)) : [])];
  const selected = mediaId ? (media.find((item) => item.id === mediaId) ?? null) : null;
  if (!selected) return { ...base, error: null, media, selected: null, comments: [], commentsError: null };

  const comments = await commentsOf(access, selected, account);
  /* Com os comentários da aberta em mãos, a conta de sem resposta dela é a exata, e não a do feed. */
  const exact = comments.ok ? comments.comments.filter((comment) => !comment.answered).length : selected.unanswered;
  return {
    ...base,
    error: null,
    media: media.map((item) => (item.id === selected.id ? { ...item, unanswered: exact } : item)),
    selected: selected.id,
    comments: comments.ok ? comments.comments : [],
    commentsError: comments.ok ? null : comments.error,
  };
}

/** A resposta pública: aparece embaixo do comentário, para todo mundo. */
export async function replyToInstagramComment(admin: Admin, organizationId: string, commentId: string, message: string): Promise<CommentResult> {
  if (!isInstagramId(commentId)) return { ok: false, error: "Comentário inválido." };
  const access = await instagramAccess(admin, organizationId);
  if (!access.ok) return access;
  const result = await graph(url(access, `${commentId}/replies`), { method: "POST", token: access.token, body: { message: message.slice(0, 2200) } });
  return result.ok ? { ok: true } : { ok: false, error: failed(result, "A Meta não publicou a resposta") };
}

/** Um comentário da própria conta na publicação dela, fora de qualquer resposta: o campo do pé do post sem alvo. */
export async function commentOnInstagramMedia(admin: Admin, organizationId: string, mediaId: string, message: string): Promise<CommentResult> {
  if (!isInstagramId(mediaId)) return { ok: false, error: "Publicação inválida." };
  const access = await instagramAccess(admin, organizationId);
  if (!access.ok) return access;
  const result = await graph(url(access, `${mediaId}/comments`), { method: "POST", token: access.token, body: { message: message.slice(0, 2200) } });
  return result.ok ? { ok: true } : { ok: false, error: failed(result, "A Meta não publicou o comentário") };
}

export type PrivateReplyInput = { commentId: string; mediaId: string; message: string; /** Quando o comentário foi feito, se quem chama sabe. */ at?: string | null; live?: boolean };

/**
 * A resposta privada: um direct para quem comentou, preso ao comentário. As regras da Meta, conferidas aqui antes da
 * chamada: uma por comentário; até sete dias depois do comentário; e, se o comentário é de uma live, só enquanto a
 * transmissão está no ar. O comentário é reservado antes de chamar a Meta, e a reserva é desfeita se ela recusar.
 */
export async function privateReplyToInstagramComment(admin: Admin, organizationId: string, input: PrivateReplyInput): Promise<CommentResult> {
  if (!isInstagramId(input.commentId) || !isInstagramId(input.mediaId)) return { ok: false, error: "Comentário inválido." };
  const access = await instagramAccess(admin, organizationId);
  if (!access.ok) return access;

  const onAir = await liveMedia(access);
  const live = input.live === true || onAir.some((media) => media.id === input.mediaId);
  if (input.live === true && !onAir.some((media) => media.id === input.mediaId)) {
    return { ok: false, error: "A transmissão ao vivo já terminou: a Meta só aceita a resposta privada de um comentário de live enquanto ela está no ar." };
  }
  if (!live && input.at && Date.now() - Date.parse(input.at) > WEEK_MS) return { ok: false, error: "O comentário tem mais de sete dias: a Meta não aceita mais a resposta privada." };

  if (!(await claimPrivateReply(input.commentId))) return { ok: false, error: "A resposta privada deste comentário já foi enviada: a Meta permite uma por comentário." };
  const result = await graph(url(access, `${access.accountId}/messages`), { method: "POST", token: access.token, body: { recipient: { comment_id: input.commentId }, message: { text: input.message.slice(0, 1000) } } });
  if (!result.ok) {
    await releasePrivateReply(input.commentId);
    return { ok: false, error: failed(result, "A Meta não enviou a resposta privada") };
  }
  return { ok: true };
}

/** O texto e o autor de uma menção, que o webhook não manda. Melhor esforço: sem resposta, a menção segue sem texto. */
export async function mentionDetails(admin: Admin, organizationId: string, mediaId: string, commentId: string | null): Promise<{ text: string; username: string }> {
  const access = await instagramAccess(admin, organizationId);
  if (!access.ok || !isInstagramId(mediaId)) return { text: "", username: "" };
  const field = commentId && isInstagramId(commentId) ? `mentioned_comment.comment_id(${commentId}){text,username}` : `mentioned_media.media_id(${mediaId}){caption,username}`;
  const result = await graph(url(access, `${access.accountId}?fields=${field}`), { method: "GET", token: access.token });
  if (!result.ok) return { text: "", username: "" };
  const found = record(result.data.mentioned_comment ?? result.data.mentioned_media);
  return { text: text(found.text ?? found.caption).slice(0, 2200), username: text(found.username).slice(0, 60) };
}

/** Uma entrega do webhook já vista: a Meta reenvia o que demora, e a automação não pode responder duas vezes. */
export async function firstDelivery(kind: string, id: string) {
  try {
    return (await getRedis().set(`instagram:entrega:${kind}:${id}`, "1", "EX", 24 * 60 * 60, "NX")) === "OK";
  } catch {
    return true;
  }
}
