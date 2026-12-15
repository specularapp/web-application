"use client";

import { useEffect, useRef, useState } from "react";
import { FileAudioIcon, FileImageIcon, FilePdfIcon, FileTextIcon, FileVideoIcon, SparkleIcon, TableIcon, XIcon, type Icon } from "@/components/ui/icon";
import { HoverCard } from "@/components/ui/hover-card";
import styles from "./attachment-chips.module.css";

/* O tipo do anexo pela extensão e pelo tipo do arquivo, para a ficha levar o glifo e a cor dele. */
export type AttachmentKind = "pdf" | "image" | "video" | "audio" | "sheet" | "doc";

const kindGlyphs: Record<AttachmentKind, Icon> = { pdf: FilePdfIcon, image: FileImageIcon, video: FileVideoIcon, audio: FileAudioIcon, sheet: TableIcon, doc: FileTextIcon };
const kindLabels: Record<AttachmentKind, string> = { pdf: "PDF", image: "Imagem", video: "Vídeo", audio: "Áudio", sheet: "Planilha", doc: "Documento" };

const TEXT_EXTENSIONS = ["txt", "md", "csv", "tsv", "json", "xml", "html", "log", "yml", "yaml"];
const TEXT_LIMIT = 512 * 1024;

const extensionOf = (name: string) => (name.includes(".") ? (name.split(".").pop()?.toLowerCase() ?? "") : "");

export function attachmentKind(file: Pick<File, "name" | "type">): AttachmentKind {
  const extension = extensionOf(file.name);
  if (extension === "pdf") return "pdf";
  if (file.type.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "heic", "svg"].includes(extension)) return "image";
  if (file.type.startsWith("video/") || ["mp4", "mov", "webm", "m4v"].includes(extension)) return "video";
  if (file.type.startsWith("audio/") || ["mp3", "m4a", "ogg", "wav", "opus", "aac"].includes(extension)) return "audio";
  if (["xls", "xlsx", "csv", "ods"].includes(extension)) return "sheet";
  return "doc";
}

export function sizeOf(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}

/** O que a prévia mostra ao passar o ponteiro: o tipo, o tamanho e, quando o navegador consegue ler, o conteúdo. */
type Preview = { kind: AttachmentKind; extension: string; lines?: number; title?: string; body?: string[]; image?: string; dimensions?: string };

async function readPreview(file: File): Promise<Preview> {
  const extension = extensionOf(file.name);
  const kind = attachmentKind(file);
  const base: Preview = { kind, extension };
  if (kind === "image") {
    const image = URL.createObjectURL(file);
    const dimensions = await new Promise<string | undefined>((resolve) => {
      const probe = new Image();
      probe.onload = () => resolve(`${probe.naturalWidth}×${probe.naturalHeight}`);
      probe.onerror = () => resolve(undefined);
      probe.src = image;
    });
    return { ...base, image, dimensions };
  }
  if ((file.type.startsWith("text/") || TEXT_EXTENSIONS.includes(extension)) && file.size <= TEXT_LIMIT) {
    const text = await file.text().catch(() => "");
    const all = text.split(/\r?\n/);
    const filled = all.map((line) => line.trim()).filter(Boolean);
    return { ...base, lines: all.length, title: filled[0]?.slice(0, 90), body: filled.slice(1, 9) };
  }
  return base;
}

export type AttachmentChipsProps = {
  files: readonly File[];
  onRemove: (index: number) => void;
  label?: string;
  /** O que a prévia diz quando não consegue ler o arquivo aqui (PDF, vídeo, planilha). */
  unreadableNote?: string;
};

/**
 * Os anexos em fichas, no desenho do compositor da página do SpeculAI (2026-12-14, a pedido, levado às conversas):
 * uma linha que rola de lado, cada ficha com a miniatura da imagem ou o glifo do tipo na cor dele, o nome e o tirar,
 * e ao passar o ponteiro a prévia com o tipo, o tamanho e o conteúdo que o navegador consegue ler.
 */
