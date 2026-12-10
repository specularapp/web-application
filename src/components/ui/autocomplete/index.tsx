"use client";

import styled from "@emotion/styled";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useExitGhost } from "@/hooks/use-exit-ghost";
import { useAnchoredPosition } from "@/hooks/use-anchored-position";
import { Input, type InputProps } from "../input";
import { popIn } from "../styles";

export type AutocompleteOption = {
  id: string;
  label: string;
  /** A logo ou o glifo antes do rótulo. */
  media?: ReactNode;
  /** O texto pequeno na outra ponta da linha, como a área da habilidade. */
  caption?: string;
};

export type AutocompleteProps = Omit<InputProps, "value" | "onChange" | "onSubmit" | "role" | "type"> & {
  value: string;
  onValueChange: (text: string) => void;
  /** As opções que batem com o que foi escrito, já filtradas e na ordem em que devem aparecer. */
  options: AutocompleteOption[];
  onPick: (option: AutocompleteOption) => void;
  /** O Enter sem opção marcada: quem usa decide o que fazer com o texto solto. */
  onEnter?: (text: string) => void;
  /** O nome da lista para leitores de tela. */
  listLabel: string;
};

const GAP = 6;
const ROW = 36;

/* A caixa portada para o corpo da página, na superfície dos painéis do `Listbox`: sólida, com fio e sombra. */
const Panel = styled.ul`
  position: fixed;
  z-index: var(--z-popover);
  display: grid;
  gap: var(--space-half, 2px);
  margin: 0;
  padding: var(--space-1) 0;
  list-style: none;
  background-color: var(--listbox-panel-bg, var(--color-bg-tertiary));
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
  transform-origin: top left;
  --slide: calc(var(--space-1) * -1);
  animation: ${popIn} var(--duration-fast) var(--ease-standard);

  &[data-placement="above"] {
    transform-origin: bottom left;
    --slide: var(--space-1);
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Option = styled.li`
  display: flex;
  gap: var(--space-2);
  align-items: center;
  min-height: 2.25rem;
  margin-inline: var(--space-1);
  padding: var(--space-1) var(--space-2);
  font-size: var(--text-subheadline);
  letter-spacing: var(--tracking-tight);
  color: var(--color-label);
  white-space: nowrap;
  cursor: pointer;
  border-radius: max(var(--radius-xs), calc(var(--radius-md) - var(--space-1)));
  transition: background-color var(--duration-fast) var(--ease-standard);

  &[aria-selected="true"] {
    background-color: var(--color-fill-quaternary);
  }
`;

const Media = styled.span`
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 1rem;
  height: 1rem;
  line-height: 0;

  & > * {
    width: 100%;
    height: 100%;
  }
`;

const Label = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const Caption = styled.span`
  flex-shrink: 0;
  font-size: var(--text-caption-1);
  color: var(--color-label-tertiary);
`;

const Anchor = styled.span`
  display: block;
  width: 100%;
`;

/**
 * O campo com complemento (2026-12-06, criado para as habilidades da conta, a pedido: "faça as opções em sugestão
 * aparecer conforme escreve no input e não aparecer todas, aparece meio como complemento"). Enquanto se escreve, as
 * opções que batem aparecem numa caixa colada embaixo do campo, a primeira já marcada; as setas andam, o Enter
 * escolhe a marcada (ou entrega o texto solto ao `onEnter` quando não há nenhuma) e o Esc fecha até a próxima letra.
 * O foco nunca sai do campo: as opções são apontadas por `aria-activedescendant`, e o clique numa delas não rouba
 * o foco, para dar para seguir escrevendo. Quem filtra é quem usa: o componente só desenha e navega.
 */
export function Autocomplete({ value, onValueChange, options, onPick, onEnter, listLabel, onFocus, onBlur, onKeyDown, ...props }: AutocompleteProps) {
  const listId = useId();
  const anchor = useRef<HTMLSpanElement>(null);
  const panelGhost = useExitGhost<HTMLElement>();
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(0);
  const open = focused && !dismissed && value.trim() !== "" && options.length > 0;
  const index = Math.min(active, options.length - 1);
  const current = open ? options[index] : undefined;
  /* A largura do campo, medida quando ele ganha foco ou muda: a caixa acompanha a largura dele. */
  const [width, setWidth] = useState(240);
  const measure = () => setWidth(anchor.current?.getBoundingClientRect().width ?? 240);
  const position = useAnchoredPosition(open, anchor, { width, height: options.length * ROW + 12, gap: GAP, lock: false });

  const write = (text: string) => {
    measure();
    setActive(0);
    setDismissed(false);
    onValueChange(text);
  };

  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index + step + options.length) % options.length);
    } else if (open && event.key === "Escape") {
      event.preventDefault();
      setDismissed(true);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (current) onPick(current);
      else onEnter?.(value);
      setActive(0);
    }
  };

  return (
    <Anchor ref={anchor}>
      <Input
        {...props}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={current ? `${listId}-${current.id}` : undefined}
        value={value}
        onFocus={(event) => {
          setFocused(true);
          measure();
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        onChange={(event) => write(event.target.value)}
        onKeyDown={keyDown}
      />
      {open &&
        position &&
        createPortal(
          <Panel ref={panelGhost} id={listId} role="listbox" aria-label={listLabel} data-placement={position.placement} style={{ top: position.top, left: position.left, width }}>
            {options.map((option, at) => (
              <Option
                key={option.id}
                id={`${listId}-${option.id}`}
                role="option"
                aria-selected={at === index}
                onMouseDown={(event) => event.preventDefault()}
                onPointerMove={() => setActive(at)}
                onClick={() => {
                  onPick(option);
                  setActive(0);
                }}
              >
                {option.media && <Media aria-hidden="true">{option.media}</Media>}
                <Label>{option.label}</Label>
                {option.caption && <Caption>{option.caption}</Caption>}
              </Option>
            ))}
          </Panel>,
          document.body,
        )}
    </Anchor>
  );
}
