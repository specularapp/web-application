"use client";

import { ArrowBendUpLeftIcon, CameraIcon, FileTextIcon, MicrophoneIcon, XIcon } from "@/components/ui/icon";
import { AttachmentGlyph, AttachmentPreviewCard, attachmentKind, type AttachmentKind } from "@/components/ui/attachment-chips";
import { HoverCard } from "@/components/ui/hover-card";
import { usePlainText } from "../format";
import type { MessageQuote } from "../types";
import styles from "./reply-quote.module.css";

export type ReplyQuoteProps = {
  quote: MessageQuote;
  contactName: string;
  /** No campo, o X que desiste de responder. */
  onClose?: () => void;
};

/**
 * A citação de uma mensagem. Dentro do balão (o que foi respondido): a barra e o nome na cor de quem falou e o
 * conteúdo no jeito do tipo. No campo, ao responder: a ficha de papel na moldura do compositor.
 */
export function ReplyQuote({ quote, contactName, onClose }: ReplyQuoteProps) {
  const plain = usePlainText();
  const Glyph = quote.kind === "image" ? CameraIcon : quote.kind === "audio" ? MicrophoneIcon : quote.kind === "document" ? FileTextIcon : null;
  const fallback = quote.kind === "image" ? "Foto" : quote.kind === "audio" ? "Áudio" : quote.kind === "document" ? "Documento" : "";
  /* No campo (2026-12-14, a pedido: "está feio, tire esse border-left"): uma ficha de papel na moldura, como os
     anexos da IA, com o glifo de responder, para quem vai a resposta e o trecho numa linha. Sem fio lateral nem cor. */
  if (onClose) {
    const file = quote.attachment;
    const kind: AttachmentKind | null = quote.kind === "image" ? "image" : quote.kind === "audio" ? "audio" : quote.kind === "document" ? (file ? attachmentKind({ name: file.name, type: "" }) : "doc") : null;
    const line = quote.text || (file ? `${fallback} ${file.name}` : fallback);
    return (
      <span className={styles.chip} data-media={kind ? "" : undefined}>
        {kind ? (
          /* Respondendo uma foto ou um arquivo: a miniatura (ou o glifo do tipo) e, ao passar o ponteiro, a mesma
             prévia das fichas de anexo (2026-12-14, a pedido). */
          <HoverCard
            inline
            variant="plain"
            width={350}
            height={320}
            gap={7}
            offsetX={-12}
            content={
              <AttachmentPreviewCard
                name={file?.name ?? fallback}
                size={file?.size ?? 0}
                kind={kind}
                image={file?.url}
                note={kind === "image" ? "A foto do canal aparece aqui quando a caixa passar a baixar a mídia." : "O arquivo segue na conversa, acima."}
              />
            }
          >
            <span className={styles.chipMedia} data-kind={kind}>
              {file?.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={file.url} alt="" />
              ) : (
                <AttachmentGlyph kind={kind} />
              )}
            </span>
          </HoverCard>
        ) : (
          <ArrowBendUpLeftIcon className={styles.chipGlyph} aria-hidden="true" />
        )}
        <span className={styles.chipText}>
          <span className={styles.chipLabel}>{quote.author === "contact" ? `Respondendo a ${contactName.split(" ")[0]}` : "Respondendo à sua mensagem"}</span>
          <span className={styles.chipBody}>
            {Glyph && !kind && <Glyph aria-hidden="true" />}
            <span className={styles.chipLine}>{plain(line)}</span>
          </span>
        </span>
        <button type="button" className={styles.chipClose} aria-label="Cancelar a resposta" onClick={onClose}>
          <XIcon aria-hidden="true" />
        </button>
      </span>
    );
  }

  return (
    <span className={styles.quote} data-author={quote.author}>
      <span className={styles.copy}>
        <strong>{quote.author === "contact" ? contactName : "Você"}</strong>
        <span className={styles.body} data-kind={Glyph ? "media" : "text"}>
          {Glyph && <Glyph aria-hidden="true" />}
          {plain(quote.text || fallback)}
        </span>
      </span>
    </span>
  );
}
