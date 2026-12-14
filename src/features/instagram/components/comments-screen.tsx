"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatDistanceToNow, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { Topbar } from "@/components/layout/topbar";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ArrowClockwiseIcon, ArrowSquareOutIcon, ChatCircleTextIcon, ImageIcon, InstagramLogoIcon, LockSimpleIcon, PaperPlaneTiltIcon, PlayIcon, SquaresFourIcon, type Icon } from "@/components/ui/icon";
import { TextLink } from "@/components/ui/link";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import { callAction } from "@/lib/action";
import { privateReplyToCommentAction, replyToCommentAction } from "../actions";
import type { CommentsData, InstagramCommentItem, InstagramMediaItem } from "../types";
import styles from "./comments.module.css";

const kinds: Record<InstagramMediaItem["kind"], { label: string; icon: Icon }> = {
  image: { label: "Foto", icon: ImageIcon },
  video: { label: "Vídeo", icon: PlayIcon },
  reel: { label: "Reel", icon: PlayIcon },
  carousel: { label: "Carrossel", icon: SquaresFourIcon },
  live: { label: "Ao vivo", icon: PlayIcon },
};

const ago = (iso: string) => {
  try {
    return formatDistanceToNow(parseISO(iso), { addSuffix: true, locale: ptBR });
  } catch {
    return "";
  }
};

type Mode = "public" | "private";

/**
 * A tela de comentários do Instagram (2026-12-13): à esquerda as transmissões no ar e as publicações recentes da
 * conta; à direita os comentários da escolhida, buscados na Meta na hora (`GET /{ig-media-id}/comments`), com as
 * respostas já publicadas embaixo de cada um. Cada comentário tem duas respostas: a pública, que aparece embaixo
 * dele, e a privada, que vai no direct de quem comentou. A privada só sai uma vez por comentário, até sete dias
 * depois dele, e numa live só enquanto ela está no ar; quando não pode mais, o botão fica travado e diz por quê.
 *
 * A publicação escolhida mora no endereço (`?midia=`), então a troca é um link e o servidor busca de novo. Não há
 * imagem das publicações: a prévia da Meta mora num domínio que a política de conteúdo da casa não carrega.
 */
