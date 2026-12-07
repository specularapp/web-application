"use client";

import styled from "@emotion/styled";
import { useState } from "react";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import type { DropdownItem } from "@/components/ui/dropdown-menu";
import { CaretDownIcon, CheckIcon, MagnifyingGlassIcon } from "@/components/ui/icon";
import { focusRing } from "@/components/ui/styles";
import {
  FilterMark,
  OptionIdentity,
  chooseItem,
  hiddenNotice,
  isEverything,
  isMultiple,
  isOn,
  sectionIcon,
  sectionLabel,
  sectionValue,
  trimOptions,
  withoutAccents,
  type PageToolbarFilterSection,
} from "./filter-parts";

const SEARCH_FROM = 7;

const Body = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;

  & .drawer__scroll {
    flex: 1;
    min-height: 0;
    padding: var(--space-3) var(--space-4) var(--space-5);
    overflow-y: auto;
    scrollbar-width: thin;
  }

  & .drawer__section + .drawer__section {
    border-block-start: 1px solid color-mix(in srgb, var(--color-border) 70%, transparent);
  }

  & .drawer__head {
    display: flex;
    gap: calc(var(--space-2) + 0.1875rem);
    align-items: center;
    width: 100%;
    min-height: var(--touch-target);
    padding: calc(var(--space-3) + 0.0625rem) 0;
    border: none;
    background: transparent;
    color: var(--color-label);
    font: inherit;
    text-align: left;
    cursor: pointer;
    ${focusRing}
  }

  & .drawer__title {
    flex-shrink: 0;
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    letter-spacing: -0.01em;
    line-height: 1.2;
  }

  & .drawer__summary {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: var(--color-label-secondary);
    font-size: var(--text-footnote);
    text-align: right;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  & .drawer__caret {
    flex-shrink: 0;
    margin-left: auto;
    color: var(--color-label-secondary);
    font-size: 1.125rem;
    transition: transform 0.26s var(--ease-settle);
  }

  & .drawer__summary + .drawer__caret {
    margin-left: 0;
  }

  & .drawer__section[data-open="true"] .drawer__caret {
    transform: rotate(180deg);
  }

  /* Abre e fecha deslizando: a linha da grade vai de zero à altura do conteúdo. */
  & .drawer__fold {
    display: grid;
    grid-template-rows: 0fr;
    transition: grid-template-rows 0.28s var(--ease-settle);
  }

  & .drawer__section[data-open="true"] .drawer__fold {
    grid-template-rows: 1fr;
  }

  & .drawer__content {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space-2) + var(--space-half));
    min-height: 0;
    overflow: hidden;
    opacity: 0;
    transform: translateY(-0.25rem);
    transition:
      opacity var(--duration-base) var(--ease-standard),
      transform 0.26s var(--ease-settle);

    /* O respiro de baixo fica num filho: como recuo ele sobraria com a seção fechada. */
    &::after {
      content: "";
      height: calc(var(--space-1) + var(--space-half));
    }
  }

  & .drawer__section[data-open="true"] .drawer__content {
    opacity: 1;
    transform: none;
  }

  @media (prefers-reduced-motion: reduce) {
    & .drawer__fold,
    & .drawer__content,
    & .drawer__caret {
      transition: none;
    }
  }

  & .drawer__search {
    display: flex;
    flex-shrink: 0;
    gap: calc(var(--space-1) + 0.1875rem);
    align-items: center;
    height: 2.25rem;
    padding: 0 calc(var(--space-2) + var(--space-half));
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    color: var(--color-label-secondary);
    font-size: 0.9375rem;
    transition: border-color var(--duration-fast) var(--ease-standard);

    &:focus-within {
      border-color: color-mix(in srgb, var(--color-label) 45%, transparent);
    }

    & input {
      flex: 1;
      min-width: 0;
      border: none;
      background: transparent;
      color: var(--color-label);
      font: inherit;
      font-size: var(--text-footnote);

      &:focus {
        outline: none;
      }
    }

    & > small {
      flex-shrink: 0;
      font-size: var(--text-caption-1);
    }
  }

  & .drawer__options {
    display: flex;
    flex-direction: column;
    gap: 1px;
    max-height: 20rem;
    overflow-y: auto;
    scrollbar-width: thin;
  }

  & .drawer__group {
    padding: var(--space-2) var(--space-2) var(--space-1);
    color: var(--color-label-secondary);
    font-size: var(--text-caption-1);
    font-weight: var(--weight-medium);
    line-height: 1;
  }

  & .drawer__option {
    display: flex;
    flex-shrink: 0;
    gap: calc(var(--space-2) + var(--space-half));
    align-items: center;
    width: 100%;
    min-height: var(--touch-target);
    padding: calc(var(--space-1) + 0.0625rem) var(--space-2);
    border: none;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--color-label);
    font: inherit;
    font-size: var(--text-subheadline);
    text-align: left;
    cursor: pointer;
    transition: background-color 0.1s var(--ease-standard);
    ${focusRing}

    &:hover {
      background: var(--color-fill-quaternary);
    }

    &[aria-selected="true"] {
      font-weight: var(--weight-medium);
    }
  }

  /* O marcador da opção: redondo quando só uma vale, quadrado quando valem várias. */
  & .drawer__tick {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 1.125rem;
    height: 1.125rem;
    border: 1.5px solid var(--color-separator);
    border-radius: calc(var(--radius-xs) + 0.0625rem);
    color: var(--color-bg);
    font-size: 0.75rem;
    transition:
      background-color var(--duration-fast) var(--ease-standard),
      border-color var(--duration-fast) var(--ease-standard);

    &[data-round="true"] {
      border-radius: var(--radius-full);
    }
  }

  & .drawer__option[aria-selected="true"] .drawer__tick {
    border-color: var(--color-label);
    background: var(--color-label);
  }

  & .drawer__empty {
    padding: calc(var(--space-3) + var(--space-half)) var(--space-2);
    color: var(--color-label-secondary);
    font-size: var(--text-footnote);
    text-align: center;
  }

  & .drawer__footer {
    display: flex;
    flex-shrink: 0;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    padding-block-end: max(var(--space-3), env(safe-area-inset-bottom));
    border-block-start: 1px solid var(--color-border);

    & button {
      flex: 1 1 0;
      height: var(--touch-target);
      border-radius: var(--radius-md);
      font: inherit;
      font-size: var(--text-footnote);
      font-weight: var(--weight-medium);
      cursor: pointer;
      transition:
        opacity var(--duration-fast) var(--ease-standard),
        background-color var(--duration-fast) var(--ease-standard);
      ${focusRing}

      &:disabled {
        opacity: 0.5;
        cursor: default;
      }
    }

    & .drawer__clear {
      border: 1px solid var(--color-border);
      background: transparent;
      color: var(--color-label);

      &:hover:not(:disabled) {
        background: var(--color-fill-quaternary);
      }
    }

    & .drawer__done {
      border: none;
      background: var(--color-label);
      color: var(--color-bg);

      &:hover {
        opacity: 0.88;
      }
    }
  }
