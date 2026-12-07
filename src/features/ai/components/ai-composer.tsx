"use client";

import {
  AddressBookIcon,
  BooksIcon,
  BrainIcon,
  BriefcaseIcon,
  CaretDownIcon,
  CurrencyCircleDollarIcon,
  FileImageIcon,
  FilePdfIcon,
  FilePlusIcon,
  FileTextIcon,
  FunnelIcon,
  LightningIcon,
  ListChecksIcon,
  MicrophoneIcon,
  PaperclipIcon,
  ArrowUpIcon,
  PlusIcon,
  ReceiptIcon,
  SignatureIcon,
  SparkleIcon,
  StopIcon,
  TableIcon,
  XIcon,
  type Icon,
} from "@/components/ui/icon";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type RefObject,
} from "react";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { HoverCard } from "@/components/ui/hover-card";
import { IconButton } from "@/components/ui/icon-button";
import { Text } from "@/components/ui/text";
import { Tooltip } from "@/components/ui/tooltip";
import { AudioBubble, LiveWave, VoiceButton, clock, useVoiceRecorder } from "@/features/tasks/components/chat-audio";
import { acceptAny, sizeLabel } from "@/features/tasks/files";
import { rounded, roundedAuto } from "@/lib/corners";
import { aiModel, aiModels, defaultAiModel, type AiModelId } from "../models";
import { aiScopeIds, aiScopeLabel, aiScopeLabels, defaultAiScope, type AiScopeId } from "../scope";
import { aiRemaining, type AiAttachment, type AiUsage, type AiVoice } from "../summary";
import styles from "./ai-composer.module.css";
import { AiMark } from "./ai-mark";

/* O glifo de cada fonte mora aqui, e não em `scope.ts`: aquele arquivo é lido pelo zod do servidor, e um mapa
   de ícones ali arrastava a biblioteca inteira para a rota. */
const scopeGlyphs: Record<AiScopeId, Icon> = {
  crm: FunnelIcon,
  orcamentos: ReceiptIcon,
  contratos: SignatureIcon,
  clientes: AddressBookIcon,
  projetos: BriefcaseIcon,
  tarefas: ListChecksIcon,
  financeiro: CurrencyCircleDollarIcon,
};

const scopeSources = aiScopeIds.map((id) => ({ id, label: aiScopeLabels[id], icon: scopeGlyphs[id] }));

const modelIcons: Record<AiModelId, Icon> = { fast: LightningIcon, deep: BrainIcon };

/* O tipo do anexo pela extensão, para a ficha da página levar o glifo e a cor dele, como no anexo de referência. */
type FileKind = "pdf" | "image" | "sheet" | "doc";

const kindGlyphs: Record<FileKind, Icon> = { pdf: FilePdfIcon, image: FileImageIcon, sheet: TableIcon, doc: FileTextIcon };

/** O que a prévia da ficha mostra ao passar o ponteiro: o tipo, o tamanho e, quando o navegador consegue ler, o
    conteúdo (as linhas de um arquivo de texto, a miniatura de uma imagem). PDF e planilha não se leem aqui: a prévia
    diz que o SpeculAI lê o arquivo ao enviar, em vez de inventar um resumo. */
type FilePreview = {
  kind: FileKind;
  extension: string;
  size: string;
  lines?: number;
  title?: string;
  body?: string[];
  image?: string;
  dimensions?: string;
};

const TEXT_EXTENSIONS = ["txt", "md", "csv", "tsv", "json", "xml", "html", "log", "yml", "yaml"];
const TEXT_LIMIT = 512 * 1024;

const extensionOf = (name: string) => (name.includes(".") ? (name.split(".").pop()?.toLowerCase() ?? "") : "");

