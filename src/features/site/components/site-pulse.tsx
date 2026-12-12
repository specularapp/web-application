"use client";

import { useEffect } from "react";

export type SitePulseProps = {
  /** O seletor da peça que contém os alvos. */
  root: string;
  /** O seletor dos alvos, dentro da peça. */
  target: string;
  /** De quanto em quanto tempo um alvo acende, em milissegundos. */
  every?: number;
  /** Quanto tempo ele fica aceso. */
  hold?: number;
  /** Quantos acendem de cada vez. */
  count?: number;
};

/**
 * O pisca do site: de tempo em tempo um alvo sorteado ganha `data-lit` por um instante, e o CSS dá a ele o mesmo
 * desenho de quando o ponteiro está em cima. É o que faz a grade dos módulos e a colmeia da chamada final
 * parecerem vivas sem ninguém passar o mouse (2026-12-11, a pedido: "faça ficar piscando com hover alguns").
 * Só roda com a peça à vista e para quem aceita movimento; não desenha nada.
 */
export function SitePulse({ root, target, every = 900, hold = 1100, count = 1 }: SitePulseProps) {
  useEffect(() => {
    const box = document.querySelector<HTMLElement>(root);
    if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const targets = Array.from(box.querySelectorAll<HTMLElement>(target));
    if (targets.length === 0) return;

    let timer = 0;
    const offs = new Set<number>();
    const tick = () => {
      for (let turn = 0; turn < count; turn += 1) {
        const pick = targets[Math.floor(Math.random() * targets.length)];
        if (pick.hasAttribute("data-lit")) continue;
        pick.setAttribute("data-lit", "");
        const off = window.setTimeout(() => {
          pick.removeAttribute("data-lit");
          offs.delete(off);
        }, hold);
        offs.add(off);
      }
    };
    const start = () => {
      if (!timer) timer = window.setInterval(tick, every);
    };
    const stop = () => {
      window.clearInterval(timer);
      timer = 0;
    };

    const watcher = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? start() : stop()), { rootMargin: "0px 0px -10% 0px" });
    watcher.observe(box);

    return () => {
      watcher.disconnect();
      stop();
      offs.forEach((off) => window.clearTimeout(off));
      targets.forEach((item) => item.removeAttribute("data-lit"));
    };
  }, [root, target, every, hold, count]);

  return null;
}
