"use client";

import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { usePathname } from "next/navigation";
import { cloneElement, isValidElement, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { DropdownItem } from "@/components/ui/dropdown-menu";
import { CaretLeftIcon, CaretRightIcon, CheckIcon, MagnifyingGlassIcon, SlidersHorizontalIcon, XIcon, type Icon } from "@/components/ui/icon";
import { focusRing } from "@/components/ui/styles";
import { useTabList } from "@/hooks/use-tab-list";
import { usePublishListState } from "@/components/ui/list-state";
import { HeaderAction, type HeaderActionProps } from "../app-header/header-action";
import { HeaderSlot } from "../app-header/header-slot";
import { navLocation } from "../nav";
import { FilterDrawer } from "./filter-drawer";
import {
  FilterMark,
  OptionIdentity,
  chooseItem,
  filterHue,
  hiddenNotice,
  highlight,
  isEverything,
  isFilterSection,
  isOn,
  resetCommand,
  sectionHint,
  sectionIcon,
  sectionLabel,
  sectionValue,
  trimOptions,
  withoutAccents,
  type PageToolbarFilterSection,
} from "./filter-parts";

export type { PageToolbarFilterSection } from "./filter-parts";

export type PageToolbarSearch = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Nome do campo para leitor de tela, como "Buscar cliente". */
  label: string;
};

/** Um filtro fora do padrão: o glifo que o representa, o valor que a etiqueta mostra e o que tira só ele. */
export type PageToolbarFilter = { id: string; label: string; icon: Icon; onClear: () => void };

/** Um jeito de ver a lista, como grade ou tabela: o glifo é o que aparece no seletor. */
export type PageToolbarViewOption = { value: string; label: string; icon: ReactNode };

export type PageToolbarView = {
  value: string;
  options: PageToolbarViewOption[];
  onChange: (value: string) => void;
  /** Nome do grupo para leitor de tela, como "Jeito de ver a lista". */
  label: string;
};

export type PageToolbarProps = {
  /** Sem ela, a barra fica só com o botão Filtros e as etiquetas do que está aplicado: é o caso de um painel, que
   *  não tem lista para buscar (o `ocultarBusca` do refact do FAST ERP). */
  search?: PageToolbarSearch;
  /** As seções de filtro da tela: a busca lista todas ao ganhar foco, e a gaveta abre no botão Filtros. */
  filters?: PageToolbarFilterSection[];
  /** Os filtros em vigor: uma etiqueta para cada dentro do campo e a contagem no botão Filtros. */
  activeFilters?: PageToolbarFilter[];
  /** O seletor de visão, que sobe para o topo fixo; sem ele a página tem uma visão só. */
  view?: PageToolbarView;
  /** O que age sobre o que está marcado, como excluir: a página só passa quando há seleção. */
  selection?: ReactNode;
  /** A ação principal da página, como "Novo cliente". Sobe para o topo fixo. */
  action?: ReactNode;
};

/* A busca de quem não tem busca: a barra lê sempre o mesmo formato, e o campo só é desenhado quando ela existe. */
const NO_SEARCH: PageToolbarSearch = { value: "", onChange: () => undefined, placeholder: "", label: "" };

/** A tecla que leva o foco à busca de qualquer lugar da página, como nas ferramentas de trabalho. */
const SEARCH_KEY = "/";

/* Medidas da faixa de etiquetas do campo: quanto cada uma ocupa recolhida e aberta, e o que o campo guarda
   para digitar. É com elas que se decide quem recolhe para o glifo. */
const MIN_TYPING_WIDTH = 150;
const CHIP_WIDTH = 26;
const CHIP_GAP = 3;
const MAX_VALUE_WIDTH = 160;
const OPEN_CHIP_EXTRA = 27;
const FIXED_FIELD_PARTS = 8 + 26 + 18;

const openPanel = keyframes`
  from { opacity: 0; transform: translateY(-0.375rem) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;

const enterRow = keyframes`
  from { opacity: 0; transform: translateY(0.25rem); }
  to { opacity: 1; transform: translateY(0); }
