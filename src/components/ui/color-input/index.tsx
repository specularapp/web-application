"use client";

import styled from "@emotion/styled";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useExitGhost } from "@/hooks/use-exit-ghost";
import { createPortal } from "react-dom";

export type ColorSwatch = { value: string; label: string };

export type ColorInputProps = {
  /** Nome do controle para leitor de tela. */
  label: string;
  /** A cor em hexadecimal (`#RRGGBB`); vazio é "sem cor". */
  value: string;
  onChange: (color: string) => void;
  /** Aceita o "sem cor" (transparente). */
  allowEmpty?: boolean;
  palette?: ColorSwatch[];
  paletteLabel?: string;
  className?: string;
};

/** As cores prontas quando a tela não passa a paleta dela: neutros e os tons de sistema, em hexadecimal. */
export const defaultPalette: ColorSwatch[] = [
  { value: "#111111", label: "Preto" },
  { value: "#3C3C43", label: "Grafite" },
  { value: "#8E8E93", label: "Cinza" },
  { value: "#E5E5EA", label: "Cinza claro" },
  { value: "#F2F2F7", label: "Névoa" },
  { value: "#FFFFFF", label: "Branco" },
  { value: "#0A84FF", label: "Azul" },
  { value: "#5E5CE6", label: "Índigo" },
  { value: "#BF5AF2", label: "Roxo" },
  { value: "#FF375F", label: "Rosa" },
  { value: "#FF9F0A", label: "Laranja" },
  { value: "#30D158", label: "Verde" },
];

type Hsv = { h: number; s: number; v: number };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

function hexToHsv(hex: string): Hsv {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max === 0 ? 0 : d / max, v: max };
}

