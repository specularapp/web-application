"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";

/* As duas curvas do site: a que assenta, das entradas, e o estalo curto de quem é apertado. */
const SETTLE = "power4.out";
const POP = "back.out(1.5)";

/**
 * O movimento da seção "O que o seu cliente vê". A seção é do servidor e já está legível sem isto, com cada tela
 * no estado de antes da ação; aqui o movimento entra por cima, lendo os atributos `data-client-*` da marcação e
 * sem sair do elemento raiz da seção:
 *
 * - `data-client-item`: cada telefone com a sua legenda, que sobem em cascata quando o trilho cruza a tela;
 * - `data-client-phone`: o telefone, que recebe o estado da ação em `data-step` (`picked` e `done`), e o CSS
 *   troca as peças de antes pelas de depois;
 * - `data-client-press`: o botão que é apertado (aprovar, assinar, já paguei, enviar);
 * - `data-client-signature`: o traço da assinatura, que se desenha de ponta a ponta.
 *
 * As ações acontecem uma depois da outra, da esquerda para a direita, e depois de um respiro tudo volta ao começo.
 * O laço só toca enquanto o trilho está à vista. Com movimento reduzido nada disto roda.
 */
export function ClientMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-client]");
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const rail = root.querySelector<HTMLElement>("[data-client-rail]");
      const items = gsap.utils.toArray<HTMLElement>("[data-client-item]", root);
      const phones = gsap.utils.toArray<HTMLElement>("[data-client-phone]", root);
      const signature = root.querySelector<SVGPathElement>("[data-client-signature]");
      if (!rail || phones.length === 0) return;

      const mark = (phone: HTMLElement, step: string | null) => (step ? phone.setAttribute("data-step", step) : phone.removeAttribute("data-step"));
      const reset = () => {
        phones.forEach((phone) => mark(phone, null));
        if (signature) gsap.set(signature, { strokeDashoffset: 1, opacity: 1 });
      };
      reset();

      gsap.set(items, { opacity: 0, y: 48 });
      gsap.to(items, { opacity: 1, y: 0, duration: 0.9, ease: SETTLE, stagger: 0.09, scrollTrigger: { trigger: rail, start: "top 84%", once: true } });

      /* O laço começa com um respiro, que é o tempo de a cascata da entrada assentar na primeira volta. */
      const timeline = gsap.timeline({ paused: true, repeat: -1 });
      const press = (button: Element | null) => {
        if (button) timeline.to(button, { scale: 0.92, duration: 0.12, ease: "power1.in" }).to(button, { scale: 1, duration: 0.26, ease: POP });
      };

      timeline.call(reset).to({}, { duration: 1.3 });
      phones.forEach((phone) => {
        const page = phone.getAttribute("data-client-phone");
        const button = phone.querySelector("[data-client-press]");

        if (page === "survey") {
          timeline.call(() => mark(phone, "picked")).to({}, { duration: 0.55 });
        }
        press(button);
        if (page === "contract" && signature) {
          /* O traço mede 1 de ponta a ponta (`pathLength`), então o recuo anda em frações: sem `autoRound` desligado
             o gsap arredondaria para pixel inteiro e a assinatura apareceria de uma vez. */
          timeline.to(signature, { strokeDashoffset: 0, duration: 1.1, ease: "power1.inOut", autoRound: false }, "+=0.1");
        }
        timeline.call(() => mark(phone, "done")).to({}, { duration: 0.75 });
      });
      timeline.to({}, { duration: 3.2 });
      if (signature) timeline.to(signature, { opacity: 0, duration: 0.3, ease: "power1.in" });

      ScrollTrigger.create({
        trigger: rail,
        start: "top 88%",
        end: "bottom 8%",
        onEnter: () => timeline.play(),
        onEnterBack: () => timeline.play(),
        onLeave: () => timeline.pause(),
        onLeaveBack: () => timeline.pause(),
      });

      return () => phones.forEach((phone) => mark(phone, null));
    });

    return () => media.revert();
  }, []);

  return null;
}