`;

/* Quem está digitando em outro campo não perde a barra para o atalho. */
function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  align-items: stretch;
  width: 100%;

  & .bar__field {
    position: relative;
    display: flex;
    flex: 1 1 23.75rem;
    flex-wrap: nowrap;
    gap: calc(var(--space-1) + var(--space-half));
    align-items: center;
    min-width: 0;
    height: 2.25rem;
    padding: 0 var(--space-1);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background-color: var(--color-bg);
    transition: border-color var(--duration-fast) var(--ease-standard);

    &:focus-within {
      border-color: color-mix(in srgb, var(--color-label) 45%, transparent);
    }
  }

  /* A lupa mora numa placa fixa e discreta, com o mesmo canto do campo. */
  & .bar__lens {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 1.625rem;
    height: 1.625rem;
    border-radius: var(--radius-md);
    background: var(--color-fill-quaternary);
    color: color-mix(in srgb, var(--color-label) 70%, transparent);
    font-size: 0.875rem;
  }

  /* Só os filtros aplicados ficam aqui, com o fundo na cor do filtro e o valor. Faltando espaço, recolhem
     para o glifo um a um, do mais antigo para o mais novo. A folga em volta deixa o "x" do canto aparecer sem
     o corte do transbordo. */
  & .bar__chips {
    display: flex;
    flex: 0 1 auto;
    gap: ${CHIP_GAP}px;
    align-items: center;
    min-width: 0;
    margin: -0.3125rem;
    padding: 0.3125rem;
    overflow: hidden;
  }

  & .bar__chip {
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    height: 1.625rem;
    border-radius: var(--radius-md);
    background: color-mix(in srgb, var(--chip-hue) 15%, transparent);
    color: var(--color-label);
    font-size: var(--text-caption-1);
    white-space: nowrap;
    transition: background-color 0.22s var(--ease-standard);

    & button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      border: none;
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
      ${focusRing}
    }

    & .chip__open {
      height: 100%;
      padding: 0 var(--space-1);
      border-radius: var(--radius-md);
    }

    & .chip__mark {
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 1.125rem;
      height: 1.125rem;
      color: var(--chip-hue);
      font-size: 0.9375rem;
    }

    /* O valor e o "x" entram e saem deslizando: a largura vai de zero ao tamanho deles. */
    & .chip__value {
      max-width: 0;
      overflow: hidden;
      opacity: 0;
      text-overflow: ellipsis;
      transition:
        max-width 0.26s var(--ease-settle),
        margin 0.26s var(--ease-settle),
        opacity 0.18s var(--ease-standard);
    }

    & .chip__drop {
      width: 0;
      height: 100%;
      overflow: hidden;
      opacity: 0;
      border-radius: 0 var(--radius-md) var(--radius-md) 0;
      color: var(--color-label-secondary);
      font-size: 0.75rem;
      transition:
        width 0.26s var(--ease-settle),
        opacity 0.18s var(--ease-standard);

      &:hover {
        color: var(--color-label);
      }
    }

    /* Recolhida não tem onde pôr o "x": ele aparece no canto ao passar o mouse. */
    & .chip__remove {
      position: absolute;
      top: calc(var(--space-1) * -1);
      right: calc(var(--space-1) * -1);
      width: 0.875rem;
      height: 0.875rem;
      border-radius: var(--radius-full);
      background: var(--color-label);
      color: var(--color-bg);
      font-size: 0.5625rem;
      opacity: 0;
      transform: scale(0.6);
      pointer-events: none;
      transition:
        opacity 0.16s var(--ease-standard),
        transform 0.16s var(--ease-settle);
    }

    &:hover {
      background: color-mix(in srgb, var(--chip-hue) 24%, transparent);
    }

    &:hover .chip__remove,
    &:focus-within .chip__remove {
      opacity: 1;
      transform: scale(1);
      pointer-events: auto;
    }

    &[data-open="true"] {
      & .chip__value {
        max-width: ${MAX_VALUE_WIDTH / 16}rem;
        margin-left: calc(var(--space-1) + 0.0625rem);
        opacity: 1;
      }

      & .chip__drop {
        width: 1.375rem;
        opacity: 1;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      &,
      & .chip__value,
      & .chip__drop,
      & .chip__remove {
        transition: none;
      }
    }
  }

  & .bar__input {
    /* Sempre sobra onde digitar: as etiquetas é que encolhem. */
    flex: 1 0 ${MIN_TYPING_WIDTH / 16}rem;
    min-width: ${MIN_TYPING_WIDTH / 16}rem;
    height: 1.625rem;
    border: none;
    background: transparent;
    color: var(--color-label);
    font: inherit;
    font-size: var(--text-footnote);
    font-weight: var(--weight-medium);
    letter-spacing: -0.02em;

    &:focus {
      outline: none;
    }

    &::placeholder {
      color: var(--color-label-secondary);
      font-weight: var(--weight-regular);
    }

    /* Tira o "x" nativo do campo de busca: o limpar é o nosso. */
    &::-webkit-search-cancel-button,
    &::-webkit-search-decoration {
      display: none;
      appearance: none;
    }
  }

  & .bar__end {
    display: flex;
    flex-shrink: 0;
    gap: calc(var(--space-1) + var(--space-half));
    align-items: center;
    margin-left: auto;
  }

  & .bar__clear {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 1.375rem;
    height: 1.375rem;
    border: none;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--color-label-secondary);
    font-size: 0.9375rem;
    cursor: pointer;
    ${focusRing}

    &:hover {
      color: var(--color-label);
    }
  }

  /* Divisor entre o que se digita e o botão de filtros, com folga dos dois lados. */
  & .bar__divider {
    flex-shrink: 0;
    width: 1px;
    height: 1.125rem;
    margin: 0 var(--space-half);
    background: var(--color-border);
  }

  & .bar__filters {
    display: inline-flex;
    flex-shrink: 0;
    gap: calc(var(--space-1) + var(--space-half));
    align-items: center;
    height: 1.75rem;
    padding: 0 calc(var(--space-2) + var(--space-half));
    border: none;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--color-label);
    font: inherit;
    font-size: var(--text-footnote);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    cursor: pointer;
    ${focusRing}

    & svg {
      font-size: 0.9375rem;
    }

    &:hover {
      background: var(--color-fill-quaternary);
    }

    & .filters__count {
      min-width: 1rem;
      height: 1rem;
      padding: 0 var(--space-1);
      border-radius: var(--radius-full);
      background: var(--color-label);
      color: var(--color-bg);
      font-size: 0.625rem;
      font-weight: var(--weight-semibold);
      line-height: 1rem;
      text-align: center;
    }
  }

  /* Sugestões para o que está sendo digitado: cada linha com o glifo do filtro, o nome com o trecho digitado em
     destaque e de qual filtro ela é. */
  & .bar__suggestions {
    position: absolute;
    top: calc(100% + var(--space-1) + var(--space-half));
    left: 0;
    z-index: var(--z-dropdown);
    display: flex;
    flex-direction: column;
    gap: 1px;
    width: min(27.5rem, 100%);
    max-height: 22.5rem;
    padding: var(--space-1);
    overflow-y: auto;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-bg-grouped-secondary);
    box-shadow: var(--shadow-lg);
    transform-origin: top left;
    animation: ${openPanel} 0.18s var(--ease-settle);

    & > button {
      display: flex;
      gap: calc(var(--space-2) + var(--space-half));
      align-items: center;
      width: 100%;
      min-height: 2.625rem;
      padding: calc(var(--space-1) + 0.0625rem) var(--space-2);
      border: none;
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--color-label);
      font: inherit;
      text-align: left;
      cursor: pointer;
      animation: ${enterRow} 0.22s var(--ease-settle) both;
      animation-delay: calc(var(--order, 0) * 18ms);
      transition: background-color 0.1s var(--ease-standard);

      &:hover,
      &[data-active="true"] {
        background: var(--color-fill-quaternary);
      }
    }

    & > .suggestions__back {
      gap: var(--space-2);
      min-height: 2.125rem;
      font-size: var(--text-footnote);
      font-weight: var(--weight-semibold);
    }

    & > .suggestions__group {
      padding: calc(var(--space-1) + 0.1875rem) var(--space-2) calc(var(--space-1) + 0.0625rem);
      color: var(--color-label-secondary);
      font-size: var(--text-caption-1);
      font-weight: var(--weight-medium);
      line-height: 1;
    }

    & > .suggestions__empty {
      padding: calc(var(--space-3) + var(--space-half)) var(--space-2);
      color: var(--color-label-secondary);
      font-size: var(--text-footnote);
      text-align: center;
    }

    & .suggestions__text {
      display: flex;
      flex-direction: column;
      gap: var(--space-half);
      min-width: 0;

      & > span {
        overflow: hidden;
        font-size: var(--text-footnote);
        white-space: nowrap;
        text-overflow: ellipsis;
      }

      & > small {
        overflow: hidden;
        color: var(--color-label-secondary);
        font-size: var(--text-caption-1);
        white-space: nowrap;
        text-overflow: ellipsis;
      }

      & mark {
        background: transparent;
        color: inherit;
        font-weight: var(--weight-semibold);
      }
    }

    & .suggestions__current {
      flex-shrink: 0;
      max-width: 45%;
      margin-left: auto;
      padding: 0.1875rem var(--space-2);
      overflow: hidden;
      border-radius: var(--radius-full);
      background: color-mix(in srgb, var(--chip-hue) 14%, transparent);
      color: var(--color-label);
      font-size: var(--text-caption-1);
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    & .suggestions__end {
      flex-shrink: 0;
      margin-left: auto;
      color: var(--color-label-secondary);
      font-size: 0.875rem;
    }

    & .suggestions__current + .suggestions__end {
      margin-left: 0;
    }

    & > .suggestions__footer {
      display: flex;
      gap: var(--space-3);
      margin-top: var(--space-1);
      padding: var(--space-2) var(--space-2) var(--space-1);
      border-block-start: 1px solid color-mix(in srgb, var(--color-border) 60%, transparent);
      color: var(--color-label-secondary);
      font-size: var(--text-caption-2);

      & kbd {
        margin-right: var(--space-1);
        padding: 1px calc(var(--space-1) + 0.0625rem);
        border-radius: var(--radius-xs);
        background: var(--color-fill-quaternary);
        font: inherit;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      animation: none;

      & > button {
        animation: none;
      }
    }
  }

  & .bar__solo {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    justify-content: flex-end;
    min-width: 0;
  }

  & .bar__applied {
    display: flex;
    flex-wrap: wrap;
    gap: calc(var(--space-1) + var(--space-half));
    align-items: center;
    margin: 0 auto 0 0;
    padding: 0;
    list-style: none;
  }

  /* A etiqueta do filtro aplicado: o texto e o "x" num segmento de altura inteira, separado pelo fio. */
  & .bar__appliedChip {
    display: inline-flex;
    align-items: stretch;
    height: 1.5rem;
    overflow: hidden;
    font-size: var(--text-caption-1);
    color: var(--color-label-secondary);
    white-space: nowrap;
    background: var(--color-fill-quaternary);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);

    & .applied__text {
      display: inline-flex;
      gap: var(--space-1);
      align-items: center;
      padding: 0 var(--space-2);
      color: var(--color-label);
      font-weight: var(--weight-medium);

      & svg {
        color: var(--color-label-secondary);
        font-size: 0.8125rem;
      }
    }

    & .applied__remove {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.375rem;
      padding: 0;
      color: var(--color-label-secondary);
      font-size: 0.75rem;
      cursor: pointer;
      background: transparent;
      border: none;
      border-inline-start: 1px solid var(--color-border);
      ${focusRing}

      &:hover {
        color: var(--color-label);
      }
    }
  }

  /* Sem busca, o botão Filtros fica sozinho, vestido como o campo: fio, canto e altura de controle compacto. */
  & .bar__filtersSolo {
    display: inline-flex;
    flex-shrink: 0;
    gap: calc(var(--space-1) + var(--space-half));
    align-items: center;
    height: 1.875rem;
    padding: 0 calc(var(--space-2) + var(--space-half)) 0 calc(var(--space-2) + 0.0625rem);
    color: var(--color-label);
    font: inherit;
    font-size: var(--text-footnote);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    cursor: pointer;
    background: var(--color-bg);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    transition: background-color var(--duration-fast) var(--ease-standard);
    ${focusRing}

    & svg {
      font-size: 0.9375rem;
    }

    &:hover {
      background: var(--color-fill-quaternary);
    }

    & .filters__count {
      min-width: 1rem;
      height: 1rem;
      padding: 0 var(--space-1);
      border-radius: var(--radius-full);
      background: var(--color-label);
      color: var(--color-bg);
      font-size: 0.625rem;
      font-weight: var(--weight-semibold);
      line-height: 1rem;
      text-align: center;
    }
  }

  & .bar__selection {
    display: flex;
    flex-shrink: 0;
    align-items: center;
  }
`;

