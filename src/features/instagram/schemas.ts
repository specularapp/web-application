import { z } from "zod";

const id = z.string().regex(/^[0-9_]{5,60}$/, "Identificador inválido.");

/** A resposta pública a um comentário. O limite é o do Instagram. */
export const commentReplySchema = z.object({
  commentId: id,
  message: z.string().trim().min(1, "Escreva a resposta.").max(2200, "A resposta passa de 2.200 caracteres."),
});

/** Um comentário da conta na própria publicação. O limite é o do Instagram. */
export const mediaCommentSchema = z.object({
  mediaId: id,
  message: z.string().trim().min(1, "Escreva o comentário.").max(2200, "O comentário passa de 2.200 caracteres."),
});

/** A resposta privada: um direct preso ao comentário. `at` é quando o comentário foi feito. */
export const commentPrivateReplySchema = z.object({
  commentId: id,
  mediaId: id,
  message: z.string().trim().min(1, "Escreva a mensagem.").max(1000, "A mensagem passa de 1.000 caracteres."),
  at: z.string().datetime({ offset: true }).nullable().optional(),
  live: z.boolean().optional(),
});
