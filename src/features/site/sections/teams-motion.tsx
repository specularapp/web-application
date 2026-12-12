"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";

/**
 * O movimento de "Specular para equipes". A seção é do servidor e já está completa sem isto, com o trilho rolando
 * de lado; aqui ela ganha `data-live`: cada painel passa a ter o tamanho da tela, o trilho de fora fica mais alto
 * que o palco, o palco gruda no topo da tela (`position: sticky`, do CSS) e a rolagem da página leva a fileira de
 * painéis (`data-teams-row`) para o lado, do primeiro ao último. Na chegada o trilho sobe como um cartão de canto
 * redondo e abre até tomar a tela (o recorte é `clip-path`), e na saída fecha de novo; enquanto os painéis estão
 * sob o cabeçalho, ele veste o tema claro e fica sem o véu (`data-veil="none"`), para a cor ir até o topo.
 *
 * Presos ao mesmo andar da fileira (`containerAnimation`), o emblema do ícone de cada painel desliza um pouco mais
 * devagar que o painel e o texto entra de leve quando o painel chega, o que dá profundidade sem tirar nada do
 * lugar. Com movimento reduzido nada disto roda, e o trilho segue rolando de lado.
 */
export function TeamsMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-teams]");
    const track = root?.querySelector<HTMLElement>("[data-teams-track]");
    const stage = root?.querySelector<HTMLElement>("[data-teams-stage]");
    const rail = root?.querySelector<HTMLElement>("[data-teams-rail]");
    const row = root?.querySelector<HTMLElement>("[data-teams-row]");
    if (!root || !track || !stage || !rail || !row) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const panels = gsap.utils.toArray<HTMLElement>("[data-teams-panel]", root);
      if (panels.length < 2) return;

      rail.scrollLeft = 0;
      root.setAttribute("data-live", "");

      const distance = () => row.scrollWidth - rail.clientWidth;
      /* O recorte do trilho: fechado ele é um cartão de canto redondo no meio da tela; aberto, a tela inteira. */
      const CARD = "inset(7% 5% 7% 5% round 32px)";
      const FULL = "inset(0% 0% 0% 0% round 0px)";
      /* Na saída o topo não fecha: o cabeçalho ainda está sobre o painel, com o tema claro. */
      const LEAVING = "inset(0% 5% 7% 5% round 32px)";

      const slide = gsap.to(row, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: track,
          /* O palco gruda no topo da tela e solta quando o fim do trilho chega ao pé dela. */
          start: "top top",
          end: "bottom bottom",
          scrub: 0.7,
          invalidateOnRefresh: true,
        },
      });

      /* A chegada e a saída: o painel sobe como um cartão e abre até tomar a tela; no fim fecha de novo. */
      gsap.fromTo(rail, { clipPath: CARD }, { clipPath: FULL, ease: "none", scrollTrigger: { trigger: track, start: "top 85%", end: "top top", scrub: 0.4 } });
      gsap.fromTo(rail, { clipPath: FULL }, { clipPath: LEAVING, ease: "none", immediateRender: false, scrollTrigger: { trigger: track, start: "bottom bottom", end: "bottom 35%", scrub: 0.4 } });

      /* O cabeçalho flutua por cima: enquanto está sobre os painéis, que são claros, ele veste o tema claro. */
      const header = document.querySelector<HTMLElement>("[data-header]");
      const line = () => (header ? header.offsetHeight / 2 : 0);
      ScrollTrigger.create({
        trigger: track,
        start: () => `top ${line()}px`,
        end: () => `bottom ${line()}px`,
        onToggle: (self) => {
          if (self.isActive) header?.setAttribute("data-scheme", "light");
          else header?.removeAttribute("data-scheme");
          header?.toggleAttribute("data-veil", self.isActive);
          if (self.isActive) header?.setAttribute("data-veil", "none");
        },
      });

      panels.forEach((panel) => {
        const glyph = panel.querySelector<HTMLElement>("[data-teams-glyph]");
        const copy = panel.querySelector<HTMLElement>("[data-teams-copy]");
        if (glyph) gsap.fromTo(glyph, { xPercent: 45, scale: 0.86 }, { xPercent: -45, scale: 1.1, ease: "none", scrollTrigger: { trigger: panel, containerAnimation: slide, start: "left right", end: "right left", scrub: true } });
        if (copy) gsap.fromTo(copy, { x: 64, opacity: 0.2 }, { x: 0, opacity: 1, ease: "power2.out", scrollTrigger: { trigger: panel, containerAnimation: slide, start: "left 92%", end: "left 38%", scrub: true } });
      });

      ScrollTrigger.sort();
      ScrollTrigger.refresh();

      return () => {
        root.removeAttribute("data-live");
        header?.removeAttribute("data-scheme");
        header?.removeAttribute("data-veil");
      };
    });

    return () => media.revert();
  }, []);

  return null;
}
