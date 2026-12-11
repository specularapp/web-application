"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";

/* As duas curvas do movimento do site (`SiteMotion`): a que assenta e o estalo curto de quem pousa. */
const SETTLE = "power4.out";
const POP = "back.out(1.5)";

type Timeline = gsap.core.Timeline;

/** Cada tela devolve como voltar ao que o servidor mandou: os atributos e o texto que o laço trocou. */
type Restore = () => void;

/** Uma sequência só toca enquanto a tela dela está à vista: fora dela fica parada, sem gastar quadro. */
function playInView(trigger: Element, timeline: Timeline) {
  ScrollTrigger.create({
    trigger,
    start: "top 88%",
    end: "bottom 8%",
    onEnter: () => timeline.play(),
    onEnterBack: () => timeline.play(),
    onLeave: () => timeline.pause(),
    onLeaveBack: () => timeline.pause(),
  });
}

/* O quadro: o cartão que anda existe em todas as colunas e só aparece na marcada com `data-here`. Ele é levantado,
   levado até o lugar do seguinte e solto; aí a marca troca de coluna e ele volta ao próprio lugar, já escondido,
   então o que a pessoa vê é um cartão só atravessando o quadro. Na última coluna ele some e renasce na primeira.
   As distâncias são medidas a cada volta (`repeatRefresh`), porque o quadro muda de desenho com a largura. */
function board(box: HTMLElement): Restore {
  const columns = gsap.utils.toArray<HTMLElement>("[data-delivery-column]", box);
  const slots = columns.flatMap((column) => column.querySelector<HTMLElement>("[data-delivery-slot]") ?? []);
  if (columns.length < 2 || slots.length !== columns.length) return () => undefined;

  const home = columns.findIndex((column) => column.hasAttribute("data-here"));
  const place = (index: number) => columns.forEach((column, position) => column.toggleAttribute("data-here", position === index));
  const first = slots[0];
  const last = slots[slots.length - 1];
  place(0);

  const timeline = gsap.timeline({ paused: true, repeat: -1, repeatRefresh: true });
  slots.slice(0, -1).forEach((slot, index) => {
    const next = slots[index + 1];
    timeline
      .call(() => slot.setAttribute("data-lifted", ""), [], "+=1.1")
      .to(slot, { scale: 1.04, rotation: 2, duration: 0.22, ease: "power2.out" })
      .to(slot, { x: () => next.offsetLeft - slot.offsetLeft, y: () => next.offsetTop - slot.offsetTop, duration: 0.8, ease: "power3.inOut" })
      .to(slot, { scale: 1, rotation: 0, duration: 0.26, ease: POP })
      .call(() => {
        slot.removeAttribute("data-lifted");
        place(index + 1);
      })
      .set(slot, { x: 0, y: 0 });
  });
  timeline
    .to(last, { opacity: 0, duration: 0.35, ease: "power1.in" }, "+=2.2")
    .call(() => place(0))
    .set(last, { opacity: 1 })
    .set(first, { opacity: 0, y: 8 })
    .to(first, { opacity: 1, y: 0, duration: 0.45, ease: SETTLE });
  playInView(box, timeline);

  return () => {
    slots.forEach((slot) => slot.removeAttribute("data-lifted"));
    place(home);
  };
}

/* O acompanhamento: a etapa em andamento avança uma a uma (`data-state` em cada etapa, que o CSS desenha), e a
   barra e o número do andamento sobem junto. Com todas concluídas, espera um pouco e volta ao começo. */
