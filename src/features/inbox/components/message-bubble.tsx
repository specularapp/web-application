"use client";

import { ArrowBendUpLeftIcon, CopyIcon, DotsThreeIcon, FileTextIcon, ImageIcon, LockSimpleIcon, PauseIcon, PencilSimpleIcon, PlayIcon, TrashIcon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { memo, useEffect, useState, type CSSProperties } from "react";
import { MessageText } from "../format";
import { documentType, formatDuration, formatSize, formatTime } from "../inbox";
import { QUICK_REACTIONS, type InboxMessage } from "../types";
import { DeliveryMark } from "./delivery-mark";
import { PixMessageCard } from "./pix-message-card";
import { ReplyQuote } from "./reply-quote";
import styles from "./thread.module.css";

/* A foto minúscula de quem escreveu, na frente do nome no balão. */
const faceSize = { "--avatar-size": "0.875rem" } as CSSProperties;

/** As barras da onda, estáveis pela mensagem, para não mudarem a cada desenho. */
const bars = (id: string) => Array.from({ length: 28 }, (_, index) => 0.3 + (((id.charCodeAt(index % id.length) * (index + 7)) % 17) / 17) * 0.7);

/** O áudio no desenho do WhatsApp: tocar, a onda que acende conforme anda e a duração. */
function AudioPlayer({ id, seconds = 0 }: { id: string; seconds?: number }) {
  const [playing, setPlaying] = useState(false);
  const [heard, setHeard] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setHeard((current) => {
        const next = current + 0.25;
        if (next < seconds) return next;
        setPlaying(false);
        return 0;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [playing, seconds]);

  const share = seconds > 0 ? heard / seconds : 0;
  const levels = bars(id);
  return (
    <span className={styles.audio}>
      <button type="button" className={styles.play} aria-label={playing ? "Pausar o áudio" : "Ouvir o áudio"} aria-pressed={playing} onClick={() => setPlaying((value) => !value)}>
        {playing ? <PauseIcon weight="fill" /> : <PlayIcon weight="fill" />}
      </button>
      <span className={styles.wave} aria-hidden="true">
        {levels.map((level, index) => (
          <i key={index} data-played={(index + 1) / levels.length <= share || undefined} style={{ "--level": level } as CSSProperties} />
        ))}
      </span>
      <small>{formatDuration(playing || heard > 0 ? heard : seconds)}</small>
    </span>
  );
}

export type MessageBubbleProps = {
  message: InboxMessage;
  /** A primeira de um bloco do mesmo autor: leva o rabinho e o nome. */
  first: boolean;
  contactName: string;
  onReply: (message: InboxMessage) => void;
  onRetry: (message: InboxMessage) => void;
  /** Reagir à mensagem do contato, ou tirar a reação (o mesmo emoji de novo). Sem ele, a barra não oferece reação. */
  onReact?: (message: InboxMessage, emoji: string) => void;
  /** Copiar o texto, editar a nota e apagar do Specular, pelo menu de mais opções. */
  onAction?: (message: InboxMessage, action: "copy" | "edit" | "delete") => void;
  /** Quem está na tela, para oferecer editar só a nota que a pessoa escreveu. */
  meName?: string;
  /** A foto de quem escreveu, achada pelo nome na equipe; sem ela, as iniciais. */
  authorAvatarUrl?: string | null;
};

/**
 * Um balão da conversa. O contato fala à esquerda; a equipe e os modelos saem à direita, cada um no seu tom. A nota
 * interna é amarela, com cadeado, e só a equipe vê. A hora e os ticks moram na última linha; a que falhou diz isso em
 * texto, com o "Tentar de novo".
 */
export const MessageBubble = memo(function MessageBubble({ message, first, contactName, onReply, onRetry, onReact, onAction, meName, authorAvatarUrl }: MessageBubbleProps) {
  if (message.author === "system") {
    return (
      <div className={styles.system}>
        <span>{message.text}</span>
      </div>
    );
  }

  const out = message.author !== "contact";
  const tone = message.kind === "note" ? "note" : message.kind === "template" ? "template" : message.author;
  const pending = out && message.status === "sending";
  /* O modelo aprovado e a mensagem além do texto (enquete, Pix, link) mostram os botões embaixo do balão. */
  /* O Pix vira o cartão verde do WhatsApp (do ERP da Leange, 2026-12-14), com o código no detalhe. */
  const pix = message.template?.rich === "pix" && typeof message.template.amount === "number" ? { amount: message.template.amount, code: message.template.code } : null;
  const shaped = message.kind === "template" || Boolean(message.template?.rich);
  const buttons = shaped && !pix ? (message.template?.buttons ?? []) : [];
  const media = message.kind === "image";
  const reactions = message.reactions ?? [];
  const mine = reactions.find((reaction) => reaction.from === "agent")?.emoji;
  /* A mensagem que ainda está só na tela (a enviar, a falha local) não tem o que reagir nem apagar. */
  const settled = !message.id.startsWith("local-") && message.status !== "sending";
  const reactable = Boolean(onReact) && message.author === "contact" && settled;
  const menu: DropdownSection[] = [
    {
      id: "acoes",
      items: [
        ...(message.kind !== "note" ? [{ id: "responder", label: "Responder", icon: ArrowBendUpLeftIcon, onSelect: () => onReply(message) }] : []),
        ...(message.text ? [{ id: "copiar", label: "Copiar texto", icon: CopyIcon, onSelect: () => onAction?.(message, "copy") }] : []),
        ...(message.kind === "note" && meName && message.authorName === meName ? [{ id: "editar", label: "Editar nota", icon: PencilSimpleIcon, onSelect: () => onAction?.(message, "edit") }] : []),
      ],
    },
    ...(onAction && settled
      ? [{ id: "perigo", items: [{ id: "apagar", label: message.kind === "note" ? "Apagar nota" : "Apagar do Specular", icon: TrashIcon, tone: "danger" as const, onSelect: () => onAction(message, "delete") }] }]
      : []),
  ];

  return (
    <div className={styles.row} data-out={out || undefined} data-first={first || undefined}>
      <div className={buttons.length > 0 ? styles.templateStack : styles.passThrough}>
        <div className={styles.bubble} data-tone={tone} data-first={first || undefined} data-media={media || undefined} data-reacted={reactions.length > 0 || undefined} data-pix={pix ? "" : undefined} data-pending={pending || undefined} aria-busy={pending || undefined}>
          {first && out && (
            <span className={styles.bubbleAuthor}>
              {message.kind !== "template" && message.authorName && <Avatar name={message.authorName} src={authorAvatarUrl ?? undefined} seed={message.authorName} size="xs" className={styles.authorFace} style={faceSize} />}
              {message.kind === "note" ? (
                <>
                  <LockSimpleIcon weight="fill" aria-hidden="true" /> Nota interna de {message.authorName}
                </>
              ) : message.kind === "template" ? (
                `Modelo ${message.authorName ?? ""}`.trim()
              ) : (
                message.authorName
              )}
            </span>
          )}

          {message.replyTo && <ReplyQuote quote={message.replyTo} contactName={contactName} />}

          {media && (
            message.attachment?.url ? (
              /* A foto enviada desta tela, que existe neste navegador; a que vem do canal segue no espaço reservado. */
              // eslint-disable-next-line @next/next/no-img-element
              <img className={styles.photo} src={message.attachment.url} alt={`Foto ${message.attachment.name}`} />
            ) : (
              <span className={styles.image} role="img" aria-label={message.attachment?.name ? `Foto ${message.attachment.name}` : "Foto"}>
                <ImageIcon aria-hidden="true" />
                {message.attachment && <small>{message.attachment.name}</small>}
              </span>
            )
          )}

          {message.kind === "audio" && <AudioPlayer id={message.id} seconds={message.attachment?.duration} />}

          {message.kind === "document" && message.attachment && (
            <span className={styles.document}>
              <FileTextIcon weight="duotone" aria-hidden="true" />
              <span>
                <strong>{message.attachment.name}</strong>
                <small>
                  {documentType(message.attachment.name)}, {formatSize(message.attachment.size)}
                </small>
              </span>
            </span>
          )}

          {message.kind === "template" && message.template?.header && <strong className={styles.templateHeader}>{message.template.header}</strong>}

          {pix && <PixMessageCard amount={pix.amount} code={pix.code} time={formatTime(message.at)} ticks={out && message.status ? <DeliveryMark status={message.status} /> : undefined} />}

          {message.text && !pix && (
            <p className={styles.text}>
              <MessageText text={message.text} />
              {!message.template?.footer && <span className={styles.spacer} data-out={out || undefined} aria-hidden="true" />}
            </p>
          )}

          {shaped && !pix && message.template?.footer && (
            <small className={styles.templateFooter}>
              {message.template.footer}
              <span className={styles.spacer} data-out={out || undefined} aria-hidden="true" />
            </small>
          )}

          {!pix && (
          <span className={styles.meta} data-overlay={media && !message.text ? "" : undefined}>
            <time dateTime={message.at}>{formatTime(message.at)}</time>
            {out && message.status && <DeliveryMark status={message.status} />}
          </span>
          )}

          {/* A barra da mensagem ao passar o ponteiro, como no WhatsApp e no ERP da Milena Kerbage (2026-12-14): as
              reações rápidas nas mensagens do contato, o responder e o menu de mais opções. */}
          <span className={styles.hoverBar} role="toolbar" aria-label="Ações da mensagem">
            {reactable &&
              QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={styles.hoverEmoji}
                  data-on={mine === emoji || undefined}
                  aria-pressed={mine === emoji}
                  aria-label={mine === emoji ? `Tirar a reação ${emoji}` : `Reagir com ${emoji}`}
                  onClick={() => onReact?.(message, emoji)}
                >
                  {emoji}
                </button>
              ))}
            {reactable && <span className={styles.hoverSeparator} aria-hidden="true" />}
            {message.kind !== "note" && (
              <button type="button" className={styles.hoverIcon} aria-label="Responder" onClick={() => onReply(message)}>
                <ArrowBendUpLeftIcon />
              </button>
            )}
            <DropdownMenu
              label="Mais opções da mensagem"
              triggerLabel="Mais opções da mensagem"
              searchable={false}
              sections={menu}
              triggerContent={
                <span className={styles.hoverIcon}>
                  <DotsThreeIcon weight="bold" />
                </span>
              }
            />
          </span>

          {reactions.length > 0 && (
            <span className={styles.reactions} title={reactions.map((reaction) => `${reaction.emoji} ${reaction.from === "contact" ? contactName : (reaction.by ?? "Equipe")}`).join(", ")} aria-label="Reações">
              {[...new Set(reactions.map((reaction) => reaction.emoji))].join("")}
              {reactions.length > 1 && <small>{reactions.length}</small>}
            </span>
          )}
        </div>

        {buttons.length > 0 && (
          <div className={styles.templateButtons}>
            {buttons.map((text) => (
              <span key={text}>
                <ArrowBendUpLeftIcon aria-hidden="true" /> {text}
              </span>
            ))}
          </div>
        )}
      </div>

      {message.status === "failed" && (
        <span className={styles.failedLine} role="status">
          Não entregue.{" "}
          <button type="button" onClick={() => onRetry(message)}>
            Tentar de novo
          </button>
        </span>
      )}
    </div>
  );
});