function hsvToHex({ h, s, v }: Hsv) {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return `#${[f(5), f(3), f(1)].map((part) => Math.round(part * 255).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

const Root = styled.span`
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  gap: var(--space-2);
  align-items: center;
  height: 2rem;
  padding: 0 var(--space-2) 0 var(--space-1);
  background-color: var(--color-bg);
  border: 0.0375rem solid var(--color-border);
  border-radius: var(--radius-md);
  transition: border-color var(--duration-fast) var(--ease-standard);

  &[data-open],
  &:focus-within {
    border-color: color-mix(in oklab, var(--color-focus) 50%, var(--color-border));
  }

  @media (pointer: coarse) {
    height: var(--touch-target);
  }
`;

/* A amostra: a cor num círculo com um anel fino; o "sem cor" leva o risco vermelho na diagonal. */
const Dot = styled.span`
  display: block;
  width: 100%;
  height: 100%;
  border-radius: var(--radius-full);
  box-shadow: inset 0 0 0 0.0625rem color-mix(in oklab, var(--color-label) 14%, transparent);

  &[data-none] {
    background:
      linear-gradient(135deg, transparent calc(50% - 0.0625rem), var(--sys-red) calc(50% - 0.0625rem), var(--sys-red) calc(50% + 0.0625rem), transparent calc(50% + 0.0625rem)),
      var(--color-bg);
  }
`;

const Swatch = styled.button`
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 1.5rem;
  height: 1.5rem;
  padding: 0;
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: var(--radius-full);

  &:focus-visible {
    outline: 0.125rem solid var(--color-focus);
    outline-offset: 0.0625rem;
  }
`;

const Code = styled.input`
  width: 4.75rem;
  min-width: 0;
  padding: 0;
  font-family: var(--font-code);
  font-size: var(--text-caption-1);
  color: var(--color-label);
  text-transform: uppercase;
  background: transparent;
  border: 0;
  outline: none;
`;

const Panel = styled.span`
  position: fixed;
  z-index: var(--z-popover);
  display: grid;
  gap: var(--space-3);
  width: 14rem;
  padding: var(--space-3);
  background-color: var(--color-bg);
  border: 0.0375rem solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
  animation: color-panel-in var(--duration-fast) var(--ease-standard) both;

  @keyframes color-panel-in {
    from {
      opacity: 0;
      transform: translateY(calc(var(--space-1) * -1));
    }
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const PanelTitle = styled.span`
  font-size: var(--text-caption-1);
  font-weight: var(--weight-semibold);
  color: var(--color-label-secondary);
`;

const Grid = styled.span`
  display: grid;
  grid-template-columns: repeat(6, 1.75rem);
  gap: 0.375rem;
`;

const Chip = styled.button`
  display: block;
  width: 1.75rem;
  height: 1.75rem;
  padding: 0.1875rem;
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: var(--radius-full);
  box-shadow: inset 0 0 0 0.125rem transparent;
  transition:
    box-shadow var(--duration-fast) var(--ease-standard),
    transform var(--duration-fast) var(--ease-standard);

  @media (hover: hover) {
    &:hover {
      transform: scale(1.08);
    }
  }

  &[data-active] {
    box-shadow: inset 0 0 0 0.125rem var(--color-label);
  }

  &:focus-visible {
    outline: 0.125rem solid var(--color-focus);
    outline-offset: 0.0625rem;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const Picker = styled.span`
  display: grid;
  gap: var(--space-3);
`;

/* O quadro de saturação (branco à esquerda, preto embaixo) sobre o matiz, e a barra do arco-íris. As cores
   fixas daqui são o próprio espectro, que não muda com o tema. */
const Area = styled.span`
  position: relative;
  display: block;
  height: 8.5rem;
  cursor: crosshair;
  touch-action: none;
  background-image: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent);
  border-radius: var(--radius-md);
  box-shadow: inset 0 0 0 0.0625rem color-mix(in oklab, var(--color-label) 10%, transparent);

  &:focus-visible {
    outline: 0.125rem solid var(--color-focus);
    outline-offset: 0.125rem;
  }
`;

const Hue = styled.span`
  position: relative;
  display: block;
  height: 0.75rem;
  cursor: ew-resize;
  touch-action: none;
  background: linear-gradient(to right, #f00, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00);
  border-radius: var(--radius-full);

  &:focus-visible {
    outline: 0.125rem solid var(--color-focus);
    outline-offset: 0.125rem;
  }
`;

const Knob = styled.i`
  position: absolute;
  width: 1rem;
  height: 1rem;
  pointer-events: none;
  border: 0.125rem solid #fff;
  border-radius: var(--radius-full);
  box-shadow: var(--shadow-sm);
  transform: translate(-50%, -50%);

  &[data-rail] {
    top: 50%;
  }
`;

/** O "outra cor": o quadro de saturação e brilho, a barra de matiz e as setas do teclado nos dois. */
function HsvPicker({ value, onChange, label }: { value: string; onChange: (color: string) => void; label: string }) {
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const [seen, setSeen] = useState(value);

  /* A cor mudou por fora (paleta, código digitado): o quadro acompanha, sem perder o matiz nos cinzas. */
  if (value.toUpperCase() !== seen.toUpperCase()) {
    setSeen(value);
    const next = hexToHsv(value);
    setHsv((current) => (next.s === 0 || next.v === 0 ? { ...next, h: current.h } : next));
  }

  const apply = (next: Hsv) => {
    setHsv(next);
    const hex = hsvToHex(next);
    setSeen(hex);
    onChange(hex);
  };

  const drag = (event: ReactPointerEvent<HTMLSpanElement>, read: (x: number, y: number) => void) => {
    const element = event.currentTarget;
    element.setPointerCapture(event.pointerId);
    const move = (clientX: number, clientY: number) => {
      const rect = element.getBoundingClientRect();
      read(clamp01((clientX - rect.left) / rect.width), clamp01((clientY - rect.top) / rect.height));
    };
    move(event.clientX, event.clientY);
    const onMove = (next: PointerEvent) => move(next.clientX, next.clientY);
    const onUp = () => {
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onUp);
    };
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerup", onUp);
  };

  const step = (event: ReactKeyboardEvent, axis: "sv" | "h") => {
    const amount = event.shiftKey ? 0.1 : 0.02;
    const keys: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const move = keys[event.key];
    if (!move) return;
    event.preventDefault();
    if (axis === "h") apply({ ...hsv, h: (hsv.h + (move[0] || move[1]) * amount * 360 + 360) % 360 });
    else apply({ ...hsv, s: clamp01(hsv.s + move[0] * amount), v: clamp01(hsv.v + move[1] * amount) });
  };

  const hex = hsvToHex(hsv);

  return (
    <Picker>
      <Area
        style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)` }}
        role="slider"
        tabIndex={0}
        aria-label={`${label}: saturação e brilho`}
        aria-valuetext={hex}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s * 100)}
        onPointerDown={(event) => drag(event, (x, y) => apply({ ...hsv, s: x, v: 1 - y }))}
        onKeyDown={(event) => step(event, "sv")}
      >
        <Knob style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: hex }} />
      </Area>
      <Hue
        role="slider"
        tabIndex={0}
        aria-label={`${label}: matiz`}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        onPointerDown={(event) => drag(event, (x) => apply({ ...hsv, h: Math.min(359.9, x * 360) }))}
        onKeyDown={(event) => step(event, "h")}
      >
        <Knob data-rail="" style={{ left: `${(hsv.h / 360) * 100}%`, backgroundColor: `hsl(${hsv.h} 100% 50%)` }} />
      </Hue>
    </Picker>
  );
}