export function CommentsScreen({ data }: { data: CommentsData }) {
  const router = useRouter();
  const { toast } = useToast();
  const [refreshing, startRefresh] = useTransition();
  const [open, setOpen] = useState<{ id: string; mode: Mode } | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const selected = data.media.find((media) => media.id === data.selected) ?? null;
  const refresh = () => startRefresh(() => router.refresh());

  const start = (comment: InstagramCommentItem, mode: Mode) => {
    setOpen({ id: comment.id, mode });
    setMessage(mode === "public" ? `@${comment.username} ` : "");
  };

  const send = async (comment: InstagramCommentItem) => {
    if (!open || !selected) return;
    setSending(true);
    const result = await callAction(
      open.mode === "public"
        ? replyToCommentAction({ commentId: comment.id, message })
        : privateReplyToCommentAction({ commentId: comment.id, mediaId: selected.id, message, at: comment.at, live: selected.live }),
    );
    setSending(false);
    if (!result.ok) {
      toast({ title: open.mode === "public" ? "A resposta não foi publicada" : "A resposta privada não saiu", description: result.error, tone: "danger" });
      return;
    }
    toast({
      title: open.mode === "public" ? "Resposta publicada" : "Resposta privada enviada",
      description: open.mode === "public" ? `Aparece embaixo do comentário de @${comment.username}.` : `Foi para o direct de @${comment.username}. A conversa continua em Instagram.`,
      tone: "success",
    });
    setOpen(null);
    setMessage("");
    refresh();
  };

  return (
    <div className={styles.screen}>
      <Topbar title="Comentários do Instagram" />

      {!data.connected ? (
        <div className={styles.empty}>
          <EmptyState icon={InstagramLogoIcon} title="Conecte o Instagram da equipe" description="Com a conta conectada, os comentários das publicações e das lives aparecem aqui, com resposta pública e privada.">
            <Button href="/configuracoes/integracoes/canais" variant="outline" radius="md">
              Conectar o Instagram
            </Button>
          </EmptyState>
        </div>
      ) : (
        <div className={styles.board}>
          <aside className={styles.side} aria-label="Publicações">
            <div className={styles.sideHead}>
              <Text as="h2" variant="footnote" weight="semibold" tone="secondary">
                Publicações
              </Text>
              <Button variant="ghost" size="sm" radius="md" iconStart={<ArrowClockwiseIcon />} loading={refreshing} onClick={refresh}>
                Atualizar
              </Button>
            </div>

            {data.error && (
              <p className={styles.notice} role="status">
                {data.error}
              </p>
            )}

            {data.media.length === 0 && !data.error ? (
              <Text as="p" variant="footnote" tone="secondary" className={styles.sideEmpty}>
                A conta ainda não tem publicações.
              </Text>
            ) : (
              <ul className={styles.mediaList}>
                {data.media.map((media) => {
                  const kind = kinds[media.kind];
                  return (
                    <li key={media.id}>
                      <Link href={`/instagram/comentarios?midia=${media.id}` as Route} className={styles.media} aria-current={media.id === data.selected ? "true" : undefined} scroll={false}>
                        <span className={styles.mediaIcon} data-live={media.live ? "" : undefined} aria-hidden="true">
                          <kind.icon />
                        </span>
                        <span className={styles.mediaCopy}>
                          <span className={styles.mediaTitle}>{media.caption || (media.live ? "Transmissão ao vivo" : "Sem legenda")}</span>
                          <span className={styles.mediaMeta}>
                            {media.live ? <Badge tone="danger" size="sm">Ao vivo</Badge> : kind.label}
                            <span>{ago(media.at)}</span>
                            <span>
                              {media.comments} {media.comments === 1 ? "comentário" : "comentários"}
                            </span>
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          <section className={styles.thread} aria-label="Comentários">
            {!selected ? (
              <div className={styles.empty}>
                <EmptyState icon={ChatCircleTextIcon} title="Nenhuma publicação para mostrar" description="Quando a conta publicar ou entrar ao vivo, os comentários aparecem aqui." />
              </div>
            ) : (
              <>
                <header className={styles.threadHead}>
                  <div className={styles.threadTitle}>
                    <Text as="h2" variant="headline" weight="semibold" truncate>
                      {selected.caption || (selected.live ? "Transmissão ao vivo" : "Publicação sem legenda")}
                    </Text>
                    <Text as="p" variant="footnote" tone="secondary">
                      {selected.live ? "Ao vivo agora: a resposta privada só sai enquanto a transmissão está no ar." : `${kinds[selected.kind].label}, publicada ${ago(selected.at)}. A resposta privada vale até sete dias depois do comentário, uma por comentário.`}
                    </Text>
                  </div>
                  {selected.permalink && (
                    <TextLink href={selected.permalink as Route} target="_blank" rel="noopener noreferrer" className={styles.external}>
                      Abrir no Instagram <ArrowSquareOutIcon aria-hidden="true" />
                    </TextLink>
                  )}
                </header>

                {data.commentsError && (
                  <p className={styles.notice} role="status">
                    {data.commentsError}
                  </p>
                )}

                {data.comments.length === 0 && !data.commentsError ? (
                  <div className={styles.empty}>
                    <EmptyState icon={ChatCircleTextIcon} size="sm" title="Sem comentários ainda" description="Os comentários novos aparecem ao atualizar." />
                  </div>
                ) : (
                  <ul className={styles.comments}>
                    {data.comments.map((comment) => {
                      const active = open?.id === comment.id ? open.mode : null;
                      return (
                        <li key={comment.id} className={styles.comment}>
                          <div className={styles.commentHead}>
                            <strong>@{comment.username || "usuário"}</strong>
                            <span>{ago(comment.at)}</span>
                            {comment.privateReplied && (
                              <Badge tone="info" size="sm" icon={<LockSimpleIcon />}>
                                Resposta privada enviada
                              </Badge>
                            )}
                          </div>
                          <p className={styles.commentText}>{comment.text}</p>

                          {comment.replies.length > 0 && (
                            <ul className={styles.replies}>
                              {comment.replies.map((reply) => (
                                <li key={reply.id}>
                                  <strong>@{reply.username || "usuário"}</strong>
                                  <span>{reply.text}</span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {active ? (
                            <div className={styles.composer}>
                              <Textarea
                                rows={3}
                                size="sm"
                                value={message}
                                maxLength={active === "public" ? 2200 : 1000}
                                placeholder={active === "public" ? "A resposta aparece embaixo do comentário, para todos." : "A mensagem vai no direct de quem comentou."}
                                aria-label={active === "public" ? "Resposta pública" : "Resposta privada"}
                                onChange={(event) => setMessage(event.target.value)}
                              />
                              <div className={styles.composerFoot}>
                                <Text as="span" variant="caption1" tone="tertiary">
                                  {active === "public" ? "Resposta pública" : "Resposta privada, no direct. Só uma por comentário."}
                                </Text>
                                <span className={styles.composerActions}>
                                  <Button variant="ghost" size="sm" radius="md" disabled={sending} onClick={() => setOpen(null)}>
                                    Cancelar
                                  </Button>
                                  <Button size="sm" radius="md" iconStart={<PaperPlaneTiltIcon />} loading={sending} disabled={!message.trim()} onClick={() => void send(comment)}>
                                    {active === "public" ? "Publicar" : "Enviar"}
                                  </Button>
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className={styles.commentActions}>
                              <Button variant="outline" size="sm" radius="md" iconStart={<ChatCircleTextIcon />} onClick={() => start(comment, "public")}>
                                Responder
                              </Button>
                              <Button variant="outline" size="sm" radius="md" iconStart={<LockSimpleIcon />} disabled={Boolean(comment.privateBlock)} title={comment.privateBlock ?? undefined} onClick={() => start(comment, "private")}>
                                Resposta privada
                              </Button>
                              {comment.privateBlock && !comment.privateReplied && (
                                <Text as="span" variant="caption1" tone="tertiary">
                                  {comment.privateBlock}
                                </Text>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