async function readPreview(file: File, size: string): Promise<FilePreview> {
  const extension = extensionOf(file.name);
  const kind = fileKind(file.name);
  const base: FilePreview = { kind, extension, size };
  if (kind === "image" || file.type.startsWith("image/")) {
    const image = URL.createObjectURL(file);
    const dimensions = await new Promise<string | undefined>((resolve) => {
      const probe = new Image();
      probe.onload = () => resolve(`${probe.naturalWidth}×${probe.naturalHeight}`);
      probe.onerror = () => resolve(undefined);
      probe.src = image;
    });
    return { ...base, kind: "image", image, dimensions };
  }
  if ((file.type.startsWith("text/") || TEXT_EXTENSIONS.includes(extension)) && file.size <= TEXT_LIMIT) {
    const text = await file.text().catch(() => "");
    const all = text.split(/\r?\n/);
    const filled = all.map((line) => line.trim()).filter(Boolean);
    return { ...base, lines: all.length, title: filled[0]?.slice(0, 90), body: filled.slice(1, 9) };
  }
  return base;
}

function fileKind(name: string): FileKind {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  if (extension === "pdf") return "pdf";
  if (["png", "jpg", "jpeg", "gif", "webp", "heic", "svg"].includes(extension)) return "image";
  if (["xls", "xlsx", "csv", "ods"].includes(extension)) return "sheet";
  return "doc";
}

export type AiComposerProps = {
  value: string;
  onChange: (value: string) => void;
  onSend: (question: string, carried: { files: readonly AiAttachment[]; voice: AiVoice | null }) => void;
  onStop: () => void;
  answering: boolean;
  /** No modo bandeja o anexo, a voz e o enviar saem do cartão e vão para a barra flutuante do celular. */
  sheet: boolean;
  onClose: () => void;
  /** Onde a pessoa está, na rota do menu ("Área de trabalho/Projetos"), com o glifo da página. */
  context?: { trail: string; icon: Icon };
  /** O que o assistente pode ler, quando quem chama deixa escolher. */
  scope?: { chosen: readonly AiScopeId[]; onChange: (scope: readonly AiScopeId[]) => void };
  usage?: AiUsage;
  fieldRef: RefObject<HTMLTextAreaElement | null>;
  /**
   * `page`, na página do SpeculAI, no desenho do anexo que o usuário mandou (2026-12-06): a moldura cinza com as
   * fichas dos anexos em cima e o cartão branco com o campo e a barra (anexar, modos, fontes, enviar). `card`, o
   * padrão, é o da coluna lateral, com tudo dentro do cartão.
   */
  layout?: "card" | "page";
};

/**
 * O compositor do SpeculAI: um cartão só, com o que vai junto da pergunta no alto, o campo que cresce com o
 * texto e, no pé, anexar, o modo da resposta, as fontes, a voz e o enviar. Arrastar um arquivo para o cartão
 * ou colar uma imagem também anexa. Enter manda e Shift+Enter quebra a linha.
 */
