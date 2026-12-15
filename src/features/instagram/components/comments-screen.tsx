"use client";

import type { Route } from "next";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { Topbar } from "@/components/layout/topbar";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ArrowBendUpLeftIcon,
  ArrowClockwiseIcon,
  ArrowSquareOutIcon,
  ChatCircleTextIcon,
  HeartIcon,
  ImageIcon,
  InstagramLogoIcon,
  LinkIcon,
  PlayIcon,
  SmileyIcon,
  SquaresFourIcon,
  XIcon,
  type Icon,
} from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { callAction } from "@/lib/action";
import { randomId } from "@/lib/utils/id";
import { commentOnMediaAction, privateReplyToCommentAction, replyToCommentAction } from "../actions";
import type { CommentsData, InstagramCommentItem, InstagramMediaItem, InstagramReplyItem } from "../types";
import styles from "./comments.module.css";

const COMMENTS_PATH = "/instagram/comentarios";

const kinds: Record<InstagramMediaItem["kind"], { label: string; icon: Icon }> = {
  image: { label: "Foto", icon: ImageIcon },
  video: { label: "Vídeo", icon: PlayIcon },
  reel: { label: "Reel", icon: PlayIcon },
  carousel: { label: "Carrossel", icon: SquaresFourIcon },
  live: { label: "Ao vivo", icon: PlayIcon },
};

/* O tempo curto que o Instagram escreve embaixo de cada comentário: `5 h`, `2 d`, `3 sem`. */
const ago = (iso: string) => {
  try {
    const at = parseISO(iso);
    if (Date.now() - at.getTime() < 60_000) return "agora";
    return formatDistanceToNowStrict(at, { locale: ptBR })
      .replace(/ segundos?/, " s")
      .replace(/ minutos?/, " min")
      .replace(/ horas?/, " h")
      .replace(/ dias?/, " d")
      .replace(/ mes(es)?| mês/, " m")
      .replace(/ anos?/, " a");
  } catch {
    return "";
  }
};

const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const plural = (amount: number, one: string, many: string) => `${compact.format(amount)} ${amount === 1 ? one : many}`;
const REPLIED_BLOCK = "A resposta privada deste comentário já foi enviada: a Meta permite uma por comentário.";

const full = new Intl.NumberFormat("pt-BR");
/** As abas do feed, como as do perfil: tudo, só vídeo e só o que ainda espera resposta. */
type FeedTab = "all" | "reels" | "pending";

type Mode = "public" | "private";
type Reply = { comment: InstagramCommentItem; mode: Mode };

/**
 * A tela de comentários do Instagram, no desenho do próprio Instagram (2026-12-14, a pedido: "quero que apareça tipo
 * um feed do instagram e um alerta de quantos comentários sem resposta tem em cada post"). O feed é a grade da conta:
 * cada publicação com a imagem que a Meta entrega e, no canto, quantos comentários ainda estão sem resposta da
 * equipe. Abrir uma publicação mostra a janela do post: a mídia de um lado e, do outro, a legenda, os comentários com
 * as respostas embaixo, as curtidas e o campo para responder, em público ou no direct.
 *
 * A publicação aberta mora no endereço (`?midia=`): a janela abre na hora, com o que o feed já sabe, e os comentários
 * chegam do servidor em seguida. A resposta privada segue as regras da Meta: uma por comentário, até sete dias, e
 * numa live só enquanto ela está no ar; quando não pode mais, o botão trava e diz por quê.
 */