const PANEL_WIDTH = 224;
const PANEL_HEIGHT = 320;
const GAP = 6;
const EDGE = 8;

/**
 * Uma cor em hexadecimal: a amostra redonda abre um painel com as cores prontas, o "sem cor" quando vale e o
 * "outra cor" com o seletor próprio; o código fica ao lado para digitar ou colar. O painel abre no `body`, por
 * cima da página, para não ser cortado pela rolagem de quem o hospeda, e vira para cima quando não cabe.
 */
export function ColorInput({ label, value, onChange, allowEmpty = false, palette = defaultPalette, paletteLabel = "Cores", className }: ColorInputProps) {
  const valid = /^#[0-9a-f]{6}$/i.test(value);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLSpanElement>(null);
  const panelGhost = useExitGhost(panel);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const position = () => {
      const anchor = root.current?.getBoundingClientRect();
      const box = panel.current?.getBoundingClientRect();
      if (!anchor) return;
      const width = box?.width ?? PANEL_WIDTH;
      const height = box?.height ?? PANEL_HEIGHT;
      const left = Math.min(Math.max(EDGE, anchor.right - width), window.innerWidth - width - EDGE);
      const below = anchor.bottom + GAP;
      const top = below + height <= window.innerHeight - EDGE ? below : Math.max(EDGE, anchor.top - GAP - height);
      setPlace({ left, top });
    };
    position();
    const frame = requestAnimationFrame(position);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !panel.current?.contains(target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const pick = (color: string) => {
    onChange(color);
    setOpen(false);
  };

  return (
    <Root ref={root} className={className} data-open={open || undefined}>
      <Swatch type="button" aria-label={`${label}: escolher a cor`} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((current) => !current)}>
        <Dot data-none={!value ? "" : undefined} style={valid ? { backgroundColor: value } : undefined} />
      </Swatch>
      <Code
        type="text"
        aria-label={label}
        value={value}
        placeholder={allowEmpty ? "Sem cor" : "#FFFFFF"}
        maxLength={7}
        spellCheck={false}
        onChange={(event) => {
          const next = event.target.value.trim();
          if (next === "" && allowEmpty) onChange("");
          else if (/^#?[0-9a-f]{0,6}$/i.test(next)) onChange(next.startsWith("#") ? next.toUpperCase() : `#${next.toUpperCase()}`);
        }}
      />
      {open &&
        createPortal(
          <Panel ref={panelGhost} role="dialog" aria-label={label} style={{ left: place?.left ?? -9999, top: place?.top ?? -9999 }}>
            <PanelTitle>{paletteLabel}</PanelTitle>
            <Grid>
              {allowEmpty && (
                <Chip type="button" data-active={!value || undefined} aria-label="Sem cor" title="Sem cor" onClick={() => pick("")}>
                  <Dot data-none="" />
                </Chip>
              )}
              {palette.map((item) => (
                <Chip key={item.value} type="button" data-active={value.toUpperCase() === item.value.toUpperCase() || undefined} aria-label={`${item.label} (${item.value})`} title={item.label} onClick={() => pick(item.value)}>
                  <Dot style={{ backgroundColor: item.value }} />
                </Chip>
              ))}
            </Grid>
            <PanelTitle>Outra cor</PanelTitle>
            <HsvPicker value={valid ? value : "#FFFFFF"} onChange={onChange} label={label} />
          </Panel>,
          document.body,
        )}
    </Root>
  );
}
