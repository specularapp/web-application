"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";

/* As mesmas curvas do resto do site: a que assenta, para a tela, e o estalo curto, para as peças de dentro. */
const SETTLE = "power4.out";
const POP = "back.out(1.5)";

/* A altura da tela em que a ponta da linha anda. O passo acende quando o topo dele cruza esta mesma altura, e é
   por isso que a ponta chega ao número no instante em que ele muda de cor. */
const LINE = "56%";

/**
 * O movimento da seção "Do primeiro contato ao pagamento", só para quem aceita movimento. Lê os atributos da
 * marcação, sempre dentro da própria seção (`data-journey`):
 *
 * - `data-journey-step`: o passo. Ganha `data-state` (`done`, `active` ou `todo`) conforme a rolagem, e o CSS
 *   desenha cada estado. O primeiro já nasce aceso;
 * - `data-journey-segment`: o trecho da linha entre um número e o seguinte, que enche com a rolagem pela variável
 *   `--journey-progress` (de 0 a 1), presa à barra de rolagem;
 * - `data-journey-screen`: a tela do passo, que entra uma vez ao cruzar a tela, subindo e saindo do desfoque;
 * - `data-journey-piece`: as peças de dentro da tela, que estalam em fila logo depois dela.
 *
 * A seção ganha `data-live` enquanto isto roda. Sem ele (sem script ou com movimento reduzido) o CSS mostra tudo
 * aceso e a linha cheia, que é como o servidor manda.
 */
export function JourneyMotion() {
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = anchor.current?.closest<HTMLElement>("[data-journey]");
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const steps = gsap.utils.toArray<HTMLElement>("[data-journey-step]", root);
      if (steps.length === 0) return;

      const activate = (index: number) => steps.forEach((step, position) => step.setAttribute("data-state", position < index ? "done" : position === index ? "active" : "todo"));
      root.setAttribute("data-live", "");
      activate(0);

      steps.forEach((step, index) => {
        ScrollTrigger.create({ trigger: step, start: `top ${LINE}`, onEnter: () => activate(index), onLeaveBack: () => activate(Math.max(0, index - 1)) });

        const segment = step.querySelector<HTMLElement>("[data-journey-segment]");
        if (segment) {
          gsap.fromTo(segment, { "--journey-progress": 0 }, { "--journey-progress": 1, ease: "none", scrollTrigger: { trigger: step, start: `top ${LINE}`, end: `bottom ${LINE}`, scrub: 0.3 } });
        }

        const screen = step.querySelector<HTMLElement>("[data-journey-screen]");
        if (!screen) return;
        const pieces = gsap.utils.toArray<HTMLElement>("[data-journey-piece]", screen);
        const timeline = gsap.timeline({ scrollTrigger: { trigger: screen, start: "top 86%", once: true } });
        timeline.fromTo(screen, { opacity: 0, y: 36, scale: 0.97, filter: "blur(8px)" }, { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 0.9, ease: SETTLE, clearProps: "filter" });
        if (pieces.length > 0) timeline.fromTo(pieces, { opacity: 0, y: 8, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: POP, stagger: 0.16 }, "-=0.5");
      });

      return () => {
        root.removeAttribute("data-live");
        steps.forEach((step) => {
          step.removeAttribute("data-state");
          step.querySelector<HTMLElement>("[data-journey-segment]")?.style.removeProperty("--journey-progress");
        });
      };
    });

    return () => media.revert();
  }, []);

  /* A âncora só existe para o efeito achar a seção em que foi posto, sem procurar no documento inteiro. */
  return <span ref={anchor} hidden />;
}
