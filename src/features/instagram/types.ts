/** Uma publicação da conta, ou uma transmissão no ar, com o que a Meta entrega dela. */
export type InstagramMediaItem = {
  id: string;
  caption: string;
  kind: "image" | "video" | "carousel" | "reel" | "live";
  permalink: string | null;
  at: string;
  comments: number;
  live: boolean;
  /** A imagem da publicação: a foto, a primeira do carrossel ou a capa do vídeo. Nula quando a Meta não manda. */
  image: string | null;
  /** O arquivo do vídeo ou do reel, quando a Meta o entrega. */
  video: string | null;
  /** As curtidas; nulo quando a conta esconde o número ou a Meta não informa. */
  likes: number | null;
  /** Quantos comentários ainda não têm resposta da conta, entre os lidos; nulo quando não deu para ler. */
  unanswered: number | null;
};

export type InstagramReplyItem = { id: string; text: string; username: string; at: string };

export type InstagramCommentItem = {
  id: string;
  text: string;
  username: string;
  at: string;
  likes: number;
  /** A conta escondeu o comentário. */
  hidden: boolean;
  /** Não espera mais resposta: já tem uma da conta embaixo, é da própria conta ou foi escondido por ela. */
  answered: boolean;
  /** A resposta privada deste comentário já saiu por aqui. */
  privateReplied: boolean;
  /** Por que a resposta privada não pode sair, ou nulo quando pode. */
  privateBlock: string | null;
  replies: InstagramReplyItem[];
};

/** A conta do Instagram conectada, como o cabeçalho do feed a mostra. */
export type InstagramProfile = {
  username: string;
  name: string;
  picture: string | null;
  followers: number | null;
  following: number | null;
  posts: number | null;
  bio: string;
  /** O site que a conta põe no perfil. */
  website: string | null;
};

/** O que a tela de comentários recebe do servidor. */
export type CommentsData = {
  /** Falso quando a equipe ainda não conectou o Instagram. */
  connected: boolean;
  error: string | null;
  account: string | null;
  profile: InstagramProfile | null;
  media: InstagramMediaItem[];
  /** O id da publicação aberta; nulo quando só o feed está na tela. */
  selected: string | null;
  comments: InstagramCommentItem[];
  commentsError: string | null;
};