function tracking(box: HTMLElement): Restore {
  const steps = gsap.utils.toArray<HTMLElement>("[data-delivery-step]", box);
  const fill = box.querySelector<HTMLElement>("[data-delivery-fill]");
  const percent = box.querySelector<HTMLElement>("[data-delivery-percent]");
  if (steps.length === 0 || !fill || !percent) return () => undefined;

  const served = { states: steps.map((step) => step.getAttribute("data-state") ?? "next"), percent: percent.textContent };
  const mark = (current: number) => steps.forEach((step, index) => step.setAttribute("data-state", index < current ? "done" : index === current ? "current" : "next"));
  const meter = { value: 0 };
  const write = () => {
    percent.textContent = `${Math.round(meter.value)}%`;
  };
  mark(0);
  write();
  gsap.set(fill, { scaleX: 0 });

  const timeline = gsap.timeline({ paused: true, repeat: -1 });
  for (let current = 1; current <= steps.length; current += 1) {
    const share = current / steps.length;
    timeline
      .call(() => mark(current), [], "+=1.1")
      .to(fill, { scaleX: share, duration: 0.7, ease: "power2.out" })
      .to(meter, { value: share * 100, duration: 0.7, ease: "power2.out", onUpdate: write }, "<");
  }
  timeline
    .call(() => mark(0), [], "+=2.6")
    .to(fill, { scaleX: 0, duration: 0.6, ease: "power2.inOut" })
    .to(meter, { value: 0, duration: 0.6, ease: "power2.inOut", onUpdate: write }, "<");
  playInView(box, timeline);

  return () => {
    steps.forEach((step, index) => step.setAttribute("data-state", served.states[index]));
    percent.textContent = served.percent;
  };
}

/* A aprovação: o botão de aprovar é apertado e o pedido vira "aprovado" (`data-approved` na raiz, que o CSS
   desenha: a situação troca, o botão enche e a linha do registro aparece). Depois de um respiro, recomeça. */
function approval(box: HTMLElement): Restore {
  const button = box.querySelector<HTMLElement>("[data-delivery-approve]");
  if (!button) return () => undefined;

  const timeline = gsap.timeline({ paused: true, repeat: -1 });
  timeline
    .to(button, { scale: 0.86, duration: 0.12, ease: "power1.in" }, "+=1.8")
    .to(button, { scale: 1, duration: 0.3, ease: POP })
    .call(() => box.setAttribute("data-approved", ""), [], "<0.06")
    .call(() => box.removeAttribute("data-approved"), [], "+=3.6")
    .to({}, { duration: 0.6 });
  playInView(box, timeline);

  return () => box.removeAttribute("data-approved");
}

/* O portfólio: o interruptor desliga, o projeto sai da vitrine, e ao ligar de novo ele volta (`data-published`
   na raiz, que o CSS desenha). */
function portfolio(box: HTMLElement): Restore {
  const timeline = gsap.timeline({ paused: true, repeat: -1 });
  timeline
    .call(() => box.removeAttribute("data-published"), [], "+=3.2")
    .call(() => box.setAttribute("data-published", ""), [], "+=1.3")
    .to({}, { duration: 0.4 });
  playInView(box, timeline);

  return () => box.setAttribute("data-published", "");
}

const sequences: [selector: string, run: (box: HTMLElement) => Restore][] = [
  ["[data-delivery-board]", board],
  ["[data-delivery-tracking]", tracking],
  ["[data-delivery-approval]", approval],
  ["[data-delivery-portfolio]", portfolio],
];

/**
 * O movimento das telas da seção de entrega, restrito ao elemento dela (`target` é o id da seção). A marcação
 * é do servidor e já está legível parada; aqui só entra o laço de cada tela, que toca enquanto ela está à vista:
 * o cartão que anda de coluna, a etapa que avança, o pedido que é aprovado e o projeto que entra no portfólio.
 * A entrada dos cartões (`data-reveal`) é do movimento geral do site. Com movimento reduzido nada disto roda, e
 * ao desmontar tudo volta ao que o servidor mandou.
 */
export function DeliveryMotion({ target }: { target: string }) {
  useEffect(() => {
    const root = document.getElementById(target);
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const restores = sequences.flatMap(([selector, run]) => {
        const box = root.querySelector<HTMLElement>(selector);
        return box ? [run(box)] : [];
      });
      return () => restores.forEach((restore) => restore());
    });

    return () => media.revert();
  }, [target]);

  return null;
}
