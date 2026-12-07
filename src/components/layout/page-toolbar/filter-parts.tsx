"use client";

import styled from "@emotion/styled";
import type { ReactNode } from "react";
import type { DropdownItem, DropdownSection } from "@/components/ui/dropdown-menu";
import { SlidersHorizontalIcon, type Icon } from "@/components/ui/icon";

/** Uma seção do menu de filtros, com o glifo que a representa na busca e na gaveta. */
export type PageToolbarFilterSection = DropdownSection & { icon?: Icon };

/* Cada filtro tem a sua cor, pela ordem em que a tela os declara. Ela pinta só o traço do glifo do filtro e o
   fundo da etiqueta aplicada; a paleta é a categórica da casa. */
const HUES = [
  "var(--sys-blue)",
  "var(--sys-indigo)",
  "var(--sys-green)",
  "var(--sys-orange)",
  "var(--sys-pink)",
  "var(--sys-teal)",
  "var(--sys-yellow)",
  "var(--sys-red)",
];

export const filterHue = (index: number) => HUES[Math.max(0, index) % HUES.length];

/* A cor de uma opção sai do nome, e não da posição: a mesma opção tem a mesma cor em toda tela. */
function hueOfName(label: string) {
  let sum = 0;
  for (const letter of label) sum = (sum * 31 + letter.charCodeAt(0)) % 9973;
  return HUES[sum % HUES.length];
}

export const withoutAccents = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const EVERYTHING = /^(tod[oa]s?|qualquer)\b/i;

export const isToggle = (item: DropdownItem) => item.kind === "toggle";
export const isOn = (item: DropdownItem) => (item.kind === "toggle" ? item.checked : Boolean(item.selected));
export const isEverything = (item: DropdownItem) => item.kind !== "toggle" && EVERYTHING.test(item.label);

export function chooseItem(item: DropdownItem) {
  if (item.kind === "toggle") item.onChange(!item.checked);
  else item.onSelect?.();
}

/** Seção que filtra de fato: tem interruptor ou item que marca. A que só traz comandos, como "Limpar
 *  filtros", não vira filtro na busca nem na gaveta: o limpar de lá é o da própria barra. */
export const isFilterSection = (section: PageToolbarFilterSection) =>
  section.items.some((item) => item.kind === "toggle" || item.selected !== undefined);

/** O "Limpar filtros" que a tela declarou, quando há: ele sabe voltar aos padrões dela, e não só tirar etiquetas. */
export function resetCommand(sections: PageToolbarFilterSection[]) {
  for (const section of sections) {
    if (isFilterSection(section)) continue;
    const item = section.items.find((candidate) => candidate.kind !== "toggle" && /^limpar/i.test(candidate.label));
    if (item && item.kind !== "toggle" && item.onSelect) return item.onSelect;
  }
  return null;
}

/** Seção de interruptores vale por vários de uma vez; a de itens marcados é escolha única. */
export const isMultiple = (section: PageToolbarFilterSection) => section.items.some(isToggle);

export const sectionLabel = (section: PageToolbarFilterSection) => section.label ?? section.items[0]?.label ?? "Opções";

export const sectionIcon = (section: PageToolbarFilterSection): Icon =>
  section.icon ?? section.items.find((item) => item.icon)?.icon ?? SlidersHorizontalIcon;

/** O que a seção tem em vigor, em poucas palavras. Escolher "Todos" não é filtrar. */
export function sectionValue(section: PageToolbarFilterSection) {
  const names = section.items.filter((item) => isOn(item) && !isEverything(item)).map((item) => item.label);
  return names.length > 2 ? `${names.slice(0, 2).join(", ")} +${names.length - 2}` : names.join(", ");
}

/** O que a seção oferece, para a linha dela na busca. */
export function sectionHint(section: PageToolbarFilterSection) {
  if (section.items.length === 1 && isToggle(section.items[0])) return "Ligar ou desligar";
  const count = section.items.filter((item) => !isEverything(item)).length;
  return `${count} ${count === 1 ? "opção" : "opções"}`;
}

/* Lista com mais opções que isto não aparece inteira: as escolhidas, algumas a mais e o resto pela busca. */
const OPTION_LIMIT = 10;
const OPTIONS_IN_VIEW = 6;

