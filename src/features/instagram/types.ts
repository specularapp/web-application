/** Uma publicação da conta, ou uma transmissão no ar. Sem imagem: a prévia da Meta mora num domínio que a casa não carrega. */
export type InstagramMediaItem = {
  id: string;
  caption: string;
  kind: "image" | "video" | "carousel" | "reel" | "live";
  permalink: string | null;
  at: string;
  comments: number;
  live: boolean;
};

export type InstagramReplyItem = { id: string; text: string; username: string; at: string };

export type InstagramCommentItem = {
  id: string;
  text: string;
  username: string;
  at: string;
  /** A resposta privada deste comentário já saiu por aqui. */
  privateReplied: boolean;
  /** Por que a resposta privada não pode sair, ou nulo quando pode. */
  privateBlock: string | null;
  replies: InstagramReplyItem[];
};

/** O que a tela de comentários recebe do servidor. */
export type CommentsData = {
  /** Falso quando a equipe ainda não conectou o Instagram. */
  connected: boolean;
  error: string | null;
  account: string | null;
  media: InstagramMediaItem[];
  /** O id da publicação aberta. */
  selected: string | null;
  comments: InstagramCommentItem[];
  commentsError: string | null;
};
