"use client";

import styled from "@emotion/styled";
import { useState } from "react";

export type NumberStepProps = {
  /** Nome do controle para leitor de tela. */
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  /** Casas depois da vírgula; sem informar, um passo quebrado (0,5) aceita uma casa. */
  decimals?: number;
  className?: string;
};

const Root = styled.span`
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  height: 2rem;
  overflow: hidden;
  background-color: var(--color-bg);
  border: 0.0375rem solid var(--color-border);
  border-radius: var(--radius-md);

  &:focus-within {
    border-color: color-mix(in oklab, var(--color-focus) 50%, var(--color-border));
  }

  @media (pointer: coarse) {
    height: var(--touch-target);
  }
`;

const Step = styled.button`
  display: grid;
  place-items: center;
  width: 1.875rem;
  height: 100%;
  padding: 0;
  font: inherit;
  font-size: var(--text-callout);
  color: var(--color-label-secondary);
  cursor: pointer;
  background: transparent;
  border: 0;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.35;
  }

  @media (hover: hover) {
    &:not(:disabled):hover {
      color: var(--color-label);
      background-color: var(--color-fill-quaternary);
    }
  }

  &:focus-visible {
    outline: 0.125rem solid var(--color-focus);
    outline-offset: -0.125rem;
  }

  @media (pointer: coarse) {
    width: var(--touch-target);
  }
`;

const Field = styled.input`
  width: 2.5rem;
  height: 100%;
  padding: 0;
  font: inherit;
  font-size: var(--text-footnote);
  color: var(--color-label);
  text-align: center;
  background: transparent;
  border: 0;
  border-inline: 0.0375rem solid var(--color-border);
  outline: none;
`;

const Unit = styled.small`
  padding-inline: var(--space-1) var(--space-2);
  font-size: var(--text-caption-2);
  color: var(--color-label-tertiary);
`;

/**
 * Um número com os botões de tirar e pôr ao lado, para medidas pequenas (tamanho da fonte, espaçamento,
 * colunas). Com casas decimais aceita vírgula; enquanto a pessoa digita, o texto fica como ela escreveu e só se
 * acerta ao sair do campo.
 */
export function NumberStep({ label, value, onChange, min = 0, max = 999, step = 1, unit, disabled = false, decimals, className }: NumberStepProps) {
  const places = decimals ?? (Number.isInteger(step) ? 0 : 1);
  const [typing, setTyping] = useState<string | null>(null);
  const round = (next: number) => Math.round(next * 10 ** places) / 10 ** places;
  const clamp = (next: number) => Math.min(max, Math.max(min, round(next)));
  const shown = typing ?? (places > 0 ? value.toLocaleString("pt-BR", { maximumFractionDigits: places }) : String(value));

  const type = (raw: string) => {
    const text = places === 0 ? raw.replace(/\D/g, "") : raw.replace(/[^\d,]/g, "").replace(/,(?=.*,)/g, "");
    setTyping(text);
    const parsed = Number(text.replace(",", "."));
    if (text !== "" && Number.isFinite(parsed)) onChange(clamp(parsed));
  };

  return (
    <Root className={className} role="group" aria-label={label}>
      <Step type="button" aria-label={`Diminuir ${label}`} disabled={disabled || value <= min} onClick={() => onChange(clamp(value - step))}>
        −
      </Step>
      <Field type="text" inputMode={places > 0 ? "decimal" : "numeric"} aria-label={label} value={shown} disabled={disabled} onChange={(event) => type(event.target.value)} onBlur={() => setTyping(null)} />
      {unit && <Unit>{unit}</Unit>}
      <Step type="button" aria-label={`Aumentar ${label}`} disabled={disabled || value >= max} onClick={() => onChange(clamp(value + step))}>
        +
      </Step>
    </Root>
  );
}
