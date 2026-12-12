"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";

const one = (root: Element, selector: string) => root.querySelector<HTMLElement>(selector);
const all = (root: Element, selector: string) => gsap.utils.toArray<HTMLElement>(selector, root);

/* As peças saem do desfoque subindo. */
const HIDDEN = { y: 48, opacity: 0, filter: "blur(14px)" };
const SHOWN = { y: 0, opacity: 1, filter: "blur(0px)" };

/**
 * O movimento do trecho claro (a `LightZone`, com o "Sobre a Specular" e o "O que o Specular faz"). Lê da marcação,
 * dentro da própria zona (`data-light-zone`): os dois portais (`data-gate`) com a cúpula de cada um (`data-dome`), o
 * corpo branco (`data-zone-body`), a logo (`data-about-mark`) e as peças do Sobre (`data-about-piece`).
 *
 * A passagem é a da referência indicada (a página do CSS Pack do Heitor Ferreira), igual na entrada e na saída:
 * enquanto o portal atravessa o meio da tela (do topo dele a 50% até o pé dele a 50%), a cúpula, presa pela base,
 * estica na vertical de um quinto até cinco vezes a altura, direto com a rolagem e sem atraso (`scrub: true`), e
 * toma a tela com o miolo na cor do que vem depois e a borda num brilho de uma cor só. Na entrada o miolo é o
 * branco; na saída, o preto. Enquanto o branco chega, a etiqueta, a logo e a descrição saem do desfoque. Sem
 * movimento as cúpulas ficam achatadas e a zona completa, como o servidor manda.
 *
 * O cabeçalho, que flutua por cima, vira claro (`data-scheme="light"`) enquanto está sobre o branco. Com mouse, uma
 * bola de cor acompanha o ponteiro e revela as faixas de cor que moram por trás das letras da logo.
 */
export function AboutMotion() {
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const zone = anchor.current?.closest<HTMLElement>("[data-light-zone]");
    if (!zone) return;
    const header = document.querySelector<HTMLElement>("[data-header]");
    const flip = (light: boolean) => {
      if (!header) return;
      if (light) header.setAttribute("data-scheme", "light");
      else header.removeAttribute("data-scheme");
    };
    /* A altura em que o cabeçalho mora: é quando a zona passa por ela que ele vira. */
    const line = () => (header ? header.offsetHeight / 2 : 0);

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(zone);

    media.add({ motion: "(prefers-reduced-motion: no-preference)", mouse: "(hover: hover) and (pointer: fine)" }, (context) => {
      const { motion, mouse } = context.conditions as { motion: boolean; mouse: boolean };
      const body = zone.querySelector<HTMLElement>("[data-zone-body]");
      const gates = gsap.utils.toArray<HTMLElement>("[data-gate]", zone);
      const mark = zone.querySelector<HTMLElement>("[data-about-mark]");
      const cleanups: (() => void)[] = [() => flip(false)];

      /* Antes de medir qualquer gatilho: com o movimento ligado o Sobre sobe para dentro do portal de entrada, e a
         página muda de altura. */
      if (motion) {
        zone.setAttribute("data-live", "");
        cleanups.push(() => zone.removeAttribute("data-live"));
      }

      /* Com movimento o miolo branco da cúpula de entrada chega ao alto da tela quando o corpo ainda está quase no
         pé dela (a uns 88% da altura), e o da cúpula de saída, que pende para baixo, só larga o alto quando ela
         acaba de recolher (o fim da zona no meio da tela): o cabeçalho é claro entre um e outro. Sem movimento, só
         enquanto o corpo branco passa por ele. */
      const enters = () => (motion ? window.innerHeight * 0.88 : line());
      const leaves = () => (motion ? window.innerHeight * 0.5 : line());
      if (body) {
        ScrollTrigger.create({ trigger: body, start: () => `top top+=${enters()}`, endTrigger: motion ? zone : body, end: () => `bottom top+=${leaves()}`, onToggle: ({ isActive }) => flip(isActive) });
      }

      if (motion) {
        /* As cúpulas, com os números da referência (de 0,2 a 5 na vertical, enquanto o portal atravessa o meio da
           tela) e um atraso curto na rolagem, para o movimento assentar macio. A de entrada cresce para cima; a de
           saída é a mesma cena de cabeça para baixo: começa esticada, pendendo do fim do branco, e recolhe. */
        gates.forEach((gate) => {
          const dome = gate.querySelector<HTMLElement>("[data-dome]");
          if (!dome) return;
          const out = gate.getAttribute("data-gate") === "out";
          gsap.fromTo(dome, { scaleY: out ? 5 : 0.2 }, { scaleY: out ? 0.2 : 5, ease: "none", scrollTrigger: { trigger: gate, start: "top 50%", end: "bottom 50%", scrub: 0.6 } });
        });

        /* Enquanto o branco chega, a etiqueta, a logo e a descrição saem do desfoque, também com a rolagem. */
        const label = one(zone, "[data-about-piece='label']");
        const text = one(zone, "[data-about-piece='text']");
        const pillars = all(zone, "[data-about-piece='pillar']");
        const about = zone.querySelector<HTMLElement>("[data-about]");
        const reveal = gsap.timeline({ defaults: { ease: "power2.out" }, scrollTrigger: { trigger: about ?? zone, start: "top 78%", end: "top 30%", scrub: 1 } });
        if (label) reveal.fromTo(label, { opacity: 0, y: 28, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 1 }, 0);
        if (mark) reveal.fromTo(mark, { opacity: 0, y: 90, scale: 1.06, filter: "blur(30px)" }, { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 2.2 }, 0.2);
        if (text) reveal.fromTo(text, { opacity: 0, y: 40, filter: "blur(14px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 1.4 }, 1.2);

        /* Os verbos ficam mais embaixo, fora da tela no celular quando o resto assenta: entram por conta própria, ao
           cruzar a tela. */
        pillars.forEach((pillar, index) => gsap.fromTo(pillar, HIDDEN, { ...SHOWN, duration: 1, delay: index * 0.08, ease: "power3.out", scrollTrigger: { trigger: pillar, start: "top 92%", once: true } }));
      }

      /* A bola de cor da logo: segue o ponteiro com um atraso macio e revela as faixas de cor que moram por trás. */
      if (mouse && mark) {
        gsap.set(mark, { "--glow-x": "50%", "--glow-y": "50%" });
        const move = (event: PointerEvent) => {
          const box = mark.getBoundingClientRect();
          gsap.to(mark, { "--glow-x": `${event.clientX - box.left}px`, "--glow-y": `${event.clientY - box.top}px`, duration: 0.5, ease: "power3.out", overwrite: "auto" });
        };
        mark.addEventListener("pointermove", move);
        cleanups.push(() => mark.removeEventListener("pointermove", move));
      }

      return () => cleanups.forEach((fn) => fn());
    });

    /* A zona mudou de altura ao ligar o movimento: os gatilhos das seções de baixo, criados antes, medem de novo. */
    ScrollTrigger.sort();
    ScrollTrigger.refresh();

    return () => {
      media.revert();
      flip(false);
    };
  }, []);

  /* A âncora só existe para o efeito achar a zona em que foi posta, sem procurar no documento inteiro. */
  return <span ref={anchor} hidden />;
}