`;

function OptionList({ section }: { section: PageToolbarFilterSection }) {
  const [term, setTerm] = useState("");
  const name = sectionLabel(section);
  const multiple = isMultiple(section);
  const searchable = section.items.length >= SEARCH_FROM;
  const search = withoutAccents(term.trim());
  const everything = section.items.filter(isEverything);
  const real = section.items.filter((item) => !isEverything(item));
  /* Sem busca, as escolhidas sobem para o topo: numa lista longa elas ficam à mão. */
  const { chosen, rest, hidden } = trimOptions(real, search);
  const found = chosen.length + rest.length + hidden;

  const row = (item: DropdownItem) => (
    <button key={item.id} type="button" role="option" aria-selected={isOn(item)} className="drawer__option" onClick={() => chooseItem(item)}>
      <OptionIdentity item={item} term={search} size={30} />
      <span className="drawer__tick" data-round={!multiple}>
        {isOn(item) && <CheckIcon aria-hidden="true" weight="bold" />}
      </span>
    </button>
  );

  return (
    <>
      {searchable && (
        <label className="drawer__search">
          <MagnifyingGlassIcon aria-hidden="true" />
          <input type="text" value={term} placeholder={`Buscar em ${name.toLowerCase()}`} aria-label={`Buscar em ${name}`} onChange={(event) => setTerm(event.target.value)} />
          <small>{found}</small>
        </label>
      )}
      <div className="drawer__options" role="listbox" aria-label={name} aria-multiselectable={multiple}>
        {!search && everything.map(row)}
        {chosen.length > 0 && rest.length > 0 && <span className="drawer__group">{chosen.length === 1 ? "Escolhido" : `Escolhidos (${chosen.length})`}</span>}
        {chosen.map(row)}
        {chosen.length > 0 && rest.length > 0 && <span className="drawer__group">Todas as opções</span>}
        {rest.map(row)}
        {hidden > 0 && <div className="drawer__empty">{hiddenNotice(hidden, Boolean(search))}</div>}
        {found === 0 && <div className="drawer__empty">Nada encontrado.</div>}
      </div>
    </>
  );
}

export type FilterDrawerProps = {
  open: boolean;
  onClose: () => void;
  sections: PageToolbarFilterSection[];
  onClearAll: () => void;
  canClear: boolean;
  /** O filtro que já deve vir aberto, quando quem abriu foi a etiqueta dele na busca. */
  initialSection?: string | null;
};

/** A gaveta com todos os filtros da tela: uma seção aberta por vez, e o rodapé para limpar ou voltar à lista. */
export function FilterDrawer({ open, onClose, sections, onClearAll, canClear, initialSection = null }: FilterDrawerProps) {
  const [openSection, setOpenSection] = useState<string | null>(initialSection);
  /* O conteúdo de uma seção só é montado na primeira vez que ela abre; depois fica, para a animação de
     fechar ter o que mostrar. */
  const [mounted, setMounted] = useState<string[]>(initialSection ? [initialSection] : []);
  const [lastOpen, setLastOpen] = useState(open);

  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setOpenSection(initialSection);
      if (initialSection && !mounted.includes(initialSection)) setMounted([...mounted, initialSection]);
    }
  }

  const toggle = (id: string) => {
    const next = openSection === id ? null : id;
    setOpenSection(next);
    if (next && !mounted.includes(next)) setMounted([...mounted, next]);
  };

  return (
    <Dialog open={open} onClose={onClose} label="Filtros" placement="end" size="sm">
      <DialogHeader title="Filtros" onClose={onClose} />
      <Body>
        <div className="drawer__scroll">
          {sections.map((section, index) => {
            const expanded = openSection === section.id;
            const summary = sectionValue(section);
            return (
              <section key={section.id} className="drawer__section" data-open={expanded}>
                <button type="button" className="drawer__head" aria-expanded={expanded} onClick={() => toggle(section.id)}>
                  <FilterMark icon={sectionIcon(section)} index={index} size={30} />
                  <span className="drawer__title">{sectionLabel(section)}</span>
                  {summary && <span className="drawer__summary">{summary}</span>}
                  <CaretDownIcon aria-hidden="true" className="drawer__caret" />
                </button>
                <div className="drawer__fold">
                  <div className="drawer__content" inert={!expanded}>
                    {mounted.includes(section.id) && <OptionList section={section} />}
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        <div className="drawer__footer">
          <button type="button" className="drawer__clear" disabled={!canClear} onClick={onClearAll}>
            Limpar tudo
          </button>
          <button type="button" className="drawer__done" onClick={onClose}>
            Ver resultados
          </button>
        </div>
      </Body>
    </Dialog>
  );
}
