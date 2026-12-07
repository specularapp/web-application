"use client";

import styled from "@emotion/styled";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type WheelEvent } from "react";
import { MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon } from "../icon";
import { Button } from "../button";
import { Dialog, DialogFooter, DialogHeader } from "../dialog";
import { IconButton } from "../icon-button";
import { Text } from "../text";

export type ImageCropShape = "circle" | "rect";

export type ImageCropDialogProps = {
  /** O arquivo escolhido; com ele a janela abre, sem ele fecha. */
  file: File | null;
  title: string;
  /** Largura sobre altura do recorte, como 1 para a foto e a proporção da faixa para a capa. */
  aspect: number;
  shape?: ImageCropShape;
  /** O lado maior do que sai, em pixels; menor que isso só se a parte escolhida da foto for menor. */
  outputWidth: number;
  onCancel: () => void;
  /** O recorte pronto, já como arquivo, para quem chamou subir como subiria o original. */
  onConfirm: (file: File) => void;
};

const MAX_ZOOM = 4;
const STEP = 0.1;
const NUDGE = 12;

type Size = { width: number; height: number };
type Point = { x: number; y: number };

/* A moldura do recorte: a foto por baixo, presa por arraste, e o véu escuro fora da área que fica. */
const Stage = styled.div`
  position: relative;
  flex-shrink: 0;
  overflow: hidden;
  touch-action: none;
  cursor: grab;
  user-select: none;
  background-color: var(--color-bg-tertiary);
  border-radius: var(--radius-md);
  outline: none;

  &[data-dragging] {
    cursor: grabbing;
  }

  &:focus-visible {
    box-shadow: 0 0 0 2px var(--color-focus);
  }

  & > img {
    position: absolute;
    top: 0;
    left: 0;
    max-width: none;
    transform-origin: 0 0;
    pointer-events: none;
  }
`;

/* A área que fica: a foto inteira aparece, e o que sai do recorte some num véu; no círculo o véu contorna o rosto. */
const Window = styled.span`
  position: absolute;
  inset: 0;
  pointer-events: none;
  box-shadow: inset 0 0 0 0.0375rem rgb(255 255 255 / 0.5);

  &[data-shape="circle"] {
    border-radius: var(--radius-full);
    box-shadow:
      0 0 0 999px rgb(0 0 0 / 0.5),
      inset 0 0 0 0.0375rem rgb(255 255 255 / 0.6);
  }
`;

/* A faixa que mede a largura disponível; a moldura cabe nela e no teto de altura, centrada. */
const Fit = styled.div`
  display: flex;
  justify-content: center;
  width: 100%;
`;

const Body = styled.div`
  display: grid;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  gap: var(--space-4);
  padding: var(--space-4) var(--space-5) var(--space-5);
`;

const ZoomRow = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: var(--space-2);
  align-items: center;
