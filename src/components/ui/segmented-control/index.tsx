"use client";

import styled from "@emotion/styled";
import type { ReactNode } from "react";
import { useTabList } from "@/hooks/use-tab-list";

export type SegmentedOption<T extends string> = { value: T; label: ReactNode; title?: string };

export type SegmentedControlProps<T extends string> = {
  /** Nome do grupo para leitor de tela. */
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  className?: string;
};

const Group = styled.div`
  display: inline-flex;
  flex-shrink: 0;
  gap: var(--space-half);
  max-width: 100%;
  padding: var(--space-half);
  border: 0.0375rem solid var(--color-border);
  border-radius: var(--radius-md);
`;

const Option = styled.button`
  display: inline-flex;
  gap: var(--space-1);
  align-items: center;
  justify-content: center;
  min-width: 2rem;
  height: 1.75rem;
  padding: 0 var(--space-2);
  font: inherit;
  font-size: var(--text-caption-1);
  font-weight: var(--weight-medium);
  color: var(--color-label-secondary);
  white-space: nowrap;
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: var(--radius-sm);
  transition:
    background-color var(--duration-fast) var(--ease-standard),
    color var(--duration-fast) var(--ease-standard);

  svg {
    width: 1rem;
    height: 1rem;
  }

  &[data-on] {
    color: var(--color-label);
    background-color: var(--color-fill-tertiary);
  }

  @media (hover: hover) {
    &:not([data-on]):hover {
      color: var(--color-label);
      background-color: var(--color-fill-quaternary);
    }
  }

  &:focus-visible {
    outline: 0.125rem solid var(--color-focus);
    outline-offset: 0.0625rem;
  }

  @media (pointer: coarse) {
    min-width: var(--touch-target);
    height: var(--touch-target);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

/** A escolha entre poucas opções lado a lado, numa caixa com o fio da casa e o teclado da fila de rádios. */
export function SegmentedControl<T extends string>({ label, value, options, onChange, className }: SegmentedControlProps<T>) {
  const values = options.map((option) => option.value);
  const tabs = useTabList(values, value, onChange, { as: "radio" });

  return (
    <Group className={className} aria-label={label} {...tabs.listProps}>
      {options.map((option) => (
        <Option key={option.value} type="button" {...tabs.tabProps(option.value)} title={option.title} data-on={option.value === value || undefined} onClick={() => onChange(option.value)}>
          {option.label}
        </Option>
      ))}
    </Group>
  );
}
