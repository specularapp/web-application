"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";

/* A curva que assenta, a mesma do resto do site: sai rápido e pousa devagar. */
const SETTLE = "power4.out";

type Timeline = gsap.core.Timeline;

/** Uma tela só toca enquanto está à vista: fora dela a sequência para, sem gastar quadro. */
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

/* O funil: a oportunidade anda de etapa em etapa até fechar. Cada coluna tem a sua cópia do cartão e o CSS mostra
   só a da etapa em vigor; aqui a etapa troca e a cópia nova parte de onde a anterior estava, com a inclinação de
   quem é arrastado. Ganha a venda, o cartão some e outra oportunidade chega na primeira coluna. */
function funnel(board: HTMLElement) {
  const rest = board.getAttribute("data-stage") ?? "proposal";
  const deals = gsap.utils.toArray<HTMLElement>("[data-deal]", board);
  const dealAt = (stage: string | null) => deals.find((deal) => deal.getAttribute("data-deal") === stage);

  const arrive = (stage: string) => {
    const deal = dealAt(stage);
    board.setAttribute("data-stage", stage);
    if (deal) gsap.fromTo(deal, { opacity: 0, x: 0, y: 8, rotate: 0, scale: 1 }, { opacity: 1, y: 0, duration: 0.45, ease: SETTLE });
  };

  const drag = (stage: string) => {
    const from = dealAt(board.getAttribute("data-stage"))?.getBoundingClientRect();
    const deal = dealAt(stage);
    board.setAttribute("data-stage", stage);
    if (!deal) return;

    gsap.set(deal, { opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 });
    const to = deal.getBoundingClientRect();
    if (from) gsap.fromTo(deal, { x: from.left - to.left, y: from.top - to.top, rotate: 2.5 }, { x: 0, y: 0, rotate: 0, duration: 0.85, ease: SETTLE });
  };

  const timeline = gsap.timeline({ paused: true, repeat: -1 });
  timeline
    .call(arrive, ["lead"])
    .call(drag, ["contact"], "+=1.5")
    .call(drag, ["proposal"], "+=1.7")
    .call(drag, ["won"], "+=1.9")
    .call(() => gsap.to(dealAt("won") ?? [], { opacity: 0, scale: 0.96, duration: 0.3, ease: "power1.in" }), [], "+=2.8")
    .to({}, { duration: 0.4 });
  playInView(board, timeline);

  /* Os arrastes nascem dentro das chamadas, fora do contexto que o `matchMedia` desfaz: a limpeza é à mão. */
  return () => {
    gsap.killTweensOf(deals);
    gsap.set(deals, { clearProps: "all" });
    board.setAttribute("data-stage", rest);
  };
}

/* O orçamento: o documento passa pelos quatro modelos enquanto a situação anda de enviado a aprovado. Só os
   atributos mudam; a troca de folha e o acender da situação são transições do CSS. */
function quote(box: HTMLElement) {
  const rest = { layout: box.getAttribute("data-layout") ?? "standard", status: box.getAttribute("data-status") ?? "approved" };
  const show = (layout: string, status: string) => {
    box.setAttribute("data-layout", layout);
    box.setAttribute("data-status", status);
  };

  const timeline = gsap.timeline({ paused: true, repeat: -1 });
  timeline
    .call(show, ["standard", "sent"])
    .call(show, ["essential", "viewed"], "+=2.4")
    .call(show, ["compact", "viewed"], "+=2.4")
    .call(show, ["summary", "approved"], "+=2.4")
    .to({}, { duration: 3 });
  playInView(box, timeline);

  return () => show(rest.layout, rest.status);
}

/* O contrato: ninguém assinou, quem contrata assina, a equipe assina. O traço que se desenha é do CSS. */
function contract(box: HTMLElement) {
  const rest = box.getAttribute("data-signed") ?? "2";
  const sign = (count: string) => box.setAttribute("data-signed", count);

  const timeline = gsap.timeline({ paused: true, repeat: -1 });
  timeline.call(sign, ["0"]).call(sign, ["1"], "+=1.4").call(sign, ["2"], "+=2").to({}, { duration: 3.4 });
  playInView(box, timeline);

  return () => sign(rest);
}

/* O pedido: a régua anda uma situação por vez e as barras enchem conforme a marcação diz (`data-levels`, um nível
   por situação). No fim do caminho ele espera um pouco mais e recomeça do aberto. */
function orders(box: HTMLElement) {
  const steps = gsap.utils.toArray<HTMLElement>("[data-order-step]", box);
  const meters = gsap.utils.toArray<HTMLElement>("[data-order-meter]", box).map((meter) => ({ meter, levels: (meter.getAttribute("data-levels") ?? "").split(",") }));
  const rest = Math.max(0, steps.findIndex((step) => step.getAttribute("data-state") === "current"));

  const go = (current: number) => {
    steps.forEach((step, index) => {
      if (index < current) step.setAttribute("data-state", "done");
      else if (index === current) step.setAttribute("data-state", "current");
      else step.removeAttribute("data-state");
    });
    meters.forEach(({ meter, levels }) => meter.setAttribute("data-level", levels[current] ?? "0"));
  };

  const timeline = gsap.timeline({ paused: true, repeat: -1 });
  steps.forEach((_, index) => timeline.call(go, [index], index === 0 ? 0 : "+=1.5"));
  timeline.to({}, { duration: 3 });
  playInView(box, timeline);

  return () => go(rest);
}

/**
 * O movimento da seção de vendas, restrito a ela (`data-sales`): as quatro telas tocam em laço, cada uma só
 * enquanto está à vista. Aqui quase nada é animado direto: as sequências trocam os atributos que a marcação já
 * traz (`data-stage`, `data-layout`, `data-status`, `data-signed`, `data-state`, `data-level`) e o CSS desenha a
 * mudança. A exceção é o cartão do funil, que voa de uma coluna para a outra.
 *
 * Com movimento reduzido nada disto roda e as telas ficam como o servidor mandou. A entrada das peças ao cruzar a
 * tela (`data-reveal`) é do `SiteMotion`, não daqui. Na saída, as sequências morrem com o `matchMedia` e cada
 * tela volta ao estado em que o servidor a mandou.
 */
export function SalesMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-sales]");
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const screens: [string, (box: HTMLElement) => () => void][] = [
        ["[data-sales-board]", funnel],
        ["[data-sales-quote]", quote],
        ["[data-sales-contract]", contract],
        ["[data-sales-orders]", orders],
      ];
      const restore = screens.flatMap(([selector, run]) => gsap.utils.toArray<HTMLElement>(selector).map(run));

      return () => restore.forEach((undo) => undo());
    });

    return () => media.revert();
  }, []);

  return null;
}
