"use client";

import styled from "@emotion/styled";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useSyncExternalStore } from "react";
import { CaretLeftIcon, CaretRightIcon, MagnifyingGlassIcon } from "@/components/ui/icon";
import { focusRing } from "@/components/ui/styles";
import { useCommandKey } from "@/hooks/use-command-key";
import { requestCommandPalette } from "../command-palette/trigger";
import { navLocation } from "../nav";
import { useHeaderSlotRegister } from "./header-slot";

export { HeaderSlot, HeaderSlotProvider, type HeaderSlotPosition } from "./header-slot";
export { HeaderAction, type HeaderActionProps } from "./header-action";

const MAX_STEPS = 3;
const TITLE_SUFFIX = / \| [^|]+$/;

type Step = { label: string; href?: Route };

/* O navegador sabe se há para onde voltar ou avançar; onde ele não conta, as setas ficam ligadas. A leitura
   é guardada como texto curto ("11", "10"...) para o React comparar a foto sem criar objeto novo. */
type NavigationApi = { canGoBack?: boolean; canGoForward?: boolean } & Pick<EventTarget, "addEventListener" | "removeEventListener">;

const browserNavigation = () => (window as { navigation?: NavigationApi }).navigation;

function subscribeHistory(change: () => void) {
  const navigation = browserNavigation();
  navigation?.addEventListener("currententrychange", change);
  return () => navigation?.removeEventListener("currententrychange", change);
}

const readHistory = () => {
  const navigation = browserNavigation();
  return `${navigation?.canGoBack === false ? 0 : 1}${navigation?.canGoForward === false ? 0 : 1}`;
};

/* O nome que a própria página deu a si, sem o nome do produto, para o último passo de uma ficha. */
function subscribeTitle(change: () => void) {
  const head = document.querySelector("head");
  if (!head) return () => undefined;
  const observer = new MutationObserver(change);
  observer.observe(head, { subtree: true, childList: true, characterData: true });
  return () => observer.disconnect();
}

const readTitle = () => document.title.replace(TITLE_SUFFIX, "").trim();

const Bar = styled.header`
  display: flex;
  flex-shrink: 0;
  gap: var(--space-2);
  align-items: center;
  justify-content: space-between;
  height: 2.75rem;
  padding: 0 var(--space-3) 0 calc(var(--space-1) + var(--space-half));
  border-block-end: 1px solid color-mix(in srgb, var(--color-border) 70%, transparent);
  background: var(--color-bg);

  @media (min-width: 48rem) {
    gap: var(--space-4);
    height: 3rem;
    padding: 0 var(--space-4) 0 calc(var(--space-2) + var(--space-half));
  }

  & .header__start {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    min-width: 0;
  }

  & .header__arrows {
    display: flex;
    flex-shrink: 0;
    align-items: center;

    & button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.75rem;
      height: 1.75rem;
      padding: 0;
      border: none;
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--color-label);
      font-size: 1.0625rem;
      cursor: pointer;
      transition: background-color var(--duration-fast) var(--ease-standard);
      ${focusRing}

      &:hover:not(:disabled) {
        background: var(--color-fill-quaternary);
      }

      &:disabled {
        color: var(--color-label-secondary);
        opacity: 0.45;
        cursor: default;
      }
    }
  }

  & .header__nav {
    min-width: 0;
  }

  /* A identidade da página (a foto e o nome, no painel) no lugar da trilha: com ela preenchida a trilha sai, e o
     nome encurta por reticências antes de empurrar a busca e as ações, que não cedem. */
  & .header__start:has(> .header__identity:not(:empty)) {
    flex: 1 1 0;

    & > .header__nav {
      display: none;
    }

    /* No celular o avançar dá a vez ao nome: quase ninguém avança no telefone, e o voltar fica. */
    @media (max-width: 47.9375rem) {
      & .header__arrows > button:last-of-type {
        display: none;
      }
    }
  }

  & .header__identity {
    display: flex;
    min-width: 0;

    &:empty {
      display: none;
    }
  }

  & .header__trail {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    min-width: 0;
    margin: 0;
    padding: 0;
    font-size: var(--text-footnote);
    line-height: 1;
    list-style: none;
  }

  & .header__step {
    display: inline-flex;
    gap: var(--space-2);
    align-items: center;
    min-width: 0;
    color: var(--color-label-secondary);
    white-space: nowrap;

    & > span,
    & > a {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    & > a {
      border-radius: var(--radius-sm);
      color: inherit;
      text-decoration: none;
      transition: color var(--duration-fast) var(--ease-standard);
      ${focusRing}

      &:hover {
        color: var(--color-label);
      }
    }

    &[aria-current="page"] {
      flex-shrink: 1;
      color: var(--color-label);
      font-weight: var(--weight-medium);
    }

    &:not([aria-current="page"]) {
      display: none;
      flex-shrink: 0;

      @media (min-width: 48rem) {
        display: inline-flex;
      }
    }
  }

  & .header__more {
    padding: 0 var(--space-half);
    cursor: default;
  }

  & .header__slash {
    flex-shrink: 0;
    color: color-mix(in srgb, var(--color-label-secondary) 60%, transparent);
  }

  & .header__actions {
    display: flex;
    flex-shrink: 0;
    gap: var(--space-2);
    align-items: center;
  }

  & .header__slot {
    display: flex;
    gap: var(--space-2);
    align-items: center;

    &:empty {
      display: none;
    }

    /* O que só serve no desktop, como o seletor de visão, sai no celular; e o encaixe que fica sem nada
       sai junto, para o divisor não sobrar sozinho. */
    @media (max-width: 47.9375rem) {
      & > [data-desktop-only] {
        display: none;
      }

      &:not(:has(> :not([data-desktop-only]))) {
        display: none;
      }
    }

    /* Divisor entre a busca, o jeito de ver e a ação principal. */
    &::before {
      content: "";
      width: 1px;
      height: 1.125rem;
      margin: 0 var(--space-half);
      background: var(--color-border);
    }
  }

  & .header__search {
    position: relative;
    display: inline-flex;
    gap: calc(var(--space-1) + 0.1875rem);
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-bg);
    color: var(--color-label-secondary);
    font: inherit;
    font-size: var(--text-footnote);
    cursor: pointer;
    transition:
      background-color var(--duration-fast) var(--ease-standard),
      color var(--duration-fast) var(--ease-standard);
    ${focusRing}

    &:hover {
      background: var(--color-fill-quaternary);
      color: var(--color-label);
    }

    & svg {
      flex-shrink: 0;
      font-size: 0.9375rem;
    }

    & > span,
    & kbd {
      display: none;
    }

    & kbd {
      align-items: center;
      height: 1.25rem;
      margin-left: calc(var(--space-2) + var(--space-half));
      padding: 0 calc(var(--space-1) + 0.0625rem);
      border-radius: calc(var(--radius-xs) + 0.0625rem);
      background: var(--color-fill-quaternary);
      color: var(--color-label-secondary);
      font: inherit;
      font-size: var(--text-caption-2);
      font-weight: var(--weight-medium);
      line-height: 1;
    }

    @media (min-width: 48rem) {
      width: auto;
      padding: 0 calc(var(--space-1) + var(--space-half)) 0 calc(var(--space-2) + 0.0625rem);

      & > span {
        display: inline;
      }

      & kbd {
        display: inline-flex;
      }
    }

    @media (pointer: coarse) {
      &::after {
        content: "";
        position: absolute;
        inset: calc((2rem - var(--touch-target)) / 2);
      }
    }
  }
`;