/** `term` já vem sem acento. `hidden` é quanto ficou de fora e só a busca alcança. */
export function trimOptions(items: DropdownItem[], term: string) {
  const matches = term ? items.filter((item) => withoutAccents(item.label).includes(term)) : items;
  const chosen = term ? [] : matches.filter(isOn);
  const rest = term ? matches : matches.filter((item) => !isOn(item));
  if (items.length <= OPTION_LIMIT) return { chosen, rest, hidden: 0 };
  const fits = term ? OPTION_LIMIT : Math.max(OPTIONS_IN_VIEW - chosen.length, 3);
  return { chosen, rest: rest.slice(0, fits), hidden: Math.max(rest.length - fits, 0) };
}

export const hiddenNotice = (hidden: number, searching: boolean) =>
  searching
    ? `Mais ${hidden} ${hidden === 1 ? "resultado" : "resultados"}. Continue digitando.`
    : `Mais ${hidden} ${hidden === 1 ? "opção" : "opções"}. Digite para buscar.`;

/** O rótulo com o trecho digitado em destaque, sem ligar para acento nem maiúscula. */
export function highlight(label: string, term: string): ReactNode {
  const start = term ? withoutAccents(label).indexOf(term) : -1;
  if (start < 0) return label;
  return (
    <>
      {label.slice(0, start)}
      <mark>{label.slice(start, start + term.length)}</mark>
      {label.slice(start + term.length)}
    </>
  );
}

const Mark = styled.span<{ $hue: string; $size: number }>`
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: ${({ $size }) => $size / 16}rem;
  height: ${({ $size }) => $size / 16}rem;
  color: ${({ $hue }) => $hue};
  font-size: ${({ $size }) => (($size / 16) * 0.66).toFixed(3)}rem;

  &[data-initials] {
    border-radius: var(--radius-md);
    background: var(--color-fill-quaternary);
    font-size: var(--text-caption-2);
    font-weight: var(--weight-semibold);
    letter-spacing: 0.01em;
    line-height: 1;
  }

  &[data-media] {
    font-size: inherit;
  }
`;

/** O glifo do filtro, sem fundo, com o traço na cor dele. A caixa só alinha as linhas. */
export function FilterMark({ icon: Glyph, index, size = 28 }: { icon: Icon; index: number; size?: number }) {
  return (
    <Mark aria-hidden="true" $hue={filterHue(index)} $size={size}>
      <Glyph />
    </Mark>
  );
}

const CONNECTORS = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "em", "com", "por"]);

function initialsOf(label: string) {
  const number = /^\W*(\d+)/.exec(label.trim());
  if (number) return number[1].slice(0, 3);
  const words = label
    .trim()
    .split(/[\s/-]+/)
    .filter((word) => word && !CONNECTORS.has(word.toLowerCase()));
  const letters = words.length > 1 ? `${words[0][0]}${words[1][0]}` : (words[0] ?? label).slice(0, 2);
  return letters.toUpperCase();
}

/** A marca de uma opção, para as opções de um filtro não saírem todas iguais: o desenho que a tela mandou,
 *  o glifo na cor do nome, ou a sigla colorida. */
export function OptionMark({ item, size = 28 }: { item: DropdownItem; size?: number }) {
  const hue = hueOfName(item.label);
  if (item.media) {
    return (
      <Mark aria-hidden="true" $hue={hue} $size={size} data-media="">
        {item.media}
      </Mark>
    );
  }
  if (item.icon) {
    const Glyph = item.icon;
    return (
      <Mark aria-hidden="true" $hue={hue} $size={size}>
        <Glyph />
      </Mark>
    );
  }
  return (
    <Mark aria-hidden="true" $hue={hue} $size={size} data-initials="">
      {initialsOf(item.label)}
    </Mark>
  );
}

const Identity = styled.span`
  display: inline-flex;
  flex: 1;
  gap: calc(var(--space-2) + var(--space-half));
  align-items: center;
  min-width: 0;

  & > .identity__text {
    display: flex;
    flex-direction: column;
    gap: var(--space-half);
    min-width: 0;
    text-align: left;

    & > span,
    & > small {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    & > small {
      color: var(--color-label-secondary);
      font-size: var(--text-caption-1);
      font-weight: var(--weight-regular);
    }

    & mark {
      background: transparent;
      color: inherit;
      font-weight: var(--weight-semibold);
    }
  }
`;

/** Uma opção de filtro: a marca, o nome e uma linha de apoio (de qual filtro ela é). */
export function OptionIdentity({ item, term = "", detail, size = 28 }: { item: DropdownItem; term?: string; detail?: string; size?: number }) {
  return (
    <Identity>
      <OptionMark item={item} size={size} />
      <span className="identity__text">
        <span>{highlight(item.label, term)}</span>
        {detail && <small>{detail}</small>}
      </span>
    </Identity>
  );
}
