"use client";

import styled from "@emotion/styled";
import type { Route } from "next";
import Link from "next/link";
import type { MouseEventHandler } from "react";
import { CheckIcon, PaperPlaneTiltIcon, PlusIcon, type Icon } from "@/components/ui/icon";
import { focusRing } from "@/components/ui/styles";

const actionLook = `
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: calc(var(--space-1) + var(--space-half));
  height: 2rem;
  padding: 0 calc(var(--space-3) + 0.0625rem) 0 calc(var(--space-2) + var(--space-half));
  border: none;
  border-radius: var(--radius-md);
  background: var(--color-label);
  color: var(--color-bg);
  font: inherit;
  font-size: var(--text-footnote);
  font-weight: var(--weight-medium);
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  transition: opacity var(--duration-fast) var(--ease-standard);

  &:hover {
    opacity: 0.86;
  }

  &:disabled,
  &[aria-disabled="true"] {
    opacity: 0.5;
    cursor: not-allowed;
  }

  & svg {
    flex-shrink: 0;
    font-size: 0.9375rem;
  }

  /* A secundária, ao lado da principal: a mesma medida e o mesmo canto, só com o fio, para as duas lerem como par. */
  &[data-variant="secondary"] {
    background: transparent;
    color: var(--color-label);
    box-shadow: inset 0 0 0 0.0625rem var(--color-border);
  }

  &[data-variant="secondary"]:hover {
    opacity: 1;
    background: var(--color-fill-quaternary);
  }

  /* No toque o alvo cresce até a medida da casa sem mudar o desenho. */
  @media (pointer: coarse) {
    &::after {
      content: "";
      position: absolute;
      inset: calc((2rem - var(--touch-target)) / 2) 0;
    }
  }
`;

const ActionButton = styled.button`
  ${actionLook}
  ${focusRing}
`;

const ActionLink = styled(Link)`
  ${actionLook}
  ${focusRing}
`;

/* O glifo segue o verbo da ação. Criar alguma coisa, que é quase tudo, leva o "+". */
const ICON_BY_VERB: Record<string, Icon> = {
  enviar: PaperPlaneTiltIcon,
  emitir: PaperPlaneTiltIcon,
  disparar: PaperPlaneTiltIcon,
  aprovar: CheckIcon,
};

const firstWord = (text: string) => text.trim().split(/\s+/)[0] ?? "";

export type HeaderActionProps = {
  /** O botão mostra só a primeira palavra; o rótulo inteiro fica na dica e na voz. */
  label: string;
  /** Mostra o rótulo inteiro: fora do topo há espaço para ele. */
  full?: boolean;
  icon?: Icon;
  href?: Route;
  disabled?: boolean;
  /** Enquanto a ação corre, o botão fica travado e avisa que está ocupado. */
  loading?: boolean;
  /** `secondary`: a ação de apoio ao lado da principal, só com o fio, na mesma medida. */
  variant?: "primary" | "secondary";
  onClick?: MouseEventHandler<HTMLElement>;
};

/** A ação principal da página, no topo fixo: o botão cheio, compacto, com o verbo e o glifo dele. */
export function HeaderAction({ label, full = false, icon, href, disabled = false, loading = false, variant = "primary", onClick }: HeaderActionProps) {
  const short = firstWord(label);
  const Glyph = icon ?? ICON_BY_VERB[short.toLowerCase()] ?? PlusIcon;
  const content = (
    <>
      <Glyph aria-hidden="true" weight="bold" />
      {full ? label : short}
    </>
  );

  if (href && !disabled && !loading) {
    return (
      <ActionLink href={href} title={label} aria-label={label} data-variant={variant} onClick={onClick}>
        {content}
      </ActionLink>
    );
  }

  return (
    <ActionButton type="button" title={label} aria-label={label} data-variant={variant} disabled={disabled || loading} aria-busy={loading || undefined} onClick={onClick}>
      {content}
    </ActionButton>
  );
}