/**
 * O topo fixo de toda página da aplicação, no desenho do refact do FAST ERP: as setas do navegador, a trilha
 * de onde a pessoa está (área, pasta, página e, numa ficha, o nome dela), a busca da casa e, na ponta, os
 * encaixes onde a página pendura o jeito de ver a lista e a ação principal.
 */
export function AppHeader() {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const commandKey = useCommandKey();
  const register = useHeaderSlotRegister();
  const identitySlot = useCallback((node: HTMLElement | null) => register?.("identity", node), [register]);
  const viewSlot = useCallback((node: HTMLElement | null) => register?.("view", node), [register]);
  const actionSlot = useCallback((node: HTMLElement | null) => register?.("action", node), [register]);
  const history = useSyncExternalStore(subscribeHistory, readHistory, () => "11");
  const pageTitle = useSyncExternalStore(subscribeTitle, readTitle, () => "");

  const location = navLocation(pathname);
  const steps: Step[] = location
    ? [
        { label: location.group.label },
        /* Pasta e página de mesmo nome, como Clientes dentro de Clientes, contam uma vez só. */
        ...(location.folder && location.folder.label !== location.page.label ? [{ label: location.folder.label }] : []),
        { label: location.page.label, href: location.page.href },
      ]
    : [];
  const onDetail = location !== null && location.page.href !== pathname;
  if (onDetail && pageTitle && pageTitle !== location.page.label) steps.push({ label: pageTitle });
  if (steps.length === 0 && pageTitle) steps.push({ label: pageTitle });

  /* Nome repetido em passos vizinhos, como o grupo Cadastros com a pasta Cadastros, conta uma vez só. */
  const trail = steps.filter((step, index) => index === 0 || step.label !== steps[index - 1].label);
  const hidden = trail.slice(0, -MAX_STEPS);
  const visible = trail.slice(-MAX_STEPS);

  return (
    <Bar>
      <div className="header__start">
        <div className="header__arrows">
          <button type="button" aria-label="Voltar" title="Voltar" disabled={history[0] === "0"} onClick={() => router.back()}>
            <CaretLeftIcon aria-hidden="true" />
          </button>
          <button type="button" aria-label="Avançar" title="Avançar" disabled={history[1] === "0"} onClick={() => router.forward()}>
            <CaretRightIcon aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Trilha" className="header__nav">
          <ol className="header__trail">
            {hidden.length > 0 && (
              <li className="header__step">
                <span className="header__more" title={hidden.map((step) => step.label).join(" / ")}>
                  …
                </span>
                <span className="header__slash" aria-hidden="true">
                  /
                </span>
              </li>
            )}
            {visible.map((step, index) => {
              const last = index === visible.length - 1;
              const linked = step.href && step.href !== pathname;
              return (
                <li key={`${step.label}:${index}`} className="header__step" aria-current={last ? "page" : undefined}>
                  {linked && step.href ? <Link href={step.href}>{step.label}</Link> : <span>{step.label}</span>}
                  {!last && (
                    <span className="header__slash" aria-hidden="true">
                      /
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
        <div className="header__identity" ref={identitySlot} />
      </div>

      <div className="header__actions">
        <button type="button" className="header__search" aria-label="Buscar página" title="Buscar página" onClick={requestCommandPalette}>
          <MagnifyingGlassIcon aria-hidden="true" />
          <span>Buscar</span>
          <kbd>{commandKey.length > 1 ? `${commandKey} F` : `${commandKey}F`}</kbd>
        </button>
        <div className="header__slot" ref={viewSlot} />
        <div className="header__slot" ref={actionSlot} />
      </div>
    </Bar>
  );
}
