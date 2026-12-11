"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";

/* Quanto do voo de um cartão passa antes de o seguinte sair: eles saem em fila, mas dois ou três voam juntos. */
const STEP = 0.34;
/* O voo dura 1; o cartão começa a sumir um pouco antes de pousar, quando o módulo dele acende. */
const LANDING = 0.78;
const FADE = 0.26;

/**
 * O movimento da comparação, só no computador e só para quem aceita movimento: conforme a página rola, cada cartão
 * solto (`data-compare-chip`) sai do contorno tracejado, endireita, voa até o módulo de mesmo lugar na lista do
 * Specular (`data-compare-slot`) e some ali, enquanto o módulo acende. O contorno fica para trás, vazio e apagado.
 * A barra do cartão enche junto, e no fim o cartão ganha o brilho.
 *
 * O trajeto é medido entre o contorno e o módulo, que nunca se mexem, e não no cartão que voa; por isso a medida
 * pode ser refeita a qualquer hora (`invalidateOnRefresh`) sem desfazer nada. O contorno está girado pelo CSS, então
 * o desvio medido na tela é girado de volta para o eixo dele antes de virar `x` e `y`.
 *
 * Sem isto a seção já está completa: as duas listas saem do servidor inteiras, e é assim que ficam no celular.
 */
export function CompareMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-compare]");
    const stage = root?.querySelector<HTMLElement>("[data-compare-stage]");
    if (!root || !stage) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    media.add("(min-width: 60.0625rem) and (prefers-reduced-motion: no-preference)", () => {
      const tools = gsap.utils.toArray<HTMLElement>("[data-compare-tool]", root);
      const slots = gsap.utils.toArray<HTMLElement>("[data-compare-slot]", root);
      const meter = root.querySelector<HTMLElement>("[data-compare-meter]");
      const glow = root.querySelector<HTMLElement>("[data-compare-glow]");

      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: stage, start: "top 72%", end: "center 46%", scrub: 0.6, invalidateOnRefresh: true },
      });

      tools.forEach((tool, index) => {
        const chip = tool.querySelector<HTMLElement>("[data-compare-chip]");
        const slot = slots[index];
        if (!chip || !slot) return;

        const tilt = Number(tool.dataset.tilt) || 0;
        const angle = (tilt * Math.PI) / 180;
        const flight = () => {
          const from = tool.getBoundingClientRect();
          const to = slot.getBoundingClientRect();
          const dx = to.left + to.width / 2 - (from.left + from.width / 2);
          const dy = to.top + to.height / 2 - (from.top + from.height / 2);
          return {
            x: dx * Math.cos(angle) + dy * Math.sin(angle),
            y: dy * Math.cos(angle) - dx * Math.sin(angle),
            scale: gsap.utils.clamp(0.6, 1.1, slot.offsetWidth / tool.offsetWidth),
          };
        };

        const start = index * STEP;
        timeline
          .to(chip, { x: () => flight().x, y: () => flight().y, scale: () => flight().scale, rotation: -tilt, duration: 1, ease: "power2.inOut" }, start)
          .to(chip, { opacity: 1, duration: 0.3 }, start)
          .to(chip, { opacity: 0, duration: FADE }, start + LANDING)
          .fromTo(slot, { opacity: 0.3 }, { opacity: 1, duration: FADE }, start + LANDING)
          .to(tool, { opacity: 0.5, duration: FADE }, start + LANDING + FADE);
      });

      const total = timeline.duration();
      if (meter) timeline.fromTo(meter, { scaleX: 0 }, { scaleX: 1, duration: total }, 0);
      if (glow) timeline.fromTo(glow, { opacity: 0 }, { opacity: 1, duration: 0.6 }, total - 0.6);
    });

    return () => media.revert();
  }, []);

  return null;
}
