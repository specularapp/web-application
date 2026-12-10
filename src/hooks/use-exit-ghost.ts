"use client";

import { useCallback, type RefCallback, type RefObject } from "react";

/* Mais que a saída de `layer-leave` em `globals.css`: se o `animationend` não chegar, a caixa sai da tela assim mesmo. */
const FALLBACK_MS = 320;

/**
 * A saída das caixas que morrem junto com o estado que as abriu (2026-12-10): a lista do seletor, o calendário, o
 * autocompletar, a paleta de cor e a dica. Nelas a posição, a camada e o toque fora dependem de `open`, então segurar
 * a caixa montada com `usePresence` seria mexer em tudo isso. Aqui a lógica fecha na hora, como sempre, e só o
 * desenho fica mais um instante: quando o React tira o elemento, ele volta ao fim do documento, inerte e sem ids, e
 * some pela animação `layer-leave`. Não atrasa nada, porque o foco, o estado e o clique seguinte já aconteceram.
 *
 * Devolve a referência para pôr na caixa; `ref`, quando vem, continua apontando para ela, como antes. A checagem no
 * microtask separa o desmonte de verdade do ensaio do modo estrito, que solta e prende a referência com o elemento
 * ainda na tela.
 */
export function useExitGhost<T extends HTMLElement>(ref?: RefObject<T | null>): RefCallback<T> {
  return useCallback(
    (node: T | null) => {
      if (ref) ref.current = node;
      if (!node) return;

      return () => {
        if (ref) ref.current = null;
        /* A rolagem se perde quando o elemento sai do documento, então é lida antes. */
        const scrolled = [node, ...node.querySelectorAll<HTMLElement>("*")].filter((element) => element.scrollTop > 0).map((element) => [element, element.scrollTop] as const);

        queueMicrotask(() => {
          if (node.isConnected || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

          node.removeAttribute("id");
          node.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
          node.setAttribute("inert", "");
          node.setAttribute("aria-hidden", "true");
          node.setAttribute("data-exit-ghost", "");
          document.body.appendChild(node);
          scrolled.forEach(([element, top]) => {
            element.scrollTop = top;
          });

          const remove = () => node.remove();
          node.addEventListener("animationend", (event) => event.target === node && remove());
          window.setTimeout(remove, FALLBACK_MS);
        });
      };
    },
    [ref],
  );
}
