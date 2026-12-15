import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { artworkUrl } from "@/lib/generated-svg";
import { isInstagramId, loadInstagramComments } from "./service";
import type { CommentsData, InstagramCommentItem, InstagramMediaItem } from "./types";

/** A tela de comentários da equipe em vigor: as publicações, as lives no ar e os comentários da publicação pedida. */
export async function getInstagramComments(mediaId: string | undefined): Promise<CommentsData> {
  const { organizationId } = await requireOrganization("/instagram/comentarios");
  return loadInstagramComments(createAdminClient(), organizationId, mediaId && isInstagramId(mediaId) ? mediaId : null);
}

const REPLIED = "A resposta privada deste comentário já foi enviada: a Meta permite uma por comentário.";
const TOO_OLD = "O comentário tem mais de sete dias: a Meta não aceita mais a resposta privada.";
/** A conta de exemplo: é ela que assina as respostas publicadas na tela de exemplo. */
export const DEMO_ACCOUNT = "seu.estudio";

/**
 * Comentários de exemplo, só para o ambiente local e o de homologação (2026-12-14, a pedido: "moca para mim a parte
 * de comentários"). Sem o Instagram conectado não há publicação nem comentário para ver, e a tela inteira ficava no
 * convite para conectar. Tudo daqui mora só na tela: nada é lido nem escrito na Meta, e responder por aqui só
 * desenha a resposta. As regras da resposta privada aparecem como na conta de verdade: uma por comentário, até sete
 * dias, e na live só enquanto ela está no ar. A imagem de cada publicação é a arte gerada da casa. Quem chama
 * confere o ambiente.
 */
export function getDemoInstagramComments(mediaId: string | undefined): CommentsData {
  const now = Date.now();
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  const DAY = 24 * 60;

  const comment = (id: string, username: string, minutes: number, text: string, more: Partial<InstagramCommentItem> = {}): InstagramCommentItem => {
    const replies = more.replies ?? [];
    return { id, text, username, at: ago(minutes), likes: 0, hidden: false, answered: more.hidden === true || replies.some((reply) => reply.username === DEMO_ACCOUNT), privateReplied: false, privateBlock: null, ...more, replies };
  };
  const reply = (id: string, minutes: number, text: string) => ({ id, text, username: DEMO_ACCOUNT, at: ago(minutes) });
  const post = (id: string, kind: InstagramMediaItem["kind"], hue: string, minutes: number, likes: number, caption: string) => ({
    id,
    caption,
    kind,
    permalink: null,
    at: ago(minutes),
    live: kind === "live",
    image: artworkUrl("waves", hue, id),
    video: null,
    likes,
  });

  const threads: { media: Omit<InstagramMediaItem, "comments" | "unanswered">; comments: InstagramCommentItem[] }[] = [
    {
      media: post("90000000001", "live", "red", 18, 64, "Ao vivo: bastidores do novo site do Estúdio Aurora"),
      comments: [
        comment("91000000001", "marina.duarte", 2, "Que demais ver o processo! Vocês atendem projetos pequenos também?", { likes: 3 }),
        comment("91000000002", "rafa.nogueira", 6, "Qual ferramenta vocês usam para o protótipo?", { likes: 1, replies: [reply("92000000001", 4, "@rafa.nogueira usamos o Figma, do rascunho até a entrega.")] }),
        comment("91000000003", "bia.lopes", 11, "Quanto tempo leva um site desses?", { privateReplied: true, privateBlock: REPLIED }),
      ],
    },
    {
      media: post("90000000002", "carousel", "green", 1 * DAY + 180, 412, "Antes e depois: a identidade nova da Padaria do Bairro.\n\nArrasta para ver a marca antiga, o estudo de cores e a fachada pronta."),
      comments: [
        comment("91000000011", "padaria.dobairro", 1 * DAY + 60, "Ficou lindo, a gente amou o resultado!", { likes: 12 }),
        comment("91000000012", "joao.mendes", 1 * DAY + 20, "Vocês fazem só a marca ou o site também? Queria um orçamento.", { likes: 2 }),
        comment("91000000013", "carol.vieira", 9 * 60, "Esse tom de verde é perfeito.", { likes: 4, replies: [reply("92000000011", 8 * 60, "@carol.vieira obrigado! Foi o mais votado pela equipe deles.")] }),
        comment("91000000014", "promo.rapida", 5 * 60, "Ganhe seguidores agora, link no meu perfil", { hidden: true }),
      ],
    },
    {
      media: post("90000000003", "reel", "orange", 4 * DAY, 1280, "3 erros que travam a aprovação de um orçamento"),
      comments: [
        comment("91000000021", "studio.linha", 3 * DAY + 300, "O segundo erro eu cometo sempre. Ótimo vídeo.", { likes: 7 }),
        comment("91000000022", "pedro.alves", 2 * DAY + 90, "Tem material sobre como montar a proposta?", { likes: 1 }),
      ],
    },
    {
      media: post("90000000004", "image", "blue", 12 * DAY, 236, "Agenda aberta para projetos de janeiro"),
      comments: [
        comment("91000000031", "ana.prado", 11 * DAY, "Como faço para reservar um horário?", { privateBlock: TOO_OLD }),
        comment("91000000032", "lucas.farias", 8 * DAY, "Atendem fora de São Paulo?", { privateBlock: TOO_OLD, replies: [reply("92000000031", 8 * DAY - 40, "@lucas.farias atendemos o Brasil todo, por chamada.")] }),
      ],
    },
    { media: post("90000000005", "image", "pink", 16 * DAY, 158, "Novo escritório, mesma equipe"), comments: [comment("91000000041", "ju.martins", 15 * DAY, "Que espaço lindo!", { privateBlock: TOO_OLD, replies: [reply("92000000041", 15 * DAY - 30, "@ju.martins obrigado, venha tomar um café!")] })] },
    { media: post("90000000006", "reel", "teal", 21 * DAY, 903, "Como apresentamos uma proposta em 5 minutos"), comments: [] },
  ];

  const media = threads.map((thread) => ({ ...thread.media, comments: thread.comments.length, unanswered: thread.comments.filter((item) => !item.answered).length }));
  const open = threads.find((thread) => thread.media.id === mediaId) ?? null;
  return {
    connected: true,
    error: null,
    account: DEMO_ACCOUNT,
    profile: { username: DEMO_ACCOUNT, name: "Seu Estúdio | Design e código", picture: null, followers: 4820, following: 312, posts: 128, bio: "Marcas, sites e produtos digitais feitos com cuidado.", website: "https://seuestudio.com.br" },
    media,
    selected: open?.media.id ?? null,
    comments: open?.comments ?? [],
    commentsError: null,
  };
}
