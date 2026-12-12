"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";

type Timeline = gsap.core.Timeline;

/* As mesmas curvas do resto do site: a que assenta, para a tela e os cartões, e o estalo curto, para as peças. */
const SETTLE = "power4.out";
const POP = "back.out(1.7)";
const GLIDE = "power3.inOut";

/* A altura da tela em que a ponta da linha anda. O passo acende quando o topo dele cruza esta mesma altura, e é
   por isso que a ponta chega ao número no instante em que ele muda de cor. */
const LINE = "56%";

/* Uma peça da tela pelo nome em `data-j`, ou todas com aquele nome. */
const one = (root: Element, key: string) => root.querySelector<HTMLElement>(`[data-j="${key}"]`);
const all = (root: Element, key: string) => gsap.utils.toArray<HTMLElement>(`[data-j="${key}"]`, root);

/* Onde uma peça mora dentro da tela, pela posição de layout: não muda com o que o movimento desloca nem com a
   inclinação da tela, e por isso o cursor acerta o alvo em qualquer largura. */
function placeOf(element: HTMLElement, root: HTMLElement) {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = element;
  while (node && node !== root) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

/* O cursor vai até um ponto da peça (de 0 a 1 na largura e na altura). As funções são lidas de novo a cada volta do
   laço (`repeatRefresh`), então ele segue a tela se ela mudar de largura. */
const aim = (root: HTMLElement, target: HTMLElement | null, across = 0.5, down = 0.6) => ({
  x: () => (target ? placeOf(target, root).x + target.offsetWidth * across : 0),
  y: () => (target ? placeOf(target, root).y + target.offsetHeight * down : 0),
});

/* O cursor entra pelo canto de baixo, à direita, e sai pelo mesmo lado. */
const offstage = (root: HTMLElement) => ({ x: () => root.offsetWidth + 24, y: () => root.offsetHeight * 0.92 });

/* O clique: o cursor afunda, a bolinha se abre embaixo da ponta e tudo volta. */
function click(timeline: Timeline, pointer: HTMLElement, target?: HTMLElement | null, onPress?: () => void) {
  const ripple = one(pointer, "ripple");
  timeline.to(pointer, { scale: 0.82, duration: 0.14, ease: "power2.out" });
  if (target) timeline.to(target, { scale: 0.95, duration: 0.14, ease: "power2.out" }, "<");
  if (onPress) timeline.call(onPress);
  if (ripple) timeline.fromTo(ripple, { scale: 0.2, opacity: 0.7 }, { scale: 1.6, opacity: 0, duration: 0.7, ease: "power2.out" }, "<");
  timeline.to(target ? [pointer, target] : pointer, { scale: 1, duration: 0.45, ease: "back.out(2.4)" }, "<");
}

/* Cada tela conta a sua pequena história e recomeça. Começa escondendo o que vai mostrar, então a volta seguinte
   sempre parte do mesmo lugar. Devolve o que precisa ser desfeito à mão quando o movimento sai (texto e marcas
   que a linha do tempo troca por chamada, e que o `revert` não conhece). */
const stories: Record<string, (mock: HTMLElement, timeline: Timeline) => (() => void) | void> = {
  /* O contato digita, a mensagem chega, a etapa marca o contato novo, a equipe responde e, por cima, uma conversa
     do Instagram cai na mesma caixa. */
  contact(mock, timeline) {
    const incoming = one(mock, "in");
    const outgoing = one(mock, "out");
    const typingIn = one(mock, "typing-in");
    const typingOut = one(mock, "typing-out");
    const stage = one(mock, "stage");
    const queue = one(mock, "queue");
    const badge = one(mock, "badge");
    const bubbles = [incoming, outgoing].filter(Boolean);
    const typing = [typingIn, typingOut].filter(Boolean);
    const show = { opacity: 1, scale: 1, duration: 0.4, ease: POP };
    const hide = { opacity: 0, scale: 0.8, duration: 0.2, ease: "power2.in" };

    timeline
      .set(bubbles, { opacity: 0, scale: 0.85, y: 6 })
      .set(typing, { opacity: 0, scale: 0.8 })
      .set(stage, { opacity: 0, scale: 0.7 })
      .set(queue, { opacity: 0, y: 24, scale: 0.94, rotate: 1.5 })
      .set(badge, { scale: 0 })
      .to(typingIn, show, "+=0.4")
      .to(typingIn, hide, "+=1.1")
      .to(incoming, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: POP }, "<0.05")
      .to(stage, { opacity: 1, scale: 1, duration: 0.5, ease: POP }, "-=0.25")
      .to(typingOut, show, "+=0.5")
      .to(typingOut, hide, "+=1.1")
      .to(outgoing, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: POP }, "<0.05")
      .to(queue, { opacity: 1, y: 0, scale: 1, rotate: 0, duration: 0.9, ease: SETTLE }, "+=0.7")
      .to(badge, { scale: 1, duration: 0.55, ease: "back.out(3)" }, "-=0.45")
      .to(queue, { y: -4, duration: 1.2, ease: "sine.inOut", yoyo: true, repeat: 1 })
      .to([...bubbles, stage, queue], { opacity: 0, y: -8, duration: 0.5, ease: "power2.in", stagger: 0.05 }, "+=0.6");
  },

  /* A oportunidade nasce na frente do baralho do funil, e o cursor a avança de etapa em etapa: a pílula desliza
     na trilha, o cartão dá um pulinho e o termômetro esquenta. */
  funnel(mock, timeline) {
    const thumb = one(mock, "thumb");
    const stops = all(mock, "stop");
    const deal = one(mock, "deal");
    const heat = one(mock, "heat");
    const deck = all(mock, "behind");
    const pointer = one(mock, "pointer");
    if (!thumb || !deal || !pointer || stops.length === 0) return;
    const heats = ["gray", "warning", "danger"];
    const at = (index: number) => () => {
      stops.forEach((stop, position) => (position === index ? stop.setAttribute("data-current", "") : stop.removeAttribute("data-current")));
      heat?.setAttribute("data-heat", heats[index] ?? "danger");
    };

    timeline
      .call(at(0))
      .set(thumb, { xPercent: 0 })
      .set(deal, { opacity: 0, y: 48, scale: 0.92, rotate: -2 })
      /* O GSAP zera o `scale` do CSS no que anima, então o tamanho menor de cada carta de trás vai por aqui. */
      .set(deck, { opacity: 0, y: 24, scale: (index: number) => (index === 0 ? 0.92 : 0.84) })
      .set(pointer, { opacity: 0, scale: 1, ...offstage(mock) })
      .to(deck, { opacity: (index: number) => (index === 0 ? 0.6 : 0.3), y: 0, duration: 0.9, ease: SETTLE, stagger: 0.12 }, "+=0.2")
      .to(deal, { opacity: 1, y: 0, scale: 1, rotate: 0, duration: 1, ease: SETTLE }, "-=0.7")
      .to(pointer, { opacity: 1, duration: 0.3 }, "+=0.4");
    stops.slice(1).forEach((stop, index) => {
      timeline.to(pointer, { ...aim(mock, stop, 0.5, 0.62), duration: 0.9, ease: GLIDE });
      click(timeline, pointer, stop, at(index + 1));
      timeline
        .to(thumb, { xPercent: (index + 1) * 100, duration: 0.75, ease: "power3.inOut" }, "<")
        .to(deal, { y: -10, rotate: index % 2 === 0 ? -1.5 : 1.5, duration: 0.3, ease: "power2.out" }, "<0.1")
        .to(deal, { y: 0, rotate: 0, duration: 0.7, ease: "back.out(2.4)" })
        .to({}, { duration: 0.5 });
    });
    timeline
      .to(pointer, { x: "+=40", y: "+=90", opacity: 0, duration: 0.8, ease: "power2.inOut" })
      .to({}, { duration: 1.6 })
      .to([deal, ...deck], { opacity: 0, y: -12, duration: 0.5, ease: "power2.in", stagger: 0.05 });

    return at(stops.length - 1);
  },

  /* O cliente abre o link: os itens entram, o total fecha a conta, a marca de visualizado aparece, o cursor aprova
     e o aviso de aprovado sobe por cima da folha. */
  quote(mock, timeline) {
    const items = all(mock, "item");
    const total = one(mock, "total");
    const viewed = one(mock, "viewed");
    const approve = one(mock, "approve");
    const toast = one(mock, "toast");
    const pointer = one(mock, "pointer");
    if (!approve || !pointer) return;
    const reset = () => approve.removeAttribute("data-done");

    timeline
      .call(reset)
      .set(items, { opacity: 0, x: -12 })
      .set(total, { opacity: 0, y: 8 })
      .set(viewed, { opacity: 0, scale: 0.6 })
      .set(toast, { opacity: 0, y: 16, scale: 0.92 })
      .set(pointer, { opacity: 0, scale: 1, ...offstage(mock) })
      .to(items, { opacity: 1, x: 0, duration: 0.6, ease: SETTLE, stagger: 0.16 }, "+=0.3")
      .to(total, { opacity: 1, y: 0, duration: 0.6, ease: SETTLE }, "-=0.2")
      .to(viewed, { opacity: 1, scale: 1, duration: 0.55, ease: "back.out(2.4)" }, "+=0.35")
      .to(pointer, { opacity: 1, duration: 0.3 }, "+=0.3")
      .to(pointer, { ...aim(mock, approve, 0.55, 0.6), duration: 1.1, ease: GLIDE }, "<");
    click(timeline, pointer, approve, () => approve.setAttribute("data-done", ""));
    timeline
      .to(toast, { opacity: 1, y: 0, scale: 1, duration: 0.8, ease: SETTLE }, "-=0.2")
      .to(pointer, { x: "+=36", y: "+=56", opacity: 0, duration: 0.8, ease: "power2.inOut" }, "<0.2")
      .to(toast, { y: -4, duration: 1.2, ease: "sine.inOut", yoyo: true, repeat: 1 })
      .to([...items, total, viewed, toast], { opacity: 0, duration: 0.5, ease: "power2.in", stagger: 0.03 }, "+=0.3")
      .call(reset);

    return reset;
  },

  /* As cláusulas se escrevem, o cursor assina pela cliente e depois pela equipe, com o traço saindo da ponta dele,
     e o selo de assinado carimba embaixo. */
  contract(mock, timeline) {
    const clauses = all(mock, "clause");
    const pens = all(mock, "pen");
    const inks = gsap.utils.toArray<SVGPathElement>('[data-j="ink"]', mock);
    const signers = all(mock, "signer");
    const seal = one(mock, "seal");
    const pointer = one(mock, "pointer");
    if (!pointer) return;

    timeline
      .set(clauses, { scaleX: 0, opacity: 1 })
      .set(inks, { opacity: 1, attr: { "stroke-dasharray": "1 1", "stroke-dashoffset": 1 } })
      .set(signers, { opacity: 0, y: 6 })
      .set(seal, { opacity: 0, scale: 1.6, rotate: -6 })
      .set(pointer, { opacity: 0, scale: 1, ...offstage(mock) })
      .to(clauses, { scaleX: 1, duration: 0.8, ease: "power3.out", stagger: 0.12 }, "+=0.3")
      .to(pointer, { opacity: 1, duration: 0.3 }, "-=0.2");
    pens.forEach((pen, index) => {
      const start = aim(mock, pen, 0.03, 0.62);
      const end = aim(mock, pen, 0.97, 0.62);
      timeline
        .to(pointer, { ...start, duration: 0.9, ease: GLIDE })
        .to(inks[index] ?? {}, { attr: { "stroke-dashoffset": 0 }, duration: 1.2, ease: "power1.inOut" })
        .to(pointer, { x: end.x, duration: 1.2, ease: "power1.inOut" }, "<")
        .to(pointer, { y: () => start.y() - 5, duration: 0.15, ease: "sine.inOut", yoyo: true, repeat: 7 }, "<")
        .to(signers[index] ?? {}, { opacity: 1, y: 0, duration: 0.5, ease: SETTLE }, "-=0.3");
    });
    timeline
      .to(pointer, { x: "+=30", y: "+=70", opacity: 0, duration: 0.8, ease: "power2.inOut" })
      .to(seal, { opacity: 1, scale: 1, rotate: 0, duration: 0.4, ease: "power4.in" }, "-=0.4")
      .to(seal, { scale: 1.06, duration: 0.12, ease: "power2.out" })
      .to(seal, { scale: 1, duration: 0.5, ease: "back.out(3)" })
      .to({}, { duration: 1.8 })
      .to([...inks, ...signers, seal, ...clauses], { opacity: 0, duration: 0.5, ease: "power2.in" });
  },

  /* O cursor passa pelas formas de pagar e escolhe o Pix, a parcela aparece paga, o pulso desce pelo fio e a
     entrada nasce no financeiro. */
  charge(mock, timeline) {
    const methods = all(mock, "method");
    const settled = one(mock, "settled");
    const tick = one(mock, "tick");
    const link = one(mock, "link");
    const pulse = one(mock, "pulse");
    const entry = one(mock, "entry");
    const plus = one(mock, "plus");
    const pointer = one(mock, "pointer");
    const pix = methods[0];
    if (!pix || !pointer) return;
    const choose = (picked: HTMLElement | null) => () => methods.forEach((method) => (method === picked ? method.setAttribute("data-current", "") : method.removeAttribute("data-current")));

    timeline
      .call(choose(null))
      .set(settled, { opacity: 0, y: 10, scale: 0.96 })
      .set(tick, { scale: 0, rotate: -60 })
      .set(link, { scaleY: 0, opacity: 1 })
      .set(pulse, { opacity: 0, y: 0 })
      .set(entry, { opacity: 0, y: -10 })
      .set(pointer, { opacity: 0, scale: 1, ...offstage(mock) })
      .to(pointer, { opacity: 1, duration: 0.3 }, "+=0.4");
    [...methods].reverse().forEach((method, index) => {
      timeline.to(pointer, { ...aim(mock, method, 0.5, 0.6), duration: index === 0 ? 1 : 0.6, ease: GLIDE }).to({}, { duration: 0.25 });
    });
    click(timeline, pointer, pix, choose(pix));
    timeline
      .to(pointer, { x: "+=40", y: "+=80", opacity: 0, duration: 0.8, ease: "power2.inOut" }, "+=0.2")
      .to(settled, { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: SETTLE }, "-=0.4")
      .to(tick, { scale: 1, rotate: 0, duration: 0.6, ease: "back.out(2.6)" }, "-=0.45")
      .to(link, { scaleY: 1, duration: 0.5, ease: "power2.inOut" }, "+=0.2")
      .fromTo(pulse, { opacity: 1, y: 0 }, { y: () => link?.offsetHeight ?? 0, duration: 0.6, ease: "power1.in" }, "<0.1")
      .to(pulse, { opacity: 0, duration: 0.2 })
      .to(entry, { opacity: 1, y: 0, duration: 0.7, ease: SETTLE }, "-=0.25")
      .to(plus, { scale: 1.1, duration: 0.22, ease: "power2.out" }, "-=0.3")
      .to(plus, { scale: 1, duration: 0.5, ease: "back.out(3)" })
      .to({}, { duration: 1.8 })
      .to([settled, link, entry], { opacity: 0, duration: 0.5, ease: "power2.in", stagger: 0.06 });

    return choose(pix);
  },

  /* O cliente abre o acompanhamento: as etapas entram, a barra enche até o andamento de hoje contando o número e
     a previsão da entrega aparece. */
  project(mock, timeline) {
    const bar = one(mock, "bar");
    const percent = one(mock, "percent");
    const stages = all(mock, "stage");
    const due = one(mock, "due");
    if (!bar || !percent) return;
    const goal = parseInt(percent.textContent ?? "", 10) || 0;
    const label = percent.textContent ?? "";
    const counter = { value: 0 };
    const write = () => (percent.textContent = `${Math.round(counter.value)}%`);

    timeline
      .set(bar, { scaleX: 0 })
      .set(counter, { value: 0, onComplete: write })
      .set(stages, { opacity: 0, x: -12 })
      .set(due, { opacity: 0, y: 8 })
      .to(stages, { opacity: 1, x: 0, duration: 0.6, ease: SETTLE, stagger: 0.16 }, "+=0.3")
      .to(bar, { scaleX: 1, duration: 1.6, ease: GLIDE }, "-=0.2")
      .to(counter, { value: goal, duration: 1.6, ease: GLIDE, onUpdate: write }, "<")
      .to(due, { opacity: 1, y: 0, duration: 0.6, ease: SETTLE }, "-=0.4")
      .to({}, { duration: 2.6 })
      .to([...stages, due], { opacity: 0, duration: 0.5, ease: "power2.in", stagger: 0.04 })
      .to(bar, { scaleX: 0, duration: 0.6, ease: "power2.in" }, "<")
      .to(counter, { value: 0, duration: 0.6, ease: "power2.in", onUpdate: write }, "<");

    return () => {
      percent.textContent = label;
    };
  },
};