/* A cor de cada etiqueta e linha entra por classe gerada, e não por atributo de estilo, que a política de
   conteúdo barra. */
const Hue = styled.span<{ $hue: string }>`
  --chip-hue: ${({ $hue }) => $hue};
`;

const Order = styled.button<{ $order: number; $hue?: string }>`
  --order: ${({ $order }) => $order};
  ${({ $hue }) => ($hue ? `--chip-hue: ${$hue};` : "")}
`;

/* O seletor de visão no desenho do topo: uma placa discreta com os botões, o em vigor saltado. */
const ViewGroup = styled.div`
  display: inline-flex;
  gap: var(--space-half);
  padding: 0.1875rem;
  border-radius: var(--radius-md);
  background: var(--color-fill-quaternary);

  & button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.875rem;
    height: 1.625rem;
    padding: 0;
    border: none;
    border-radius: calc(var(--radius-md) - 0.0625rem);
    background: none;
    color: var(--color-label-secondary);
    font-size: 1rem;
    cursor: pointer;
    transition:
      background-color var(--duration-fast) var(--ease-standard),
      color var(--duration-fast) var(--ease-standard);
    ${focusRing}

    &:hover {
      color: var(--color-label);
    }

    &[aria-checked="true"] {
      background: var(--color-bg-grouped-secondary);
      color: var(--color-label);
      box-shadow:
        0 0 0 1px color-mix(in srgb, var(--color-border) 60%, transparent),
        var(--shadow-sm);
    }
  }
`;