export function CommentsScreen({ data, demo = false }: { data: CommentsData; demo?: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [refreshing, startRefresh] = useTransition();
  const [, startLoading] = useTransition();
  const [tab, setTab] = useState<FeedTab>("all");
  const [reply, setReply] = useState<Reply | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  /* A janela abre no clique, antes de o servidor responder; quando o endereço muda por fora (voltar e avançar), ela
     acompanha o que o servidor mandou. */
  const [seenSelected, setSeenSelected] = useState(data.selected);
  const [openId, setOpenId] = useState(data.selected);
  if (seenSelected !== data.selected) {
    setSeenSelected(data.selected);
    setOpenId(data.selected);
  }

  /* Na tela de exemplo (local e homologação) responder não fala com a Meta: a resposta só é desenhada aqui. */
  const [drawn, setDrawn] = useState<Record<string, { replies: InstagramReplyItem[]; privateReplied: boolean }>>({});
  /* Os comentários que a conta escreveu na publicação pela tela de exemplo, por publicação. */
  const [added, setAdded] = useState<Record<string, InstagramCommentItem[]>>({});
  /* As respostas ficam recolhidas, como no Instagram, e abrem por comentário. */
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggleReplies = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const comments = demo
    ? [...data.comments, ...(data.selected ? (added[data.selected] ?? []) : [])].map((comment) => {
        const extra = drawn[comment.id];
        if (!extra) return comment;
        return {
          ...comment,
          replies: [...comment.replies, ...extra.replies],
          answered: comment.answered || extra.replies.length > 0,
          ...(extra.privateReplied ? { privateReplied: true, privateBlock: REPLIED_BLOCK } : {}),
        };
      })
    : data.comments;

  const opened = data.media.find((media) => media.id === openId) ?? null;
  const arrived = opened !== null && data.selected === opened.id;
  /* A conta da publicação aberta é a dos comentários que estão na tela; a das outras, a que veio com o feed. */
  const unansweredOf = (media: InstagramMediaItem) => (arrived && media.id === opened?.id ? comments.filter((comment) => !comment.answered).length : media.unanswered);
  const pendingTotal = data.media.reduce((total, media) => total + (unansweredOf(media) ?? 0), 0);
  const pendingPosts = data.media.filter((media) => (unansweredOf(media) ?? 0) > 0).length;
  const shown = tab === "pending" ? data.media.filter((media) => (unansweredOf(media) ?? 0) > 0) : tab === "reels" ? data.media.filter((media) => media.kind === "reel" || media.kind === "video") : data.media;
  const account = data.profile?.username ?? data.account ?? "";

  const refresh = () => startRefresh(() => router.refresh());

  const openPost = (id: string) => {
    setOpenId(id);
    setReply(null);
    setMessage("");
    startLoading(() => router.push(`${COMMENTS_PATH}?midia=${id}` as Route, { scroll: false }));
  };

  const closePost = () => {
    setOpenId(null);
    setReply(null);
    setMessage("");
    startLoading(() => router.push(COMMENTS_PATH as Route, { scroll: false }));
  };

  const field = useRef<HTMLTextAreaElement>(null);
  const start = (comment: InstagramCommentItem, mode: Mode) => {
    setReply({ comment, mode });
    setMessage(mode === "public" ? `@${comment.username} ` : "");
    field.current?.focus();
  };

  /* O campo do pé é um só, como no Instagram: com um comentário escolhido ele responde (em público, ou no direct);
     sem nenhum, publica um comentário da conta na própria publicação. */
  const send = async () => {
    const text = message.trim();
    if (!opened || !text || sending) return;
    const mode = reply?.mode ?? "comment";
    const done = (title: string, description: string) => {
      toast({ title, description, tone: "success" });
      if (reply && mode === "public") setExpanded((current) => new Set(current).add(reply.comment.id));
      setReply(null);
      setMessage("");
    };

    if (demo) {
      const at = new Date().toISOString();
      if (!reply) {
        const own: InstagramCommentItem = { id: `exemplo-${randomId()}`, text, username: account, at, likes: 0, hidden: false, answered: true, privateReplied: false, privateBlock: null, replies: [] };
        setAdded((current) => ({ ...current, [opened.id]: [...(current[opened.id] ?? []), own] }));
      } else {
        const { comment } = reply;
        setDrawn((current) => {
          const before = current[comment.id] ?? { replies: [], privateReplied: false };
          return { ...current, [comment.id]: mode === "public" ? { ...before, replies: [...before.replies, { id: `exemplo-${randomId()}`, text, username: account, at }] } : { ...before, privateReplied: true } };
        });
      }
      done(mode === "private" ? "Resposta privada enviada no exemplo" : mode === "public" ? "Resposta publicada no exemplo" : "Comentário publicado no exemplo", "Esta é a tela de exemplo: nada saiu para o Instagram.");
      return;
    }

    setSending(true);
    const result = await callAction(
      !reply
        ? commentOnMediaAction({ mediaId: opened.id, message: text })
        : reply.mode === "public"
          ? replyToCommentAction({ commentId: reply.comment.id, message: text })
          : privateReplyToCommentAction({ commentId: reply.comment.id, mediaId: opened.id, message: text, at: reply.comment.at, live: opened.live }),
    );
    setSending(false);
    if (!result.ok) {
      toast({ title: mode === "private" ? "A resposta privada não saiu" : mode === "public" ? "A resposta não foi publicada" : "O comentário não foi publicado", description: result.error, tone: "danger" });
      return;
    }
    if (!reply) done("Comentário publicado", "Aparece na publicação, em nome da conta.");
    else if (mode === "public") done("Resposta publicada", `Aparece embaixo do comentário de @${reply.comment.username}.`);
    else done("Resposta privada enviada", `Foi para o direct de @${reply.comment.username}. A conversa continua em Instagram.`);
    refresh();
  };

  return (
    <div className={styles.screen}>
      <Topbar title="Comentários do Instagram" />
      {/* Atualizar e Abrir no Instagram moram no topo fixo da página, como a ação de qualquer tela da casa. */}
      {data.connected && (
        <HeaderSlot>
          <HeaderAction label="Atualizar" variant="secondary" icon={ArrowClockwiseIcon} loading={refreshing} onClick={refresh} />
          {account && <HeaderAction label="Abrir no Instagram" full icon={ArrowSquareOutIcon} onClick={() => window.open(`https://www.instagram.com/${account}/`, "_blank", "noopener,noreferrer")} />}
        </HeaderSlot>
      )}

      {!data.connected ? (
        <div className={styles.empty}>
          <EmptyState icon={InstagramLogoIcon} title="Conecte o Instagram da equipe" description="Com a conta conectada, as publicações aparecem aqui como no feed, com os comentários sem resposta de cada uma.">
            <Button href="/configuracoes/integracoes/canais" variant="outline" radius="md">
              Conectar o Instagram
            </Button>
          </EmptyState>
        </div>
      ) : (
        <div className={styles.feed}>
          {/* O cabeçalho da conta conectada, como o perfil dela no Instagram: a foto, o nome, os números, a bio e o
              site. Tudo vem da própria conta; o que a Meta não entrega simplesmente não aparece. */}
          <header className={styles.profile}>
            <ProfilePicture name={data.profile?.name || account} picture={data.profile?.picture ?? null} seed={account} size="xl" />
            <div className={styles.profileText}>
              <div className={styles.profileTop}>
                <Text as="h2" variant="title2" weight="semibold" truncate>
                  {account || "Instagram"}
                </Text>
              </div>
              {data.profile?.name && <p className={styles.profileName}>{data.profile.name}</p>}
              <dl className={styles.profileStats}>
                {data.profile?.posts != null && (
                  <div>
                    <dt>{data.profile.posts === 1 ? "publicação" : "publicações"}</dt>
                    <dd>{full.format(data.profile.posts)}</dd>
                  </div>
                )}
                {data.profile?.followers != null && (
                  <div>
                    <dt>{data.profile.followers === 1 ? "seguidor" : "seguidores"}</dt>
                    <dd>{full.format(data.profile.followers)}</dd>
                  </div>
                )}
                {data.profile?.following != null && (
                  <div>
                    <dt>seguindo</dt>
                    <dd>{full.format(data.profile.following)}</dd>
                  </div>
                )}
              </dl>
              {data.profile?.bio && <p className={styles.profileBio}>{data.profile.bio}</p>}
              {data.profile?.website && (
                <a className={styles.profileSite} href={data.profile.website} target="_blank" rel="noopener noreferrer">
                  <LinkIcon aria-hidden="true" />
                  {data.profile.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                </a>
              )}
            </div>
          </header>

          <div className={styles.tabs} role="group" aria-label="O que o feed mostra">
            <button type="button" className={styles.tab} aria-pressed={tab === "all"} onClick={() => setTab("all")}>
              <SquaresFourIcon aria-hidden="true" />
              Publicações
            </button>
            <button type="button" className={styles.tab} aria-pressed={tab === "reels"} onClick={() => setTab("reels")}>
              <PlayIcon aria-hidden="true" />
              Vídeos
            </button>
            <button type="button" className={styles.tab} aria-pressed={tab === "pending"} onClick={() => setTab("pending")}>
              <ArrowBendUpLeftIcon aria-hidden="true" />
              Sem resposta
              {pendingPosts > 0 && <span className={styles.tabCount}>{compact.format(pendingTotal)}</span>}
            </button>
          </div>

          {data.error && (
            <p className={styles.notice} role="status">
              {data.error}
            </p>
          )}

          {shown.length === 0 && !data.error ? (
            <div className={styles.empty}>
              <EmptyState
                icon={ChatCircleTextIcon}
                title={tab === "pending" ? "Nenhum comentário sem resposta" : tab === "reels" ? "Nenhum vídeo recente" : "Nenhuma publicação para mostrar"}
                description={tab === "pending" ? "Todas as publicações recentes estão respondidas." : tab === "reels" ? "Os reels e os vídeos da conta aparecem aqui." : "Quando a conta publicar ou entrar ao vivo, as publicações aparecem aqui."}
              />
            </div>
          ) : (
            <ul className={styles.grid} aria-label="Publicações">
              {shown.map((media) => {
                const unanswered = unansweredOf(media);
                const Glyph = kinds[media.kind].icon;
                return (
                  <li key={media.id}>
                    <button
                      type="button"
                      className={styles.tile}
                      aria-label={`${kinds[media.kind].label}: ${media.caption || "sem legenda"}. ${unanswered ? plural(unanswered, "comentário sem resposta", "comentários sem resposta") : "Sem pendência"}.`}
                      onClick={() => openPost(media.id)}
                    >
                      {media.image ? <Image src={media.image} alt="" fill unoptimized sizes="(max-width: 48rem) 50vw, 20rem" className={styles.tileImage} /> : <span className={styles.tileCaption}>{media.caption || kinds[media.kind].label}</span>}
                      {media.live ? (
                        <span className={styles.tileBadge} aria-hidden="true">
                          Ao vivo
                        </span>
                      ) : (
                        media.kind !== "image" && (
                          <span className={styles.tileKind} aria-hidden="true">
                            <Glyph weight="fill" />
                          </span>
                        )
                      )}
                      {/* O que espera resposta, num selo igual ao de Ao vivo, no canto oposto. */}
                      {unanswered != null && unanswered > 0 && (
                        <span className={styles.tileBadge} data-side="end" aria-hidden="true">
                          {compact.format(unanswered)} sem resposta
                        </span>
                      )}
                      <span className={styles.tileStats} aria-hidden="true">
                        {media.likes != null && (
                          <span>
                            <HeartIcon weight="fill" />
                            {compact.format(media.likes)}
                          </span>
                        )}
                        <span>
                          <ChatCircleTextIcon weight="fill" />
                          {compact.format(media.comments)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <Dialog open={opened !== null} onClose={closePost} label={opened ? `Publicação: ${opened.caption || kinds[opened.kind].label}` : "Publicação"} size="lg" surface="solid" className={styles.post}>
        {opened && (
          <div className={styles.postGrid}>
            <div className={styles.postMedia}>
              {opened.video ? (
                /* O vídeo é da própria conta e a Meta não entrega legenda dele. */
                // eslint-disable-next-line jsx-a11y/media-has-caption
                <video className={styles.postVideo} src={opened.video} poster={opened.image ?? undefined} controls playsInline preload="metadata" />
              ) : opened.image ? (
                <Image src={opened.image} alt={opened.caption ? `Imagem da publicação: ${opened.caption.slice(0, 120)}` : "Imagem da publicação"} fill unoptimized sizes="(max-width: 48rem) 100vw, 40rem" className={styles.postImage} />
              ) : (
                <span className={styles.postNoMedia}>{opened.live ? "Transmissão ao vivo" : "A Meta não entregou a imagem desta publicação."}</span>
              )}
            </div>

            <div className={styles.postSide}>
              <header className={styles.postHead}>
                <ProfilePicture name={data.profile?.name || account} picture={data.profile?.picture ?? null} seed={account} size="sm" />
                <div className={styles.postHeadText}>
                  <strong>{account || "Instagram"}</strong>
                  <span>{opened.live ? "Ao vivo agora" : kinds[opened.kind].label}</span>
                </div>
                {opened.permalink && (
                  <IconButton label="Abrir no Instagram" variant="ghost" size="sm" href={opened.permalink} target="_blank" rel="noopener noreferrer">
                    <ArrowSquareOutIcon />
                  </IconButton>
                )}
                <IconButton label="Fechar a publicação" variant="ghost" size="sm" onClick={closePost}>
                  <XIcon />
                </IconButton>
              </header>

              <div className={styles.postScroll}>
                {opened.caption && (
                  <div className={styles.entry}>
                    <ProfilePicture name={data.profile?.name || account} picture={data.profile?.picture ?? null} seed={account} size="sm" />
                    <div className={styles.entryBody}>
                      <p className={styles.entryText}>
                        <strong>{account}</strong> {opened.caption}
                      </p>
                      <div className={styles.entryMeta}>
                        <span>{ago(opened.at)}</span>
                      </div>
                    </div>
                  </div>
                )}

                {data.commentsError && arrived && (
                  <p className={styles.notice} role="status">
                    {data.commentsError}
                  </p>
                )}

                {!arrived ? (
                  <div className={styles.loadingComments} aria-busy="true" aria-label="Carregando os comentários">
                    {Array.from({ length: Math.min(Math.max(opened.comments, 1), 4) }, (_, index) => (
                      <div key={index} className={styles.entry}>
                        <Skeleton shape="circle" width="2rem" height="2rem" />
                        <div className={styles.entryBody}>
                          <Skeleton width="80%" />
                          <Skeleton width="40%" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : comments.length === 0 && !data.commentsError ? (
                  <p className={styles.noComments}>Sem comentários ainda.</p>
                ) : (
                  <ul className={styles.comments}>
                    {comments.map((comment) => {
                      const open = expanded.has(comment.id);
                      return (
                        <li key={comment.id} className={styles.entry} data-replying={reply?.comment.id === comment.id || undefined}>
                          <Avatar name={comment.username || "usuário"} seed={comment.username || comment.id} size="sm" />
                          <div className={styles.entryBody}>
                            <p className={styles.entryText} data-hidden={comment.hidden || undefined}>
                              <strong>{comment.username || "usuário"}</strong> {comment.text}
                            </p>
                            {/* A linha de baixo do comentário, na ordem do Instagram: o tempo, as curtidas e o Responder. O que é
                                só da casa vem depois: o direct, e o que ainda está sem resposta. */}
                            <div className={styles.entryMeta}>
                              <span>{ago(comment.at)}</span>
                              {comment.likes > 0 && <strong>{plural(comment.likes, "curtida", "curtidas")}</strong>}
                              <button type="button" className={styles.entryAction} onClick={() => start(comment, "public")}>
                                Responder
                              </button>
                              <button type="button" className={styles.entryAction} disabled={Boolean(comment.privateBlock)} title={comment.privateBlock ?? "Responder no direct de quem comentou"} onClick={() => start(comment, "private")}>
                                No direct
                              </button>
                              {!comment.answered && <span className={styles.pending}>Sem resposta</span>}
                              {comment.privateReplied && <span>Respondido no direct</span>}
                              {comment.hidden && <span>Oculto</span>}
                            </div>
                            {comment.replies.length > 0 && (
                              <>
                                <button type="button" className={styles.repliesToggle} aria-expanded={open} onClick={() => toggleReplies(comment.id)}>
                                  {open ? "Ocultar respostas" : `Ver respostas (${comment.replies.length})`}
                                </button>
                                {open && (
                                  <ul className={styles.replies}>
                                    {comment.replies.map((item) => (
                                      <li key={item.id} className={styles.entry}>
                                        {item.username === account ? (
                                          <ProfilePicture name={data.profile?.name || account} picture={data.profile?.picture ?? null} seed={account} size="xs" />
                                        ) : (
                                          <Avatar name={item.username || "usuário"} seed={item.username || item.id} size="xs" />
                                        )}
                                        <div className={styles.entryBody}>
                                          <p className={styles.entryText}>
                                            <strong>{item.username || "usuário"}</strong> {item.text}
                                          </p>
                                          <div className={styles.entryMeta}>
                                            <span>{ago(item.at)}</span>
                                          </div>
                                        </div>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <footer className={styles.postFoot}>
                <div className={styles.postStats}>
                  <strong>
                    {opened.likes != null ? `${plural(opened.likes, "curtida", "curtidas")}, ` : ""}
                    {plural(opened.comments, "comentário", "comentários")}
                  </strong>
                  <span>{ago(opened.at) === "agora" ? "agora" : `há ${ago(opened.at)}`}</span>
                </div>

                {reply?.mode === "private" && (
                  <div className={styles.replying}>
                    <span>
                      No direct de <strong>@{reply.comment.username}</strong>, só uma mensagem por comentário
                    </span>
                    <IconButton label="Cancelar a resposta privada" variant="ghost" size="sm" disabled={sending} onClick={() => setReply(null)}>
                      <XIcon />
                    </IconButton>
                  </div>
                )}

                {/* O campo do pé, como o do Instagram: uma linha, sem moldura, e o Postar em texto na ponta. */}
                <div className={styles.composer}>
                  <SmileyIcon aria-hidden="true" />
                  <textarea
                    ref={field}
                    className={styles.composerField}
                    rows={1}
                    value={message}
                    maxLength={reply?.mode === "private" ? 1000 : 2200}
                    placeholder={reply?.mode === "private" ? "Mensagem no direct..." : "Adicione um comentário..."}
                    aria-label={reply ? (reply.mode === "private" ? `Mensagem no direct de ${reply.comment.username}` : `Resposta a ${reply.comment.username}`) : "Comentário na publicação"}
                    disabled={!arrived}
                    onChange={(event) => {
                      setMessage(event.target.value);
                      /* Apagar tudo solta o comentário a que se respondia, como no Instagram. */
                      if (event.target.value === "" && reply?.mode === "public") setReply(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        void send();
                      }
                    }}
                  />
                  <button type="button" className={styles.postButton} disabled={!message.trim() || sending || !arrived} onClick={() => void send()}>
                    {sending ? "Enviando" : reply?.mode === "private" ? "Enviar" : "Postar"}
                  </button>
                </div>
              </footer>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

/* A foto da conta, quando a Meta a entrega; senão, o rosto gerado da casa. A foto vem da entrega de mídia da Meta,
   que o otimizador de imagens da casa não atende, então sai direta, sem passar por ele. */
function ProfilePicture({ name, picture, seed, size }: { name: string; picture: string | null; seed: string; size: "xs" | "sm" | "xl" }) {
  if (!picture) return <Avatar name={name || "Instagram"} seed={seed || "instagram"} size={size} />;
  return (
    <span className={styles.picture} data-size={size} role="img" aria-label={name || "Instagram"}>
      <Image src={picture} alt="" fill unoptimized sizes="8rem" />
    </span>
  );
}
