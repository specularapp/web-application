/**
 * O que acontece em público na conta do Instagram e chega pelo webhook (2026-12-13): o comentário numa publicação
 * (`comments`), o comentário numa transmissão ao vivo (`live_comments`) e a menção, numa legenda ou num comentário
 * (`mentions`). As mensagens diretas são de `channels/meta.ts`; aqui só entram os campos de `changes`, que aquele
 * leitor não olha. Puro: quem acha a equipe e dispara as automações é `instagram-app.ts`.
 */

export type InstagramComment = {
  type: "comment";
  accountId: string;
  commentId: string;
  mediaId: string;
  text: string;
  fromId: string;
  username: string;
  /** Comentário numa transmissão ao vivo: a resposta privada só vale enquanto ela dura. */
  live: boolean;
  /** O comentário é resposta a outro. */
  parentId: string | null;
  at: string;
};

export type InstagramMention = { type: "mention"; accountId: string; mediaId: string; commentId: string | null; at: string };

export type InstagramActivity = InstagramComment | InstagramMention;

const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const list = (value: unknown) => (Array.isArray(value) ? value.map(record) : []);
const text = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
const isId = (value: string) => /^[0-9_]{5,60}$/.test(value);

/* O instante da entrada vem em segundos. */
const instant = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? new Date(number < 1e12 ? number * 1000 : number).toISOString() : new Date().toISOString();
};

export function parseInstagramActivity(payload: unknown): InstagramActivity[] {
  const body = record(payload);
  if (body.object !== "instagram") return [];

  const events: InstagramActivity[] = [];
  for (const entry of list(body.entry)) {
    const accountId = text(entry.id);
    if (!isId(accountId)) continue;
    const at = instant(entry.time);

    for (const change of list(entry.changes)) {
      const field = text(change.field);
      const value = record(change.value);

      if (field === "comments" || field === "live_comments") {
        const commentId = text(value.id);
        const mediaId = text(record(value.media).id);
        const from = record(value.from);
        if (!isId(commentId) || !isId(mediaId)) continue;
        events.push({
          type: "comment",
          accountId,
          commentId,
          mediaId,
          text: text(value.text).slice(0, 2200),
          fromId: text(from.id),
          username: text(from.username).slice(0, 60),
          live: field === "live_comments",
          parentId: isId(text(value.parent_id)) ? text(value.parent_id) : null,
          at,
        });
      }

      if (field === "mentions") {
        const mediaId = text(value.media_id);
        const commentId = text(value.comment_id);
        if (!isId(mediaId)) continue;
        events.push({ type: "mention", accountId, mediaId, commentId: isId(commentId) ? commentId : null, at });
      }
    }
  }
  return events;
}
