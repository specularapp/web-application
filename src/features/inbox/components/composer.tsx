"use client";

import { ArrowUpIcon, CalculatorIcon, CalendarPlusIcon, ChatCircleTextIcon, ChatTextIcon, FilePlusIcon, FileTextIcon, ImageIcon, LightningIcon, LockSimpleIcon, MicrophoneIcon, SmileyIcon, StopIcon, WaveformIcon } from "@/components/ui/icon";
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { AttachmentChips } from "@/components/ui/attachment-chips";
import { Button } from "@/components/ui/button";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip } from "@/components/ui/tooltip";
import { LiveWave, clock, useVoiceRecorder } from "@/features/tasks/components/chat-audio";
import { localFileOf, releaseLocalFile } from "@/features/tasks/files";
import { rounded } from "@/lib/corners";
import { slugify } from "@/lib/utils/slug";
import { formatFull } from "../inbox";
import type { MessageQuote, QuickReply } from "../types";
import styles from "./composer.module.css";
import type { RichKind } from "@/features/channels/rich";
import { EmojiPanel } from "./emoji-panel";
import { richKindMeta } from "./rich-message-dialog";
import { ReplyQuote } from "./reply-quote";
import { useInboxChannel } from "../channels";


const FILE_KINDS = {
  midia: "image/*,video/*",
  documento: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip",
  audio: "audio/*",
} as const;

const MAX_FILES = 10;

/** O "/" no começo do campo, sem espaço depois: o atalho de resposta rápida que está sendo digitado. */
const SLASH = /^\/(\S*)$/;

export type ComposerProps = {
  contactName: string;
  /** A janela de 24 horas: fechada, só nota interna ou modelo aprovado. */
  open: boolean;
  closedAt: string | null;
  replyTo: MessageQuote | null;
  onCancelReply: () => void;
  /** O texto parado no campo desta conversa. */
  draft: string;
  onDraft: (text: string) => void;
  /** Já com o nome do contato no lugar de {nome}. */
  quickReplies: QuickReply[];
  onSend: (text: string, mode: "text" | "note", files: File[]) => void;
  /** Abre os modelos aprovados; o canal sem modelos (Instagram) não passa. */
  onOpenTemplates?: () => void;
  /** Abre a janela de respostas rápidas da equipe; sem ela o painel só lista. */
  onManageQuickReplies?: () => void;
  /** Abre a janela de agendar um compromisso com o contato, quando a caixa é a de verdade. */
  onSchedule?: () => void;
  /** Abre a janela de gerar um orçamento para o contato. */
  onQuote?: () => void;
  /** Os tipos além do texto que o canal manda (enquete, Pix, link, localização, contato) e quem abre a janela deles. */
  richKinds?: readonly RichKind[];
  onRich?: (kind: RichKind) => void;
  /**
   * Só a mensagem escrita, sem anexar, sem modelo e sem nota interna: é o campo da conversa de uma ficha, como
   * o chat do lead da pousada, em que o que sai é texto (2026-10-26).
   */
  textOnly?: boolean;
};

/**
 * O campo de escrever no pé da conversa, no desenho do compositor da IA: a moldura com as fichas dos anexos e o
 * cartão com o texto e a barra (anexar, mensagem ou nota interna, respostas rápidas, agendar, orçamento, emojis,
 * gravar áudio e enviar). Arrastar ou colar um arquivo anexa. O "/" abre as respostas rápidas, Enter envia e Shift + Enter quebra
 * a linha. Com a janela de 24 horas fechada, o aviso fica acima do campo, que segue aberto para nota interna.
 */