export function AiComposer({ value, onChange, onSend, onStop, answering, sheet, onClose, context, scope, usage, fieldRef, layout = "card" }: AiComposerProps) {
  const [model, setModel] = useState<AiModelId>(defaultAiModel);
  const [files, setFiles] = useState<AiAttachment[]>([]);
  const [previews, setPreviews] = useState<Record<string, FilePreview>>({});
  const previewUrls = useRef<string[]>([]);
  const [voice, setVoice] = useState<AiVoice | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const nextId = useRef(0);
  const recorder = useVoiceRecorder(setVoice);

  const sharing = context && dismissed !== context.trail ? context : null;
  const ready = value.trim().length > 0 || files.length > 0 || voice !== null;

  const fit = useCallback(() => {
    const field = fieldRef.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight}px`;
  }, [fieldRef]);

  useLayoutEffect(fit, [value, fit]);

  /* A largura muda sem o texto mudar (a coluna abrindo, a janela redimensionada), e o texto quebra em outras
     linhas: medir só ao digitar deixaria a altura errada. */
  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    let width = -1;
    const observer = new ResizeObserver(() => {
      if (field.offsetWidth === width) return;
      width = field.offsetWidth;
      fit();
    });
    observer.observe(field);
    return () => observer.disconnect();
  }, [fit, fieldRef]);

  const take = (chosen: readonly File[]) => {
    if (chosen.length === 0) return;
    const added = chosen.map((file) => {
      nextId.current += 1;
      return { file, entry: { id: "arquivo-" + nextId.current, name: file.name || "Imagem colada", size: sizeLabel(file.size) } };
    });
    setFiles((current) => [...current, ...added.map(({ entry }) => entry)]);
    added.forEach(({ file, entry }) => {
      void readPreview(file, entry.size).then((preview) => {
        if (preview.image) previewUrls.current.push(preview.image);
        setPreviews((current) => ({ ...current, [entry.id]: preview }));
      });
    });
    fieldRef.current?.focus();
  };

  /* As miniaturas são endereços locais do navegador: soltos ao tirar o anexo, ao enviar e ao sair. */
  const release = (ids?: readonly string[]) =>
    setPreviews((current) => {
      const next = { ...current };
      for (const id of ids ?? Object.keys(current)) {
        const url = next[id]?.image;
        if (url) URL.revokeObjectURL(url);
        delete next[id];
      }
      return next;
    });

  useEffect(() => {
    const urls = previewUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const removeFile = (id: string) => {
    setFiles((current) => current.filter((entry) => entry.id !== id));
    release([id]);
  };

  const send = () => {
    if (!ready || answering) return;
    onSend(value, { files, voice });
    onChange("");
    setFiles([]);
    release();
    setVoice(null);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send();
  };

  const paste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = Array.from(event.clipboardData.files);
    if (pasted.length === 0) return;
    event.preventDefault();
    take(pasted);
  };

  /* Arrastar um arquivo para o cartão é atalho do ponteiro: o caminho de teclado é o "+". Por isso a escuta é
     do próprio elemento, e não um alvo de clique a mais. */
  const taking = useRef(take);
  useEffect(() => {
    taking.current = take;
  });

  useEffect(() => {
    const target = form.current;
    if (!target) return;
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
      taking.current(Array.from(event.dataTransfer?.files ?? []));
    };
    target.addEventListener("dragover", over);
    target.addEventListener("dragleave", leave);
    target.addEventListener("drop", drop);
    return () => {
      target.removeEventListener("dragover", over);
      target.removeEventListener("dragleave", leave);
      target.removeEventListener("drop", drop);
    };
  }, []);

  useFloatingActionsRegistration(
    sheet
      ? {
          primary: answering
            ? { label: "Parar a resposta", icon: <StopIcon weight="fill" />, iconOnly: true, onClick: onStop }
            : { label: "Enviar", icon: <ArrowUpIcon weight="bold" />, iconOnly: true, disabled: !ready, onClick: send },
          extras: [
            { label: "Anexar à pergunta", icon: <PaperclipIcon weight="bold" />, onClick: () => picker.current?.click() },
            recorder.recording
              ? { label: "Encerrar a gravação", icon: <StopIcon weight="fill" />, onClick: recorder.stop }
              : { label: "Ditar a pergunta", icon: <MicrophoneIcon weight="bold" />, onClick: () => void recorder.start() },
          ],
          cancel: { label: "Fechar o SpeculAI", onClick: onClose },
        }
      : null,
  );

  const modelSections: DropdownSection[] = [
    {
      id: "modos",
      label: "Como responder",
      items: aiModels.map((entry) => ({
        id: entry.id,
        label: entry.label,
        icon: modelIcons[entry.id],
        selected: entry.id === model,
        onSelect: () => setModel(entry.id),
      })),
    },
  ];

  const scopeSections: DropdownSection[] = scope
    ? [
        {
          id: "fontes",
          label: "O que eu posso ler",
          items: scopeSources.map((source) => ({
            kind: "toggle" as const,
            id: source.id,
            label: source.label,
            icon: source.icon,
            checked: scope.chosen.includes(source.id),
            onChange: (on: boolean) =>
              scope.onChange(on ? [...scope.chosen, source.id] : scope.chosen.filter((entry) => entry !== source.id)),
          })),
        },
        {
          id: "tudo",
          items: [
            {
              id: "toda-a-conta",
              label: "Toda a conta",
              icon: BooksIcon,
              selected: scope.chosen.length >= scopeSources.length,
              keepOpen: true,
              onSelect: () => scope.onChange(defaultAiScope),
            },
          ],
        },
      ]
    : [];

  const chosen = aiModel(model);
  const PageGlyph = sharing?.icon;
  const ModelGlyph = modelIcons[chosen.id];

  const page = layout === "page";
  const modelPicker = (
    <DropdownMenu
      label="Como responder"
      triggerLabel={"Modo de resposta: " + chosen.label}
      sections={modelSections}
      triggerContent={
        <span className={styles.pill} title={chosen.hint} {...roundedAuto()}>
          <ModelGlyph />
          <Text as="span" variant="caption1" weight="medium">
            {chosen.label}
          </Text>
          <CaretDownIcon className={styles.caret} />
        </span>
      }
    />
  );
  const scopePicker = scope && (
  <DropdownMenu
    label="O que eu posso ler"
    triggerLabel={"Fontes da resposta: " + aiScopeLabel(scope.chosen)}
    sections={scopeSections}
    triggerContent={
      <span className={styles.pill} {...roundedAuto()}>
        <BooksIcon />
        <Text as="span" variant="caption1" weight="medium">
          {aiScopeLabel(scope.chosen)}
        </Text>
        <CaretDownIcon className={styles.caret} />
      </span>
    }
  />
);
  const balance = usage && (
  <Text
    as="span"
    variant="caption2"
    tone="tertiary"
    numeric
    className={styles.balance}
    title={`${aiRemaining(usage)} de ${usage.limit} ações de IA disponíveis neste ciclo`}
  >
    {aiRemaining(usage)} restantes
  </Text>
);

  const contextStrip = sharing && PageGlyph && (
  <div className={styles.context} {...rounded("lg")}>
    <PageGlyph className={styles.contextGlyph} />
    <Text as="span" variant="caption2" tone="secondary" truncate className={styles.contextName}>
      Ativo em {sharing.trail}
    </Text>
    <IconButton label="Não enviar a tela junto" variant="ghost" size="sm" onClick={() => setDismissed(sharing.trail)}>
      <XIcon />
    </IconButton>
  </div>
);
  const recordingStrip = recorder.recording && (
  <div className={styles.recording}>
    <LiveWave level={recorder.level} />
    <Text as="span" variant="caption2" weight="medium" numeric>
      {clock(recorder.seconds)}
    </Text>
    <Text as="span" variant="caption2" tone="secondary">
      Ditando
    </Text>
  </div>
);
  const voiceStrip = voice && (
  <div className={styles.pending}>
    <span className={styles.audio} {...rounded("md")}>
      <AudioBubble audio={voice} />
    </span>
    <IconButton label="Tirar o áudio" variant="ghost" size="sm" onClick={() => setVoice(null)}>
      <XIcon />
    </IconButton>
  </div>
);
  const field = (
    <textarea
      ref={fieldRef}
      className={styles.field}
      value={value}
      rows={1}
      placeholder="Pergunte ao SpeculAI"
      aria-label="Pergunte ao SpeculAI"
      onChange={(event) => onChange(event.target.value)}
      onPaste={paste}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
        event.preventDefault();
        send();
      }}
    />
  );
  const sendGroup = (
    <span className={styles.send}>
      <VoiceButton onRecorded={setVoice} />
      {answering ? (
        <IconButton label="Parar a resposta" size="sm" radius="full" onClick={onStop}>
          <StopIcon weight="fill" />
        </IconButton>
      ) : (
        <IconButton
          label="Enviar a pergunta"
          size="sm"
          radius="full"
          type="submit"
          variant={ready ? "primary" : "secondary"}
          disabled={!ready}
        >
          <ArrowUpIcon />
        </IconButton>
      )}
    </span>
  );
  const filePicker = (
    <input
      ref={picker}
      type="file"
      multiple
      accept={acceptAny}
      tabIndex={-1}
      className={styles.picker}
      aria-label="Escolher arquivos para a pergunta"
      onChange={(event) => {
        take(Array.from(event.target.files ?? []));
        event.target.value = "";
      }}
    />
  );

  /* A página do SpeculAI, no desenho do anexo que o usuário mandou (2026-12-06, a pedido: "literalmente igual,
     estrutura idêntica", opção 1): uma moldura cinza em volta de tudo, as fichas dos anexos nela, acima do cartão
     branco, e no cartão o campo e a barra: o anexar quadrado, os modos num grupo de glifos com o escolhido em
     branco, a pílula das fontes com o glifo e o nome, e na outra ponta o saldo, o microfone e o enviar. */
  if (page) {
    return (
      <form className={styles.composer} data-layout="page" ref={form} onSubmit={submit}>
        <div className={styles.tray} data-dragging={dragging || undefined} {...rounded("2xl")}>
          {files.length > 0 && (
            <ul className={styles.chips} aria-label="Arquivos anexados">
              {files.map((file) => {
                const preview = previews[file.id];
                const kind = preview?.kind ?? fileKind(file.name);
                return (
                  <li key={file.id} className={styles.chip} {...rounded("lg")}>
                    <HoverCard inline variant="plain" width={350} height={320} gap={7} offsetX={-21} content={<AttachmentPreview name={file.name} size={file.size} preview={preview} kind={kind} />}>
                      <span className={styles.chipInner}>
                        <ChipGlyph kind={kind} image={preview?.image} />
                        <span className={styles.chipName}>{file.name}</span>
                      </span>
                    </HoverCard>
                    <button type="button" className={styles.chipRemove} aria-label={"Tirar " + file.name} onClick={() => removeFile(file.id)}>
                      <XIcon aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className={styles.sheet} {...rounded("xl")}>
            {contextStrip}
            {recordingStrip}
            {voiceStrip}
            <div className={styles.sheetBody}>
              {field}
              <div className={styles.toolbar}>
                <Tooltip content="Anexar imagem ou documento" align="start">
                  <button type="button" className={styles.square} aria-label="Anexar à pergunta" onClick={() => picker.current?.click()} {...rounded("lg")}>
                    <FilePlusIcon aria-hidden="true" />
                  </button>
                </Tooltip>

                <div className={styles.modes} role="group" aria-label="Modo de resposta" {...rounded("lg")}>
                  {aiModels.map((option) => {
                    const Glyph = modelIcons[option.id];
                    const on = option.id === model;
                    return (
                      <Tooltip key={option.id} content={`${option.label}: ${option.hint}`}>
                        <button type="button" className={styles.mode} aria-pressed={on} aria-label={`Modo ${option.label}`} onClick={() => setModel(option.id)} {...rounded("md")}>
                          <Glyph weight={on ? "duotone" : "regular"} aria-hidden="true" />
                        </button>
                      </Tooltip>
                    );
                  })}
                </div>

                {scope && (
                  <DropdownMenu
                    label="O que eu posso ler"
                    triggerLabel={"Fontes da resposta: " + aiScopeLabel(scope.chosen)}
                    sections={scopeSections}
                    triggerContent={
                      <span className={styles.source} {...rounded("lg")}>
                        <AiMark size={18} motion="still" tone="ink" />
                        <span className={styles.sourceName}>SpeculAI</span>
                      </span>
                    }
                  />
                )}

                {/* O microfone e o enviar no mesmo quadrado do anexar (2026-12-06, a pedido: "todos os botões no mesmo
                    padrão"): o botão da casa trazia a medida dele, e cada um saía de um tamanho. */}
                <span className={styles.end}>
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
                  {answering ? (
                    <button type="button" className={styles.square} data-tone="primary" aria-label="Parar a resposta" onClick={onStop} {...rounded("lg")}>
                      <StopIcon weight="fill" aria-hidden="true" />
                    </button>
                  ) : (
                    <button type="submit" className={styles.square} data-tone={ready ? "primary" : undefined} aria-label="Enviar a pergunta" disabled={!ready} {...rounded("lg")}>
                      <ArrowUpIcon aria-hidden="true" />
                    </button>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
        {filePicker}
      </form>
    );
  }

  return (
    <form className={styles.composer} data-sheet={sheet || undefined} ref={form} onSubmit={submit}>
      <div className={styles.card} data-dragging={dragging || undefined} {...rounded("2xl")}>
        {contextStrip}

        {files.length > 0 && (
          <ul className={styles.files} aria-label="Arquivos anexados">
            {files.map((file) => (
              <li key={file.id} className={styles.file} {...rounded("lg")}>
                <span className={styles.fileGlyph} {...rounded("md")}>
                  <FileTextIcon weight="duotone" />
                </span>
                <span className={styles.fileText}>
                  <Text as="span" variant="caption1" weight="medium" truncate title={file.name}>
                    {file.name}
                  </Text>
                  <Text as="span" variant="caption2" tone="secondary" numeric>
                    {file.size}
                  </Text>
                </span>
                <IconButton
                  label={"Tirar " + file.name}
                  variant="ghost"
                  size="sm"
                  onClick={() => removeFile(file.id)}
                >
                  <XIcon />
                </IconButton>
              </li>
            ))}
          </ul>
        )}

        {recordingStrip}

        {voiceStrip}

        <div className={styles.body}>
          {field}

          <div className={styles.tools}>
            <span className={styles.attach}>
              <Tooltip content="Anexar imagem ou documento" align="start">
                <IconButton label="Anexar à pergunta" variant="outline" size="sm" radius="full" onClick={() => picker.current?.click()}>
                  <PlusIcon />
                </IconButton>
              </Tooltip>
            </span>

            {modelPicker}
            {scopePicker}
            <span className={styles.end}>
              {balance}
              {sendGroup}
            </span>
          </div>
        </div>
      </div>

      {filePicker}
    </form>
  );
}

const kindLabels: Record<FileKind, string> = { pdf: "PDF", image: "Imagem", sheet: "Planilha", doc: "Documento" };

/** O glifo da ficha: a miniatura, quando é imagem, ou o ícone do tipo na cor dele. */
function ChipGlyph({ kind, image, small = false }: { kind: FileKind; image?: string; small?: boolean }) {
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

/**
 * A prévia do anexo ao passar o ponteiro na ficha, no desenho da referência: o nome inteiro, a linha de tipo,
 * tamanho e linhas em letra de máquina, e o cartão de dentro com o conteúdo, que esmaece no pé.
 */
function AttachmentPreview({ name, size, preview, kind }: { name: string; size: string; preview?: FilePreview; kind: FileKind }) {
  const type = preview?.extension ? preview.extension.toUpperCase() : kindLabels[kind];
  const facts = [type, size, preview?.lines ? `${preview.lines} ${preview.lines === 1 ? "linha" : "linhas"}` : null, preview?.dimensions ? `${preview.dimensions} px` : null].filter(Boolean);
  const readable = Boolean(preview?.title || preview?.image);
  return (
    <div className={styles.preview}>
      <p className={styles.previewName}>{name}</p>
      <p className={styles.previewMeta}>
        <ChipGlyph kind={kind} image={preview?.image} small />
        {facts.map((fact, index) => (
          <span key={index} className={styles.previewFact}>
            {fact}
          </span>
        ))}
      </p>
      <div className={styles.previewSheet} data-readable={readable || undefined}>
        <span className={styles.previewLabel}>
          <SparkleIcon aria-hidden="true" />
          <span>{preview?.image ? "Prévia da imagem" : readable ? "Prévia do conteúdo" : "Lido pelo SpeculAI"}</span>
        </span>
        {preview?.image ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={preview.image} alt={`Prévia de ${name}`} className={styles.previewImage} />
        ) : preview?.title ? (
          <>
            <p className={styles.previewTitle}>{preview.title}</p>
            {preview.body?.map((line, index) => (
              <p key={index} className={styles.previewLine}>
                {line}
              </p>
            ))}
          </>
        ) : (
          <>
            <p className={styles.previewTitle}>{name.replace(/\.[^.]+$/, "")}</p>
            <p className={styles.previewLine}>O SpeculAI lê o conteúdo deste arquivo quando a pergunta for enviada, junto com o que você escrever.</p>
          </>
        )}
      </div>
    </div>
  );
}