`;

/* O controle de zoom: o deslizante nativo, que já traz teclado e leitor de tela, com o trilho e o botão pintados
   pelos tokens (o preenchido até o ponto escolhido vem por `--fill`), legível nos dois temas. */
const Range = styled.input`
  width: 100%;
  height: 1.25rem;
  margin: 0;
  cursor: pointer;
  background: transparent;
  appearance: none;

  &::-webkit-slider-runnable-track {
    height: 0.25rem;
    background: linear-gradient(to right, var(--color-label) var(--fill, 0%), var(--color-fill) var(--fill, 0%));
    border-radius: var(--radius-full);
  }

  &::-moz-range-track {
    height: 0.25rem;
    background: linear-gradient(to right, var(--color-label) var(--fill, 0%), var(--color-fill) var(--fill, 0%));
    border-radius: var(--radius-full);
  }

  &::-webkit-slider-thumb {
    width: 1rem;
    height: 1rem;
    margin-top: -0.375rem;
    background: var(--color-label);
    border: 2px solid var(--color-bg);
    border-radius: var(--radius-full);
    box-shadow: var(--shadow-sm);
    appearance: none;
  }

  &::-moz-range-thumb {
    width: 0.75rem;
    height: 0.75rem;
    background: var(--color-label);
    border: 2px solid var(--color-bg);
    border-radius: var(--radius-full);
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
    border-radius: var(--radius-sm);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
`;

/** A escala em que a foto cobre a moldura inteira: o zoom 1, abaixo do qual sobraria borda vazia. */
const coverScale = (image: Size, frame: Size) => Math.max(frame.width / image.width, frame.height / image.height);

/** A posição presa para a foto nunca deixar canto vazio dentro da moldura. */
function clamp(point: Point, image: Size, frame: Size, scale: number): Point {
  const minX = frame.width - image.width * scale;
  const minY = frame.height - image.height * scale;
  return { x: Math.min(0, Math.max(minX, point.x)), y: Math.min(0, Math.max(minY, point.y)) };
}

/**
 * O recorte antes de subir uma imagem (2026-12-06, a pedido, na conta: "quando eu adicionar uma capa ou foto de
 * perfil, coloque reposicionar o local onde irá fazer o recorte"). A foto abre cobrindo a moldura na proporção do
 * lugar onde vai morar; arrastar move, a roda, o deslizante e os botões de lupa aproximam (sempre pelo centro do que
 * se vê), e as setas do teclado também movem quando a moldura tem o foco. A foto nunca deixa canto vazio. Aplicar
 * pinta só a parte escolhida num canvas e devolve um arquivo, que segue o caminho de envio de sempre (redução e WebP
 * ficam com o `imageForUpload`).
 */
export function ImageCropDialog({ file, title, aspect, shape = "rect", outputWidth, onCancel, onConfirm }: ImageCropDialogProps) {
  return (
    <Dialog open={file !== null} onClose={onCancel} label={title} size="md" surface="solid" focusOnOpen={false}>
      {file && (
        <CropBody key={`${file.name}-${file.size}-${file.lastModified}`} file={file} title={title} aspect={aspect} shape={shape} outputWidth={outputWidth} onCancel={onCancel} onConfirm={onConfirm} />
      )}
    </Dialog>
  );
}

function CropBody({ file, title, aspect, shape, outputWidth, onCancel, onConfirm }: Omit<ImageCropDialogProps, "file"> & { file: File; shape: ImageCropShape }) {
  const stage = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const drag = useRef<{ pointer: number; from: Point; start: Point } | null>(null);
  /* O endereço local da foto: criado uma vez e solto assim que a imagem carrega, porque dali em diante quem lê é o
     próprio `<img>` já decodificado, inclusive o canvas do Aplicar. */
  const [url] = useState(() => URL.createObjectURL(file));
  const [image, setImage] = useState<Size | null>(null);
  const [frame, setFrame] = useState<Size | null>(null);
  const [zoom, setZoom] = useState(1);
  /* Onde a pessoa deixou a foto; nulo enquanto ela não mexe, e então a foto fica centrada. */
  const [offset, setOffset] = useState<Point | null>(null);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);

  /* A moldura acompanha a largura da janela e cabe num teto de altura, para o zoom e os botões nunca saírem da vista;
     a outra medida sai da proporção. */
  const fit = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = fit.current;
    if (!node) return;
    const measure = () => {
      /* A janela média tem teto de altura; tirados o título, o zoom, o rodapé e os respiros, sobra isto para a foto. */
      const ceiling = Math.max(200, Math.min(window.innerHeight * 0.6, 560) - 230);
      const width = Math.min(node.clientWidth, ceiling * aspect);
      setFrame({ width, height: width / aspect });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [aspect]);

  const ready = image && frame;
  const scale = ready ? coverScale(image, frame) * zoom : 1;

  /* A posição em vigor, sempre presa: centrada até a pessoa mexer, e de novo presa se a moldura mudar de tamanho. */
  const position = image && frame ? clamp(offset ?? { x: (frame.width - image.width * scale) / 2, y: (frame.height - image.height * scale) / 2 }, image, frame, scale) : { x: 0, y: 0 };

  const zoomTo = (next: number) => {
    if (!image || !frame) return;
    const value = Math.min(MAX_ZOOM, Math.max(1, next));
    const base = coverScale(image, frame);
    const before = base * zoom;
    const after = base * value;
    /* O ponto do centro da moldura fica no lugar: é ele que a pessoa está olhando. */
    const center = { x: (frame.width / 2 - position.x) / before, y: (frame.height / 2 - position.y) / before };
    setZoom(value);
    setOffset(clamp({ x: frame.width / 2 - center.x * after, y: frame.height / 2 - center.y * after }, image, frame, after));
  };

  const moveBy = (dx: number, dy: number) => {
    if (!image || !frame) return;
    setOffset(clamp({ x: position.x + dx, y: position.y + dy }, image, frame, scale));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!ready) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, from: { x: event.clientX, y: event.clientY }, start: position };
    setDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId || !image || !frame) return;
    setOffset(clamp({ x: current.start.x + event.clientX - current.from.x, y: current.start.y + event.clientY - current.from.y }, image, frame, scale));
  };

  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!ready) return;
    zoomTo(zoom - Math.sign(event.deltaY) * STEP);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, Point> = { ArrowLeft: { x: NUDGE, y: 0 }, ArrowRight: { x: -NUDGE, y: 0 }, ArrowUp: { x: 0, y: NUDGE }, ArrowDown: { x: 0, y: -NUDGE } };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      moveBy(move.x, move.y);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomTo(zoom + STEP);
    } else if (event.key === "-") {
      event.preventDefault();
      zoomTo(zoom - STEP);
    }
  };

  const apply = async () => {
    const source = picture.current;
    if (!source || !image || !frame) return;
    setSaving(true);
    const crop = { x: -position.x / scale, y: -position.y / scale, width: frame.width / scale, height: frame.height / scale };
    const width = Math.round(Math.min(outputWidth, crop.width));
    const height = Math.round(width / aspect);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      setSaving(false);
      return;
    }
    context.imageSmoothingQuality = "high";
    context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.92));
    setSaving(false);
    if (!blob) return;
    const name = `${file.name.replace(/\.[^.]+$/, "") || "imagem"}.jpg`;
    onConfirm(new File([blob], name, { type: "image/jpeg" }));
  };

  return (
    <>
      <DialogHeader title={title} description="Arraste para posicionar e use o zoom para enquadrar." onClose={onCancel} />
      <Body>
        <Fit ref={fit}>
          <Stage
            ref={stage}
            role="group"
            aria-label="Área do recorte: arraste ou use as setas para mover, + e - para o zoom"
            tabIndex={0}
            data-dragging={dragging || undefined}
            style={{ width: frame?.width, height: frame?.height }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onWheel={onWheel}
            onKeyDown={onKeyDown}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- endereço local do arquivo escolhido, lido pelo canvas */}
            <img
              ref={picture}
              src={url}
              alt=""
              draggable={false}
              onLoad={(event) => {
                setImage({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight });
                URL.revokeObjectURL(url);
              }}
              style={image ? { width: image.width, height: image.height, transform: `translate(${position.x}px, ${position.y}px) scale(${scale})` } : { opacity: 0 }}
            />
            <Window data-shape={shape} />
          </Stage>
        </Fit>
        <ZoomRow>
          <IconButton label="Afastar" variant="ghost" size="sm" disabled={!ready || zoom <= 1} onClick={() => zoomTo(zoom - STEP * 2)}>
            <MagnifyingGlassMinusIcon />
          </IconButton>
          <Range type="range" aria-label="Zoom" min={1} max={MAX_ZOOM} step={0.01} value={zoom} style={{ "--fill": `${((zoom - 1) / (MAX_ZOOM - 1)) * 100}%` } as CSSProperties} disabled={!ready} onChange={(event) => zoomTo(Number(event.target.value))} />
          <IconButton label="Aproximar" variant="ghost" size="sm" disabled={!ready || zoom >= MAX_ZOOM} onClick={() => zoomTo(zoom + STEP * 2)}>
            <MagnifyingGlassPlusIcon />
          </IconButton>
        </ZoomRow>
        {!ready && (
          <Text variant="footnote" tone="secondary">
            Abrindo a imagem…
          </Text>
        )}
      </Body>
      <DialogFooter mobile="always">
        <Button variant="outline" size="md" radius="md" disabled={saving} onClick={onCancel}>
          Cancelar
        </Button>
        <Button size="md" radius="md" loading={saving} disabled={!ready} onClick={() => void apply()}>
          Aplicar
        </Button>
      </DialogFooter>
    </>
  );
}
