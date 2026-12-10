"use client";

import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { InfoIcon, SealCheckIcon, WarningCircleIcon, WarningIcon, type Icon } from "../icon";
import { useId, type ComponentPropsWithoutRef, type KeyboardEvent } from "react";
import { Button } from "../button";
import { Text } from "../text";
import { toastKindIcon, toastKindOf, toastToneOf, type ToastKind, type ToastTone } from "./kind";

export { toastKindIcon, toastKindOf, toastToneOf, type ToastKind, type ToastTone };

export type ToastAction = { label: string; onClick?: () => void };

export type ToastProps = Omit<ComponentPropsWithoutRef<"div">, "title" | "role"> & {
  title: string;
  description: string;
  /** Como a ação terminou, que é o que dá a cor. Sem ele, o título decide (`toastToneOf`). */
  tone?: ToastTone;
  /** A ação de que o toast fala, que é o que dá o ícone. Sem ela, o título decide (`toastKindOf`). */
  kind?: ToastKind;
  /** Um ícone fora da lista, para o caso raro que nenhuma ação cobre. */
  icon?: Icon;
  action?: ToastAction;
  state?: "open" | "closed";
  onDismiss: () => void;
};

export const defaultToastAction: ToastAction = { label: "Entendi" };

const toneIcon: Record<ToastTone, Icon> = {
  neutral: InfoIcon,
  info: InfoIcon,
  success: SealCheckIcon,
  warning: WarningCircleIcon,
  danger: WarningIcon,
};

const enter = keyframes`
  from {
    opacity: 0;
    transform: translateY(calc(var(--space-4) * -1)) scale(0.96);
  }
`;

const leave = keyframes`
  to {
    opacity: 0;
    transform: translateY(calc(var(--space-2) * -1)) scale(0.96);
  }
`;

const Root = styled.div`
  --toast-tone: var(--color-label-secondary);
  --toast-radius: var(--radius-xl);
  --toast-pad: var(--space-3);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--toast-pad) var(--toast-pad) var(--toast-pad) var(--space-4);
  color: var(--color-label);
  background-color: var(--glass-layer-bg);
  border: 0.0375rem solid var(--color-border);
  -webkit-backdrop-filter: var(--glass-layer-blur);
  backdrop-filter: var(--glass-layer-blur);
  border-radius: var(--toast-radius);
  box-shadow: var(--shadow-lg);
  pointer-events: auto;
  animation: ${enter} var(--duration-slow) var(--ease-spring) both;

  &[data-state="closed"] {
    animation: ${leave} var(--duration-base) var(--ease-standard) forwards;
    pointer-events: none;
  }

  &[data-tone="info"] { --toast-tone: var(--color-info); }
  &[data-tone="success"] { --toast-tone: var(--color-success); }
  &[data-tone="warning"] { --toast-tone: var(--color-warning); }
  &[data-tone="danger"] { --toast-tone: var(--color-danger); }

  @media (prefers-reduced-motion: reduce) {
    animation: none;

    &[data-state="closed"] {
      animation: none;
      opacity: 0;
    }
  }
`;

/* O ícone num azulejo tingido no tom: a cor diz como terminou antes de a pessoa ler, e o desenho diz o quê. */
const Glyph = styled.span`
  display: inline-grid;
  flex-shrink: 0;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  color: var(--toast-tone);
  line-height: 0;
  background-color: color-mix(in oklab, var(--toast-tone) 12%, transparent);
  border-radius: var(--radius-md);

  & svg {
    width: 1.25rem;
    height: 1.25rem;
    fill: currentColor;
  }
`;

const Body = styled.div`
  display: grid;
  gap: var(--space-half);
  min-width: 0;
`;

const Description = styled.p`
  margin: 0;
  font-size: var(--text-footnote);
  line-height: var(--leading-tight);
  letter-spacing: var(--tracking-tight);
  color: var(--color-label-secondary);
`;

export function Toast({
  title,
  description,
  tone: declaredTone,
  kind: declaredKind,
  icon,
  action = defaultToastAction,
  state = "open",
  onDismiss,
  onKeyDown,
  ...props
}: ToastProps) {
  const id = useId();
  const tone = declaredTone ?? toastToneOf(title);
  const kind = declaredKind ?? toastKindOf(title);
  const Glyphicon = icon ?? (kind ? toastKindIcon[kind] : toneIcon[tone]);
  const alert = tone === "danger" || tone === "warning";

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.key === "Escape") {
      event.stopPropagation();
      onDismiss();
    }
  };

  return (
    <Root
      role={alert ? "alert" : "status"}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      data-tone={tone}
      data-kind={kind ?? undefined}
      data-state={state}
      onKeyDown={handleKeyDown}
      {...props}
    >
      <Glyph aria-hidden="true">
        <Glyphicon weight="fill" />
      </Glyph>
      <Body>
        <Text id={`${id}-title`} as="p" variant="subheadline" weight="semibold" truncate>
          {title}
        </Text>
        <Description id={`${id}-description`}>{description}</Description>
      </Body>
      <Button
        size="sm"
        radius="md"
        variant={tone === "danger" ? "primary" : "secondary"}
        onClick={() => {
          action.onClick?.();
          onDismiss();
        }}
      >
        {action.label}
      </Button>
    </Root>
  );
}