/**
 * O movimento da seção "Do primeiro contato ao pagamento", só para quem aceita movimento. Lê os atributos da
 * marcação, sempre dentro da própria seção (`data-journey`):
 *
 * - `data-journey-step`: o passo. Ganha `data-state` (`done`, `active` ou `todo`) conforme a rolagem, e o CSS
 *   desenha cada estado. O primeiro já nasce aceso;
 * - `data-journey-segment`: o trecho da linha entre um número e o seguinte, que enche com a rolagem pela variável
 *   `--journey-progress` (de 0 a 1), presa à barra de rolagem;
 * - `data-journey-screen`: o cartão da tela, que entra uma vez ao cruzar a tela e depois se inclina de leve
 *   seguindo o ponteiro;
 * - `data-journey-mock`: a tela desenhada, com o nome do passo. Cada uma tem a sua história em laço (`stories`),
 *   que só roda enquanto a tela está à vista, e as peças dela se acham por `data-j`.
 *
 * A seção ganha `data-live` enquanto isto roda. Sem ele (sem script ou com movimento reduzido) o CSS mostra tudo
 * aceso, a linha cheia e cada tela no estado final, que é como o servidor manda.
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

      const undo: (() => void)[] = [];
      const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

      steps.forEach((step, index) => {
        ScrollTrigger.create({ trigger: step, start: `top ${LINE}`, onEnter: () => activate(index), onLeaveBack: () => activate(Math.max(0, index - 1)) });

        const segment = step.querySelector<HTMLElement>("[data-journey-segment]");
        if (segment) {
          gsap.fromTo(segment, { "--journey-progress": 0 }, { "--journey-progress": 1, ease: "none", scrollTrigger: { trigger: step, start: `top ${LINE}`, end: `bottom ${LINE}`, scrub: 0.3 } });
        }

        const screen = step.querySelector<HTMLElement>("[data-journey-screen]");
        const mock = screen?.querySelector<HTMLElement>("[data-journey-mock]");
        if (!screen || !mock) return;

        /* A entrada: o cartão sobe do desfoque e a tela de dentro chega logo atrás, um pouco inclinada. */
        gsap
          .timeline({ scrollTrigger: { trigger: screen, start: "top 86%", once: true } })
          .fromTo(screen, { opacity: 0, y: 40, scale: 0.97, filter: "blur(10px)" }, { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 1, ease: SETTLE, clearProps: "filter" })
          .fromTo(mock, { y: 30, rotationX: 10, opacity: 0 }, { y: 0, rotationX: 0, opacity: 1, duration: 1.1, ease: SETTLE }, "-=0.75");

        /* A história da tela, em laço, tocando só enquanto ela está à vista. */
        const story = stories[mock.getAttribute("data-journey-mock") ?? ""];
        if (story) {
          const loop = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 0.3, repeatRefresh: true });
          const restore = story(mock, loop);
          if (restore) undo.push(restore);
          ScrollTrigger.create({ trigger: screen, start: "top 85%", end: "bottom 10%", onToggle: ({ isActive }) => (isActive ? loop.play() : loop.pause()) });
        }

        /* A inclinação que segue o ponteiro, só com mouse: a tela gira um pouco para o lado em que ele está. */
        if (fine) {
          const tiltX = gsap.quickTo(mock, "rotationX", { duration: 0.9, ease: "power3.out" });
          const tiltY = gsap.quickTo(mock, "rotationY", { duration: 0.9, ease: "power3.out" });
          const move = (event: PointerEvent) => {
            const box = screen.getBoundingClientRect();
            tiltY(((event.clientX - box.left) / box.width - 0.5) * 7);
            tiltX(((event.clientY - box.top) / box.height - 0.5) * -6);
          };
          const leave = () => {
            tiltX(0);
            tiltY(0);
          };
          screen.addEventListener("pointermove", move);
          screen.addEventListener("pointerleave", leave);
          undo.push(() => {
            screen.removeEventListener("pointermove", move);
            screen.removeEventListener("pointerleave", leave);
          });
        }
      });

      return () => {
        undo.forEach((fn) => fn());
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