export function AttachmentChips({ files, onRemove, label = "Arquivos anexados", unreadableNote = "O arquivo vai junto da mensagem." }: AttachmentChipsProps) {
  const [previews, setPreviews] = useState<ReadonlyMap<File, Preview>>(() => new Map());
  const urls = useRef(new Map<File, string>());
  const reading = useRef(new Set<File>());
  const mounted = useRef(true);
  const filesRef = useRef(files);

  useEffect(() => {
    for (const file of files) {
      if (reading.current.has(file) || previews.has(file)) continue;
      reading.current.add(file);
      void readPreview(file).then((preview) => {
        reading.current.delete(file);
        /* Fora da tela, ou já tirado da lista, a miniatura é solta na hora. */
        if (!mounted.current || !filesRef.current.includes(file)) {
          if (preview.image) URL.revokeObjectURL(preview.image);
          return;
        }
        if (preview.image) urls.current.set(file, preview.image);
        /* Só as prévias dos arquivos que seguem na lista: as dos que saíram ficam para trás. */
        setPreviews((current) => {
          const next = new Map<File, Preview>();
          for (const known of filesRef.current) {
            const kept = current.get(known);
            if (kept) next.set(known, kept);
          }
          next.set(file, preview);
          return next;
        });
      });
    }
    /* A miniatura é um endereço local do navegador: solto quando o arquivo sai da lista. */
    for (const [file, url] of urls.current) {
      if (!files.includes(file)) {
        URL.revokeObjectURL(url);
        urls.current.delete(file);
      }
    }
  }, [files, previews]);

  useEffect(() => {
    filesRef.current = files;
  });

  useEffect(() => {
    const held = urls.current;
    mounted.current = true;
    return () => {
      mounted.current = false;
      held.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  if (files.length === 0) return null;

  return (
    <ul className={styles.chips} aria-label={label}>
      {files.map((file, index) => {
        const preview = previews.get(file);
        const kind = preview?.kind ?? attachmentKind(file);
        return (
          <li key={`${file.name}-${file.size}-${file.lastModified}-${index}`} className={styles.chip}>
            <HoverCard inline variant="plain" width={350} height={320} gap={7} offsetX={-21} content={<AttachmentPreview file={file} preview={preview} kind={kind} unreadableNote={unreadableNote} />}>
              <span className={styles.chipInner}>
                <ChipGlyph kind={kind} image={preview?.image} />
                <span className={styles.chipName}>{file.name || "Arquivo"}</span>
              </span>
            </HoverCard>
            <button type="button" className={styles.chipRemove} aria-label={`Tirar ${file.name}`} onClick={() => onRemove(index)}>
              <XIcon aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ChipGlyph({ kind, image, small = false }: { kind: AttachmentKind; image?: string; small?: boolean }) {
  if (image)
    return (
      <span className={styles.chipThumb} data-small={small || undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" />
      </span>
    );
  const Glyph = kindGlyphs[kind];
  return <Glyph weight="duotone" aria-hidden="true" className={styles.chipGlyph} data-kind={kind} data-small={small || undefined} />;
}

function AttachmentPreview({ file, preview, kind, unreadableNote }: { file: File; preview?: Preview; kind: AttachmentKind; unreadableNote: string }) {
  return <AttachmentPreviewCard name={file.name} size={file.size} kind={kind} extension={preview?.extension} image={preview?.image} dimensions={preview?.dimensions} lines={preview?.lines} title={preview?.title} body={preview?.body} note={unreadableNote} />;
}

export type AttachmentPreviewCardProps = {
  name: string;
  /** Em bytes; zero quando não se sabe. */
  size: number;
  kind: AttachmentKind;
  extension?: string;
  image?: string;
  dimensions?: string;
  lines?: number;
  title?: string;
  body?: string[];
  /** O que a prévia diz quando não há conteúdo para mostrar. */
  note: string;
};

/**
 * A prévia do arquivo, no desenho da prévia do anexo da IA: o nome, a linha de tipo, tamanho e medidas em letra de
 * máquina, e o cartão de dentro com a imagem ou o conteúdo, que esmaece no pé. Serve às fichas dos anexos e à
 * citação de uma foto ou documento ao responder.
 */
export function AttachmentPreviewCard({ name, size, kind, extension, image, dimensions, lines, title, body, note }: AttachmentPreviewCardProps) {
  const type = extension || extensionOf(name) ? (extension || extensionOf(name)).toUpperCase() : kindLabels[kind];
  const facts = [type, size > 0 ? sizeOf(size) : null, lines ? `${lines} ${lines === 1 ? "linha" : "linhas"}` : null, dimensions ? `${dimensions} px` : null].filter(Boolean);
  return (
    <div className={styles.preview}>
      <p className={styles.previewName}>{name}</p>
      <p className={styles.previewMeta}>
        <ChipGlyph kind={kind} image={image} small />
        {facts.map((fact, index) => (
          <span key={index} className={styles.previewFact}>
            {fact}
          </span>
        ))}
      </p>
      <div className={styles.previewSheet}>
        <span className={styles.previewLabel}>
          <SparkleIcon aria-hidden="true" />
          <span>{image ? "Prévia da imagem" : title ? "Prévia do conteúdo" : kindLabels[kind]}</span>
        </span>
        {image ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={image} alt={`Prévia de ${name}`} className={styles.previewImage} />
        ) : title ? (
          <>
            <p className={styles.previewTitle}>{title}</p>
            {body?.map((line, index) => (
              <p key={index} className={styles.previewLine}>
                {line}
              </p>
            ))}
          </>
        ) : (
          <>
            <p className={styles.previewTitle}>{name.replace(/\.[^.]+$/, "")}</p>
            <p className={styles.previewLine}>{note}</p>
          </>
        )}
      </div>
    </div>
  );
}

/** A miniatura da imagem ou o glifo do tipo na cor dele, no tamanho da ficha. */
export function AttachmentGlyph({ kind, image }: { kind: AttachmentKind; image?: string }) {
  return <ChipGlyph kind={kind} image={image} />;
}
