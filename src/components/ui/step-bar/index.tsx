"use client";

import styled from "@emotion/styled";

export type StepBarItem<T extends string> = { id: T; label: string; hint?: string };

export type StepBarProps<T extends string> = {
  /** Nome da faixa para leitor de tela: "Etapas do contrato". */
  label: string;
  steps: readonly StepBarItem<T>[];
  current: T;
  onChange: (step: T) => void;
  className?: string;
};

const Bar = styled.nav`
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  border-block-end: 0.0375rem solid var(--color-border);
`;

const Step = styled.button`
  display: flex;
  gap: var(--space-2);
  align-items: center;
  justify-content: center;
  min-width: 0;
  height: 2.5rem;
  padding: 0;
  font: inherit;
  font-size: var(--text-footnote);
  font-weight: var(--weight-medium);
  letter-spacing: var(--tracking-tight);
  color: var(--color-label-secondary);
  cursor: pointer;
  background-color: transparent;
  border: 0;
  transition:
    background-color var(--duration-fast) var(--ease-standard),
    color var(--duration-fast) var(--ease-standard);

  & + & {
    border-inline-start: 0.0375rem solid var(--color-border);
  }

  @media (hover: hover) {
    &:not([data-current]):hover {
      color: var(--color-label);
      background-color: var(--color-fill-quaternary);
    }
  }

  &:focus-visible {
    outline: 0.125rem solid var(--color-focus);
    outline-offset: -0.125rem;
  }

  &[data-current] {
    color: var(--color-label);
    background-color: var(--color-fill-quaternary);
  }

  @media (pointer: coarse) {
    height: var(--touch-target);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const Mark = styled.span`
  color: var(--color-label-tertiary);

  [data-current] > & {
    color: var(--color-label-secondary);
  }
`;

/**
 * As etapas de um editor numa faixa de ponta a ponta, uma fatia igual para cada, com um fio só entre elas: o
 * número apagado e o nome no meio, o que se faz ali na dica. A etapa atual fica preenchida.
 */
export function StepBar<T extends string>({ label, steps, current, onChange, className }: StepBarProps<T>) {
  return (
    <Bar className={className} aria-label={label}>
      {steps.map((entry, index) => (
        <Step key={entry.id} type="button" title={entry.hint} data-current={entry.id === current || undefined} aria-current={entry.id === current ? "step" : undefined} onClick={() => onChange(entry.id)}>
          <Mark aria-hidden="true">{index + 1}</Mark>
          {entry.label}
        </Step>
      ))}
    </Bar>
  );
}