type Row = { kind: "section"; section: PageToolbarFilterSection; index: number } | { kind: "option"; section: PageToolbarFilterSection; index: number; item: DropdownItem };

/** Acha a seção de onde um filtro em vigor saiu, para a etiqueta dele ganhar a mesma cor e abrir no lugar certo. */
function sectionOf(filter: PageToolbarFilter, sections: PageToolbarFilterSection[]) {
  const index = sections.findIndex((section) => section.id === filter.id || section.items.some((item) => item.id === filter.id || item.label === filter.label));
  return index >= 0 ? { index, section: sections[index] } : null;
}

// A barra logo abaixo do topo em toda lista da aplicação, no desenho do refact do FAST ERP: o campo de busca
// tomando a largura que sobra, com os filtros aplicados dentro dele como etiquetas na cor de cada filtro, o
// limpar e o botão Filtros na ponta. Com o campo em foco, a busca é a porta de todos os filtros da tela: vazio
// ela lista os filtros; digitando, casa nomes de filtro e opções. O botão abre a gaveta com tudo. O jeito de
// ver a lista e a ação principal sobem para o topo fixo; dentro de uma janela ficam aqui, porque o topo não
// fala daquela lista.
export function PageToolbar({ search: given, filters: declared = [], activeFilters = [], view, selection, action }: PageToolbarProps) {
  const filters = declared.filter(isFilterSection);
  const searchable = given !== undefined;
  const search: PageToolbarSearch = given ?? NO_SEARCH;
  const reset = resetCommand(declared);
  const barRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [inDialog, setInDialog] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [initialSection, setInitialSection] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [termInSection, setTermInSection] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);
  const recent = useRef<string[]>([]);

  useLayoutEffect(() => {
    setInDialog(Boolean(barRef.current?.closest('dialog, [role="dialog"], [aria-modal="true"]')));
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== SEARCH_KEY || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const viewValues = (view?.options ?? []).map((option) => option.value);
  const viewTabs = useTabList(viewValues, view?.value ?? "", (next) => view?.onChange(next), { as: "radio" });

  const inside = filters.find((section) => section.id === openSection);
  const term = withoutAccents((inside ? termInSection : search.value).trim());
  const trimmed = inside ? trimOptions(inside.items.filter((item) => !isEverything(item)), term) : null;
  const indexOf = (section: PageToolbarFilterSection) => filters.indexOf(section);

  const rows: Row[] = !focused
    ? []
    : inside && trimmed
      ? [...trimmed.chosen, ...trimmed.rest].map((item) => ({ kind: "option" as const, section: inside, index: indexOf(inside), item }))
      : [
          ...filters.filter((section) => !term || withoutAccents(sectionLabel(section)).includes(term)).map((section) => ({ kind: "section" as const, section, index: indexOf(section) })),
          ...(term
            ? filters.flatMap((section) =>
                section.items
                  .filter((item) => !isOn(item) && !isEverything(item) && withoutAccents(item.label).includes(term))
                  .map((item) => ({ kind: "option" as const, section, index: indexOf(section), item })),
              )
            : []
          ).slice(0, 12),
        ];

  const leaveSection = () => {
    setOpenSection(null);
    setTermInSection("");
    setActive(-1);
  };

  const openDrawer = (section: string | null = null) => {
    setInitialSection(section);
    setDrawerOpen(true);
  };

  const choose = (row: Row) => {
    setActive(-1);
    if (row.kind === "section") {
      setOpenSection(row.section.id);
      setTermInSection("");
      if (search.value) search.onChange("");
      return;
    }
    chooseItem(row.item);
    if (!inside && search.value) search.onChange("");
    if (row.item.kind !== "toggle") leaveSection();
  };

  const clearFilters = () => {
    if (reset) reset();
    else for (const filter of activeFilters) filter.onClear();
  };

  const clearAll = () => {
    search.onChange("");
    clearFilters();
  };

  /* Quais etiquetas mostram o valor. A conta usa a largura real de cada valor e do campo; a aplicada por
     último é a última a recolher. */
  const signature = activeFilters.map((filter) => `${filter.id}=${filter.label}`).join("|");
  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    const measure = () => {
      const nodes = [...field.querySelectorAll<HTMLElement>(".bar__chip")];
      const ids = nodes.map((node) => node.dataset.filter ?? "");
      recent.current = [...ids.filter((id) => !recent.current.includes(id)), ...recent.current.filter((id) => ids.includes(id))];
      let room =
        field.clientWidth -
        (endRef.current?.offsetWidth ?? 0) -
        FIXED_FIELD_PARTS -
        MIN_TYPING_WIDTH -
        nodes.length * CHIP_WIDTH -
        Math.max(nodes.length - 1, 0) * CHIP_GAP;
      const open: string[] = [];
      for (const id of recent.current) {
        const value = nodes.find((node) => node.dataset.filter === id)?.querySelector<HTMLElement>(".chip__value");
        const needs = Math.min(value?.scrollWidth ?? 0, MAX_VALUE_WIDTH) + OPEN_CHIP_EXTRA;
        if (room < needs) break;
        open.push(id);
        room -= needs;
      }
      setExpanded((current) => (current.join("|") === open.join("|") ? current : open));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(field);
    if (endRef.current) observer.observe(endRef.current);
    return () => observer.disconnect();
  }, [signature]);

  const hasQuery = Boolean(search.value) || activeFilters.length > 0 || reset !== null;

  /* O vazio da tabela desta página lê daqui: a página, o que foi buscado, os filtros e o caminho de criar, já no
     botão inteiro. A barra de dentro de uma janela não publica, porque o vazio de lá não fala da página. */
  const pathname = usePathname() ?? "";
  const location = navLocation(pathname);
  const fullAction = isValidElement<HeaderActionProps>(action) && action.type === HeaderAction ? cloneElement(action, { full: true }) : undefined;
  usePublishListState(
    inDialog
      ? null
      : {
          page: location ? { name: location.page.label, icon: location.page.icon } : undefined,
          term: search.value.trim(),
          filterCount: activeFilters.length,
          filterIcons: activeFilters.length > 0 ? activeFilters.map((filter) => filter.icon) : filters.map(sectionIcon),
          clear: clearAll,
          action: fullAction,
        },
  );

  const viewControl = view && (
    <ViewGroup aria-label={view.label} data-desktop-only="" {...viewTabs.listProps}>
      {view.options.map((option) => (
        <button key={option.value} type="button" {...viewTabs.tabProps(option.value)} aria-label={option.label} title={option.label} onClick={() => view.onChange(option.value)}>
          {option.icon}
        </button>
      ))}
    </ViewGroup>
  );

  return (
    <Bar ref={barRef}>
      {searchable ? (
        <div className="bar__field" ref={fieldRef}>
          <span className="bar__lens" aria-hidden="true">
            <MagnifyingGlassIcon />
          </span>

          {activeFilters.length > 0 && (
            <div className="bar__chips" role="group" aria-label="Filtros aplicados">
              {activeFilters.map((filter, position) => {
                const source = sectionOf(filter, filters);
                const open = expanded.includes(filter.id);
                const Glyph = filter.icon;
                return (
                  <Hue key={filter.id} className="bar__chip" data-filter={filter.id} data-open={open} $hue={filterHue(source?.index ?? position)}>
                    <button
                      type="button"
                      className="chip__open"
                      title={filter.label}
                      aria-label={`${filter.label}. Alterar`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => openDrawer(source?.section.id ?? null)}
                    >
                      <span className="chip__mark">
                        <Glyph aria-hidden="true" />
                      </span>
                      <span className="chip__value">{filter.label}</span>
                    </button>
                    <button
                      type="button"
                      className={open ? "chip__drop" : "chip__remove"}
                      aria-label={`Tirar o filtro ${filter.label}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={filter.onClear}
                    >
                      <XIcon aria-hidden="true" weight={open ? "regular" : "bold"} />
                    </button>
                  </Hue>
                );
              })}
            </div>
          )}

          <input
            ref={inputRef}
            className="bar__input"
            type="search"
            placeholder={inside ? `Buscar em ${sectionLabel(inside).toLowerCase()}` : search.placeholder}
            aria-label={search.label}
            aria-keyshortcuts={SEARCH_KEY}
            value={inside ? termInSection : search.value}
            autoComplete="off"
            aria-autocomplete={filters.length > 0 ? "list" : undefined}
            onChange={(event) => {
              setActive(-1);
              if (inside) setTermInSection(event.target.value);
              else search.onChange(event.target.value);
            }}
            onFocus={() => setFocused(true)}
            /* O clique numa sugestão acontece depois do blur: o atraso deixa ele chegar. */
            onBlur={() =>
              setTimeout(() => {
                setFocused(false);
                leaveSection();
              }, 150)
            }
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" && rows.length) {
                event.preventDefault();
                setActive((current) => (current + 1) % rows.length);
              } else if (event.key === "ArrowUp" && rows.length) {
                event.preventDefault();
                setActive((current) => (current <= 0 ? rows.length - 1 : current - 1));
              } else if (event.key === "Enter" && rows[active]) {
                event.preventDefault();
                choose(rows[active]);
              } else if (event.key === "Escape") {
                if (inside) leaveSection();
                else event.currentTarget.blur();
              } else if (event.key === "Backspace" && !event.currentTarget.value) {
                if (inside) leaveSection();
                else activeFilters.at(-1)?.onClear();
              }
            }}
          />

          <div className="bar__end" ref={endRef}>
            {hasQuery && (
              <button type="button" className="bar__clear" aria-label="Limpar busca e filtros" title="Limpar busca e filtros" onClick={clearAll}>
                <XIcon aria-hidden="true" />
              </button>
            )}
            {filters.length > 0 && <span className="bar__divider" aria-hidden="true" />}
            {filters.length > 0 && (
              <button
                type="button"
                className="bar__filters"
                aria-haspopup="dialog"
                aria-expanded={drawerOpen}
                aria-label={activeFilters.length > 0 ? `Filtros, ${activeFilters.length} em vigor` : "Filtros"}
                onClick={() => openDrawer()}
              >
                <SlidersHorizontalIcon aria-hidden="true" />
                Filtros
                {activeFilters.length > 0 && (
                  <span className="filters__count" aria-hidden="true">
                    {activeFilters.length}
                  </span>
                )}
              </button>
            )}
          </div>

          {focused && filters.length > 0 && (rows.length > 0 || inside) && (
            <div className="bar__suggestions" role="listbox" aria-label="Filtros" tabIndex={-1} onMouseDown={(event) => event.preventDefault()}>
              {inside ? (
                <button type="button" className="suggestions__back" onClick={leaveSection}>
                  <CaretLeftIcon aria-hidden="true" />
                  {sectionLabel(inside)}
                </button>
              ) : (
                <span className="suggestions__group">{term ? "Filtros e opções" : "Filtros desta tela"}</span>
              )}
              {inside && rows.length === 0 && <span className="suggestions__empty">Nada encontrado.</span>}
              {rows.map((row, position) => {
                if (row.kind === "section") {
                  const current = sectionValue(row.section);
                  return (
                    <Order
                      key={`section:${row.section.id}`}
                      type="button"
                      role="option"
                      aria-selected={position === active}
                      data-active={position === active}
                      $order={Math.min(position, 10)}
                      $hue={filterHue(row.index)}
                      onClick={() => choose(row)}
                    >
                      <FilterMark icon={sectionIcon(row.section)} index={row.index} />
                      <span className="suggestions__text">
                        <span>{highlight(sectionLabel(row.section), term)}</span>
                        <small>{sectionHint(row.section)}</small>
                      </span>
                      {current && <span className="suggestions__current">{current}</span>}
                      <CaretRightIcon aria-hidden="true" className="suggestions__end" />
                    </Order>
                  );
                }
                return (
                  <Order
                    key={`option:${row.section.id}:${row.item.id}`}
                    type="button"
                    role="option"
                    aria-selected={position === active}
                    data-active={position === active}
                    $order={Math.min(position, 10)}
                    onClick={() => choose(row)}
                  >
                    <OptionIdentity item={row.item} term={term} detail={inside ? undefined : sectionLabel(row.section)} />
                    {isOn(row.item) && <CheckIcon aria-hidden="true" className="suggestions__end" />}
                  </Order>
                );
              })}
              {Boolean(trimmed?.hidden) && <span className="suggestions__empty">{hiddenNotice(trimmed?.hidden ?? 0, Boolean(term))}</span>}
              <span className="suggestions__footer">
                <span>
                  <kbd>↑↓</kbd>navegar
                </span>
                <span>
                  <kbd>Enter</kbd>escolher
                </span>
                <span>
                  <kbd>Esc</kbd>
                  {inside ? "voltar" : "fechar"}
                </span>
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="bar__solo">
          {activeFilters.length > 0 && (
            <ul className="bar__applied" aria-label="Filtros aplicados">
              {activeFilters.map((filter) => {
                const Glyph = filter.icon;
                return (
                  <li key={filter.id} className="bar__appliedChip">
                    <span className="applied__text">
                      <Glyph aria-hidden="true" />
                      {filter.label}
                    </span>
                    <button type="button" className="applied__remove" aria-label={`Tirar o filtro ${filter.label}`} onClick={filter.onClear}>
                      <XIcon aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {filters.length > 0 && (
            <button
              type="button"
              className="bar__filtersSolo"
              aria-haspopup="dialog"
              aria-expanded={drawerOpen}
              aria-label={activeFilters.length > 0 ? `Filtros, ${activeFilters.length} em vigor` : "Filtros"}
              onClick={() => openDrawer()}
            >
              <SlidersHorizontalIcon aria-hidden="true" />
              Filtros
              {activeFilters.length > 0 && (
                <span className="filters__count" aria-hidden="true">
                  {activeFilters.length}
                </span>
              )}
            </button>
          )}
        </div>
      )}

      {selection && <div className="bar__selection">{selection}</div>}

      {viewControl && (
        <HeaderSlot position="view" inline={inDialog}>
          {viewControl}
        </HeaderSlot>
      )}

      {action && (
        <HeaderSlot position="action" inline={inDialog}>
          {action}
        </HeaderSlot>
      )}

      {filters.length > 0 && (
        <FilterDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          sections={filters}
          onClearAll={clearFilters}
          canClear={activeFilters.length > 0 || reset !== null}
          initialSection={initialSection}
        />
      )}
    </Bar>
  );
}