export function Composer({ contactName, open, closedAt, replyTo, onCancelReply, draft, onDraft, quickReplies, onSend, onOpenTemplates, onManageQuickReplies, onSchedule, onQuote, richKinds = [], onRich, textOnly = false }: ComposerProps) {
  const channel = useInboxChannel();
  const templates = channel.templates && onOpenTemplates ? onOpenTemplates : null;
  const [text, setText] = useState(draft);
  const [mode, setMode] = useState<"message" | "note">("message");
  const [panel, setPanel] = useState<"quick" | "emoji" | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(0);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const tray = useRef<HTMLDivElement>(null);


  const note = mode === "note" || !open;
  const slash = SLASH.exec(text);
  const showQuick = panel === "quick" || (Boolean(slash) && !dismissed);
  const term = slugify(slash?.[1] ?? "", 40);
  const matches = quickReplies.filter((reply) => !term || reply.shortcut.startsWith(term) || slugify(reply.title, 80).includes(term));
  const highlighted = matches[Math.min(active, matches.length - 1)] ?? null;

  const change = (next: string) => {
    setText(next);
    setActive(0);
    setDismissed(false);
    onDraft(next);
  };

  const focusField = () => window.requestAnimationFrame(() => field.current?.focus());

  const applyReply = (reply: QuickReply) => {
    change(reply.text);
    setPanel(null);
    focusField();
  };

  const insert = (value: string) => {
    const element = field.current;
    const start = element?.selectionStart ?? text.length;
    const end = element?.selectionEnd ?? text.length;
    change(text.slice(0, start) + value + text.slice(end));
    window.requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + value.length, start + value.length);
    });
  };

  const addFiles = (chosen: readonly File[]) => {
    if (chosen.length === 0) return;
    setFiles((current) => [...current, ...chosen].slice(0, MAX_FILES));
    focusField();
  };

  /* O áudio gravado vira arquivo da mensagem, como um áudio escolhido do computador (2026-12-14, o microfone da IA). */
  const recorder = useVoiceRecorder((audio) => {
    const blob = localFileOf(audio.url);
    releaseLocalFile(audio.url);
    if (!blob) return;
    const extension = blob.type.includes("ogg") ? "ogg" : blob.type.includes("mp4") ? "m4a" : "webm";
    addFiles([new File([blob], `audio-${Math.max(1, Math.round(audio.seconds))}s.${extension}`, { type: blob.type || "audio/webm" })]);
  });

  /* Colar uma imagem no campo anexa, como na IA; em nota interna não há anexo. */
  const paste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = Array.from(event.clipboardData.files);
    if (pasted.length === 0 || note || textOnly) return;
    event.preventDefault();
    addFiles(pasted);
  };

  /* Arrastar arquivos para o campo também anexa: a moldura fica tracejada enquanto pode soltar. */
  const adding = useRef(addFiles);
  useEffect(() => {
    adding.current = addFiles;
  });
  const accepting = !note && !textOnly;
  useEffect(() => {
    const target = tray.current;
    if (!target || !accepting) return;
    const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");
    const over = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setDragging(true);
    };
    const leave = (event: DragEvent) => {
      if (!target.contains(event.relatedTarget as Node | null)) setDragging(false);
    };
    const drop = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setDragging(false);
      adding.current(Array.from(event.dataTransfer?.files ?? []));
    };
    target.addEventListener("dragover", over);
    target.addEventListener("dragleave", leave);
    target.addEventListener("drop", drop);
    return () => {
      target.removeEventListener("dragover", over);
      target.removeEventListener("dragleave", leave);
      target.removeEventListener("drop", drop);
    };
  }, [accepting]);

  /* A nota interna não leva anexo: pronto para sair é ter texto, ou arquivo quando é mensagem. */
  const ready = text.trim().length > 0 || (!note && files.length > 0);

  const send = () => {
    if (!ready) return;
    onSend(text.trim(), note ? "note" : "text", note ? [] : files);
    change("");
    setFiles([]);
    setPanel(null);
  };

  const pick = (kind: keyof typeof FILE_KINDS) => {
    if (!picker.current) return;
    picker.current.accept = FILE_KINDS[kind];
    picker.current.click();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (showQuick && matches.length > 0) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const delta = event.key === "ArrowDown" ? 1 : -1;
        setActive((current) => (current + delta + matches.length) % matches.length);
        return;
      }
      if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") {
        event.preventDefault();
        if (highlighted) applyReply(highlighted);
        return;
      }
    }
    if (event.key === "Escape" && (showQuick || panel)) {
      event.preventDefault();
      setPanel(null);
      setDismissed(true);
      return;
    }
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };

  const attachSections: DropdownSection[] = [
    ...(!note
      ? [
          {
            id: "arquivos",
            label: "Do computador",
            items: [
              { id: "midia", label: "Foto ou vídeo", icon: ImageIcon, onSelect: () => pick("midia") },
              { id: "documento", label: "Documento", icon: FileTextIcon, onSelect: () => pick("documento") },
              { id: "audio", label: "Áudio", icon: WaveformIcon, onSelect: () => pick("audio") },
            ],
          },
        ]
      : []),
    ...(!note && onRich && richKinds.length > 0
      ? [{ id: "mensagens", label: "Mensagem", items: richKinds.map((kind) => ({ id: kind, label: richKindMeta[kind].label, icon: richKindMeta[kind].icon, onSelect: () => onRich(kind) })) }]
      : []),
    ...(templates ? [{ id: "modelos", label: channel.name, items: [{ id: "modelo", label: "Modelo aprovado", icon: ChatTextIcon, onSelect: templates }] }] : []),
  ];

  return (
    <div className={styles.composer}>


      <input
        ref={picker}
        type="file"
        multiple
        hidden
        aria-label="Escolher arquivos"
        onChange={(event) => {
          addFiles(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />

      {/* A janela fechada no mesmo desenho do campo, a moldura e o cartão de papel (2026-12-18, a pedido: "ajuste a
          interface de enviar modelo para ficar no padrão do input"), dizendo quando foi a última mensagem do contato,
          que é o que fecha a janela. */}
      {!open && (
        <div className={styles.tray} {...rounded("2xl")}>
          <div className={styles.closedSheet}>
            <LockSimpleIcon weight="fill" aria-hidden="true" />
            <p>
              <strong>Janela de 24 horas fechada</strong>
              <span>
                {closedAt ? `A última mensagem de ${contactName} foi em ${formatFull(new Date(Date.parse(closedAt) - 86_400_000).toISOString())}. ` : ""}
                {channel.closedHint(contactName)}
              </span>
            </p>
            {templates && (
              <Button size="sm" variant="outline" radius="md" onClick={templates}>
                Enviar modelo
              </Button>
            )}
          </div>
        </div>
      )}

      {/* O desenho do compositor da página do SpeculAI (2026-12-14, a pedido: "pegue o padrão e estilo dos anexos e
          tudo mais da IA e adapte minimalista"): a moldura cinza com as fichas dos anexos e, dentro, o cartão de papel
          com a resposta citada, o campo e a barra de botões quadrados. */}
      <div ref={tray} className={styles.tray} data-dragging={dragging || undefined} {...rounded("2xl")}>
        {/* Respostas rápidas e emojis dentro da moldura, no mesmo fundo do campo (2026-12-14, a pedido: "faça o bg do
            input se comunicar com o emoji e resposta rápida para se fundir"): o campo cresce para cima e é uma peça só. */}
          {showQuick && (
            <section className={styles.quick} aria-label="Respostas rápidas">
              <div className={styles.quickList}>
                <span className={styles.panelTitle}>Respostas rápidas {slash ? <Kbd>/{slash[1]}</Kbd> : null}</span>
                {matches.length === 0 ? (
                  <p className={styles.panelEmpty}>Nenhuma resposta com esse atalho.</p>
                ) : (
                  matches.map((reply, index) => (
                    <button key={reply.id} type="button" className={styles.quickItem} data-active={reply === highlighted || undefined} onPointerEnter={() => setActive(index)} onClick={() => applyReply(reply)}>
                      <span>{reply.title}</span>
                      <Kbd>/{reply.shortcut}</Kbd>
                    </button>
                  ))
                )}
                {onManageQuickReplies && (
                  <button
                    type="button"
                    className={styles.quickItem}
                    onClick={() => {
                      setPanel(null);
                      setDismissed(true);
                      onManageQuickReplies();
                    }}
                  >
                    <span>Gerenciar respostas</span>
                  </button>
                )}
              </div>
              <div className={styles.quickPreview} aria-live="polite">
                {highlighted ? (
                  <>
                    <span className={styles.panelTitle}>Vai ficar assim</span>
                    <p>{highlighted.text}</p>
                    <span className={styles.quickKeys}>
                      <span>
                        <Kbd>↑</Kbd> <Kbd>↓</Kbd> escolher
                      </span>
                      <span>
                        <Kbd>Enter</Kbd> usar
                      </span>
                      <span>
                        <Kbd>Esc</Kbd> fechar
                      </span>
                    </span>
                  </>
                ) : (
                  <p className={styles.panelEmpty}>Escolha uma resposta para ver o texto.</p>
                )}
              </div>
            </section>
          )}
          {panel === "emoji" && (
            <section className={styles.emojiPanel} aria-label="Emojis">
              <EmojiPanel onPick={insert} onClose={() => {
                setPanel(null);
                focusField();
              }} />
            </section>
          )}
        {!note && <AttachmentChips files={files} label="Arquivos para enviar" unreadableNote={`O arquivo vai junto da mensagem para ${contactName}.`} onRemove={(index) => setFiles((current) => current.filter((_, position) => position !== index))} />}

        {replyTo && <ReplyQuote quote={replyTo} contactName={contactName} onClose={onCancelReply} />}

        <div className={styles.sheet} data-note={note || undefined} {...rounded("xl")}>

          {recorder.recording && (
            <div className={styles.recording} role="status">
              <LiveWave level={recorder.level} />
              <span className={styles.recordingTime}>{clock(recorder.seconds)}</span>
              <span className={styles.recordingLabel}>Gravando áudio</span>
            </div>
          )}

          <textarea
            ref={field}
            rows={1}
            value={text}
            className={styles.field}
            placeholder={note ? "Nota interna: só a equipe vê" : `Mensagem para ${contactName}`}
            aria-label={note ? "Nota interna" : `Mensagem para ${contactName}`}
            onChange={(event) => change(event.target.value)}
            onKeyDown={onKeyDown}
            onPaste={paste}
          />

          <div className={styles.toolbar}>
            {!textOnly && (!note || templates) && (
              <DropdownMenu
                label="Anexar"
                triggerLabel={note ? "Enviar modelo aprovado" : "Anexar foto, documento e mais"}
                searchable={false}
                sections={attachSections}
                triggerContent={
                  <span className={styles.square} {...rounded("lg")}>
                    <FilePlusIcon aria-hidden="true" />
                  </span>
                }
              />
            )}

            {/* Mensagem ou nota interna, no grupo dos modos da IA: o escolhido em papel. */}
            {!textOnly && (
              <div className={styles.group} role="group" aria-label="Tipo do que vai sair" {...rounded("lg")}>
                <Tooltip content={open ? "Mensagem para o contato" : "Fora da janela de 24 horas, só nota interna"}>
                  <button
                    type="button"
                    className={styles.groupButton}
                    aria-pressed={!note}
                    aria-label="Mensagem para o contato"
                    disabled={!open}
                    onClick={() => {
                      setMode("message");
                      focusField();
                    }}
                    {...rounded("md")}
                  >
                    <ChatCircleTextIcon weight={!note ? "duotone" : "regular"} aria-hidden="true" />
                  </button>
                </Tooltip>
                <Tooltip content="Nota interna: só a equipe vê">
                  <button
                    type="button"
                    className={styles.groupButton}
                    aria-pressed={note}
                    aria-label="Nota interna"
                    onClick={() => {
                      setMode("note");
                      focusField();
                    }}
                    {...rounded("md")}
                  >
                    <LockSimpleIcon weight={note ? "duotone" : "regular"} aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>
            )}

            {/* As funções da conversa num grupo só: respostas rápidas, agendar, orçamento e emojis, na tinta do texto. As
                cores por função foram testadas e saíram (2026-12-14, a pedido: "deixe a cor preta que estava antes"). */}
            <div className={styles.group} role="group" aria-label="Funções da conversa" {...rounded("lg")}>
              <Tooltip content="Respostas rápidas, ou / no campo">
                <button type="button" className={styles.groupButton} aria-pressed={showQuick} aria-label="Respostas rápidas" onClick={() => setPanel((current) => (current === "quick" || showQuick ? null : "quick"))} {...rounded("md")}>
                  <LightningIcon weight={showQuick ? "duotone" : "regular"} aria-hidden="true" />
                </button>
              </Tooltip>
              {onSchedule && (
                <Tooltip content="Agendar compromisso com o contato">
                  <button type="button" className={styles.groupButton} aria-label="Agendar compromisso" onClick={onSchedule} {...rounded("md")}>
                    <CalendarPlusIcon aria-hidden="true" />
                  </button>
                </Tooltip>
              )}
              {onQuote && (
                <Tooltip content="Gerar orçamento para o contato">
                  <button type="button" className={styles.groupButton} aria-label="Gerar orçamento" onClick={onQuote} {...rounded("md")}>
                    <CalculatorIcon aria-hidden="true" />
                  </button>
                </Tooltip>
              )}
              <span className={styles.wideOnly}>
                <Tooltip content="Emojis">
                  <button type="button" className={styles.groupButton} aria-pressed={panel === "emoji"} aria-label="Emojis" onClick={() => setPanel((current) => (current === "emoji" ? null : "emoji"))} {...rounded("md")}>
                    <SmileyIcon weight={panel === "emoji" ? "duotone" : "regular"} aria-hidden="true" />
                  </button>
                </Tooltip>
              </span>
            </div>

            <span className={styles.end}>
              <span className={styles.hint} aria-hidden="true">
                <Kbd>Enter</Kbd> {note ? "salva" : "envia"}
              </span>
              {!textOnly && !note && (
                <Tooltip content={recorder.recording ? "Encerrar a gravação" : "Gravar áudio"}>
                  <button
                    type="button"
                    className={styles.square}
                    data-recording={recorder.recording || undefined}
                    aria-label={recorder.recording ? "Encerrar a gravação" : "Gravar áudio"}
                    aria-pressed={recorder.recording}
                    onClick={() => (recorder.recording ? recorder.stop() : void recorder.start())}
                    {...rounded("lg")}
                  >
                    {recorder.recording ? <StopIcon weight="fill" aria-hidden="true" /> : <MicrophoneIcon aria-hidden="true" />}
                  </button>
                </Tooltip>
              )}
              <button
                type="button"
                className={styles.square}
                data-tone={ready ? "primary" : undefined}
                aria-label={note ? "Salvar nota" : "Enviar"}
                disabled={!ready}
                onClick={send}
                {...rounded("lg")}
              >
                <ArrowUpIcon aria-hidden="true" />
              </button>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
