"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";
import { signatureStamp } from "@/features/quotes/signature";
import styles from "./client.module.css";

/* As curvas do site: a que assenta, das entradas, a que vai e volta, das rolagens, e o estalo de quem é apertado. */
const SETTLE = "power4.out";
const GLIDE = "power2.inOut";
const POP = "back.out(1.6)";

/* O traço da assinatura da contratante, num quadro de 240 por 80, que é a proporção da assinatura que a página
   guarda. Desenhado com `pathLength` 1, para o movimento puxar o traço de ponta a ponta sem medir o caminho. */
const SIGNATURE = "M22 58c6-22 14-40 20-40 6 0 2 36 8 36 6 0 12-34 20-34 6 0 0 34 8 34 8 0 10-18 20-18 10 0 2 18 10 18 8 0 8-16 16-16 6 0 2 14 10 14 12 0 12-40 22-42 8-2-4 44 8 44 10 0 14-20 24-20 8 0 6 14 16 12 8-2 14-8 22-14";
const SVG = "http://www.w3.org/2000/svg";

type Scene = {
  item: HTMLElement;
  frame: HTMLElement;
  viewport: HTMLElement;
  scroll: HTMLElement;
  cursor: SVGElement;
};

const within = (scene: Scene, selector: string) => scene.item.querySelector<HTMLElement>(selector);
const byText = (scene: Scene, text: string) => Array.from(scene.item.querySelectorAll<HTMLElement>("button")).find((button) => button.textContent?.trim() === text) ?? null;

/* A redução da página dentro da moldura, e as medidas da página na unidade dela (antes da redução). */
const ratio = (scene: Scene) => scene.frame.clientWidth / scene.viewport.offsetWidth;
const limit = (scene: Scene) => Math.max(0, scene.scroll.offsetHeight - scene.viewport.offsetHeight);
const topOf = (scene: Scene, element: Element) => (element.getBoundingClientRect().top - scene.scroll.getBoundingClientRect().top) / ratio(scene);

/* O lugar de um elemento dentro da moldura, na medida da tela, para o ponteiro pousar nele. */
const spot = (scene: Scene, element: Element | null) => {
  const box = scene.frame.getBoundingClientRect();
  if (!element) return { x: box.width * 0.5, y: box.height * 0.5 };
  const target = element.getBoundingClientRect();
  return { x: target.left - box.left + target.width * 0.5, y: target.top - box.top + target.height * 0.5 };
};

/* A assinatura da contratante no bloco de assinaturas da folha: o traço entra no lugar em que a página põe a
   imagem da assinatura, e a linha de baixo guarda o texto de antes para o laço devolver. */
function signatureOf(scene: Scene) {
  const signer = within(scene, 'section[aria-label="Assinaturas"]')?.lastElementChild;
  const slot = signer?.firstElementChild;
  const status = signer?.lastElementChild;
  if (!slot || !(status instanceof HTMLElement)) return null;

  let path = slot.querySelector<SVGPathElement>("path");
  if (!path) {
    const drawing = document.createElementNS(SVG, "svg");
    drawing.setAttribute("viewBox", "0 0 240 80");
    drawing.setAttribute("class", styles.ink);
    path = document.createElementNS(SVG, "path");
    path.setAttribute("d", SIGNATURE);
    path.setAttribute("pathLength", "1");
    path.setAttribute("stroke-dasharray", "1 2");
    drawing.append(path);
    slot.append(drawing);
  }
  status.dataset.before ??= status.textContent ?? "";
  return { path, status };
}

function restore(scene: Scene) {
  scene.frame.removeAttribute("data-step");
  scene.frame.removeAttribute("data-notice");
  gsap.set(scene.scroll, { y: 0 });
  gsap.set(scene.cursor, { opacity: 0, scale: 1 });

  const page = scene.frame.dataset.page;
  if (page === "contract") {
    const signature = signatureOf(scene);
    if (signature) {
      gsap.set(signature.path, { strokeDashoffset: 1 });
      signature.status.textContent = signature.status.dataset.before ?? "";
    }
  }
  if (page === "survey") within(scene, "[data-client-survey]")?.dispatchEvent(new Event("client:reset"));
}

/* A história de uma página, do começo: ela rola até a ação, o ponteiro aperta, e a página responde. */
function story(scene: Scene, onEnd: () => void) {
  const timeline = gsap.timeline({ onComplete: onEnd });
  const page = scene.frame.dataset.page;
  const mark = (step: boolean, notice: boolean) => {
    scene.frame.toggleAttribute("data-step", step);
    if (step) scene.frame.setAttribute("data-step", "done");
    scene.frame.toggleAttribute("data-notice", notice);
  };

  const rollTo = (where: () => number, duration: number) => timeline.to(scene.scroll, { y: () => -Math.min(limit(scene), Math.max(0, where())), duration, ease: GLIDE });
  /* Rola até o elemento ficar a uma fração da altura da janela. */
  const reach = (find: () => Element | null, at: number, duration: number) =>
    rollTo(() => {
      const element = find();
      return element ? topOf(scene, element) - scene.viewport.offsetHeight * at : 0;
    }, duration);

  /* O ponteiro entra pelo canto, vai até o alvo e aperta; o que acontece depois é de quem chamou. */
  const press = (find: () => Element | null, then: () => void) => {
    timeline
      .set(scene.cursor, { x: () => scene.frame.clientWidth * 0.86, y: () => scene.frame.clientHeight * 0.7, scale: 1 })
      .to(scene.cursor, { opacity: 1, duration: 0.25, ease: "power1.out" })
      .to(scene.cursor, { x: () => spot(scene, find()).x, y: () => spot(scene, find()).y, duration: 0.95, ease: "power3.inOut" }, "<")
      .to(scene.cursor, { scale: 0.82, duration: 0.11, ease: "power1.in" }, "+=0.12")
      .call(then)
      .to(scene.cursor, { scale: 1, duration: 0.3, ease: POP })
      .to(scene.cursor, { opacity: 0, duration: 0.3, ease: "power1.in" }, "+=0.35");
  };

  timeline.to({}, { duration: 0.9 });

  if (page === "quote") {
    rollTo(() => limit(scene), 2.2);
    press(
      () => within(scene, "[data-client-press]"),
      () => mark(true, true),
    );
    timeline.to({}, { duration: 2.8 }).call(() => mark(true, false));
  }

  if (page === "contract") {
    const signature = signatureOf(scene);
    reach(() => within(scene, 'section[aria-label="Assinaturas"]'), 0.46, 3.4);
    press(
      () => within(scene, "[data-client-press]"),
      () => undefined,
    );
    if (signature) {
      /* O traço mede 1 de ponta a ponta, então o recuo anda em frações: sem `autoRound` desligado o gsap
         arredondaria para pixel inteiro e a assinatura apareceria de uma vez. */
      timeline.to(signature.path, { strokeDashoffset: 0, duration: 1.3, ease: "power1.inOut", autoRound: false }, "-=0.5").call(() => {
        signature.status.textContent = `Assinado digitalmente em ${signatureStamp(new Date().toISOString())}`;
      });
    }
    timeline.call(() => mark(true, true)).to({}, { duration: 2.8 }).call(() => mark(true, false));
  }

  if (page === "charge") {
    reach(() => within(scene, 'ul[aria-label="Parcelas"]'), 0.3, 1.4);
    press(
      () => within(scene, 'ul[aria-label="Parcelas"] button'),
      () => mark(true, true),
    );
    timeline.to({}, { duration: 2.8 }).call(() => mark(true, false));
  }

  if (page === "tracking") {
    timeline.to({}, { duration: 0.5 }).call(() => mark(true, false)).to({}, { duration: 1.4 });
    rollTo(() => limit(scene), 3.2);
    timeline.to({}, { duration: 1.4 });
  }

  if (page === "survey") {
    const score = () => byText(scene, "9");
    const send = () => byText(scene, "Enviar resposta");
    reach(score, 0.45, 1.1);
    press(score, () => score()?.click());
    reach(send, 0.7, 0.9);
    press(send, () => {
      send()?.click();
      gsap.to(scene.scroll, { y: 0, duration: 0.5, ease: GLIDE });
    });
    timeline.to({}, { duration: 2.6 });
  }

  timeline.to({}, { duration: 0.5 });
  return timeline;
}

/**
 * O movimento da seção "O que o seu cliente vê". A seção é do servidor e já está legível sem isto, com as molduras
 * num trilho que rola de lado; aqui o trilho vira um palco, lendo os atributos `data-client-*` da marcação e sem
 * sair do elemento raiz da seção:
 *
 * - `data-client-rail`: o trilho. A página da vez é a que está no centro dele (`data-active` no item), e quem
 *   move é a rolagem nativa, então arrastar no celular e as abas dão no mesmo lugar;
 * - `data-client-tab`: as abas, que levam o trilho até a página e mostram qual é a da vez;
 * - `data-client-frame`: a moldura, que recebe `data-step="done"` (o CSS troca o antes pelo depois) e
 *   `data-notice` (o aviso desce);
 * - `data-client-scroll`: a página dentro da moldura, que o movimento desloca como quem rola;
 * - `data-client-cursor` e `data-client-press`: o ponteiro e o botão que ele aperta.
 *
 * Só a página da vez conta a história dela: rola até a ação, o ponteiro aperta e a página responde. No contrato o
 * traço da assinatura é desenhado no bloco de assinaturas da folha; na pesquisa o movimento clica de verdade na
 * nota e no enviar, porque a página é a real e guarda a resposta dentro dela. Quando a história acaba o trilho
 * passa para a próxima, a não ser que o mouse esteja sobre ele. Tudo para quando a seção sai da tela. Com
 * movimento reduzido as abas e o destaque continuam, sem história e sem passar sozinho.
 */
export function ClientMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-client]");
    const rail = root?.querySelector<HTMLElement>("[data-client-rail]");
    const strip = root?.querySelector<HTMLElement>("[data-client-tabs]");
    if (!root || !rail) return;

    const scenes = Array.from(root.querySelectorAll<HTMLElement>("[data-client-item]")).flatMap((item) => {
      const frame = item.querySelector<HTMLElement>("[data-client-frame]");
      const viewport = item.querySelector<HTMLElement>("[data-client-viewport]");
      const scroll = item.querySelector<HTMLElement>("[data-client-scroll]");
      const cursor = item.querySelector<SVGElement>("[data-client-cursor]");
      return frame && viewport && scroll && cursor ? [{ item, frame, viewport, scroll, cursor }] : [];
    });
    const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-client-tab]"));
    if (scenes.length === 0) return;

    gsap.registerPlugin(ScrollTrigger);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let active = 0;
    let playing = -1;
    let visible = false;
    let held = false;
    let current: gsap.core.Timeline | null = null;
    let settle = 0;

    const middle = (element: Element) => {
      const box = element.getBoundingClientRect();
      return box.left + box.width / 2;
    };
    const go = (index: number) => rail.scrollTo({ left: rail.scrollLeft + middle(scenes[index].item) - middle(rail), behavior: still ? "auto" : "smooth" });

    const light = (index: number) => {
      active = index;
      scenes.forEach((scene, position) => scene.item.toggleAttribute("data-active", position === index));
      tabs.forEach((tab, position) => tab.setAttribute("aria-pressed", String(position === index)));
      const tab = tabs[index];
      if (strip && tab) strip.scrollTo({ left: strip.scrollLeft + middle(tab) - middle(strip), behavior: still ? "auto" : "smooth" });
    };

    const stop = () => {
      current?.kill();
      current = null;
      if (playing >= 0) restore(scenes[playing]);
      playing = -1;
    };

    const play = (index: number) => {
      if (still || !visible) return;
      if (playing === index && current) return void current.play();
      stop();
      playing = index;
      restore(scenes[index]);
      current = story(scenes[index], () => {
        if (!visible) return;
        if (held) return void current?.restart();
        go((index + 1) % scenes.length);
        /* Com uma página só à vista não há para onde passar: a história recomeça. */
        if (scenes.length === 1) current?.restart();
      });
    };

    const nearest = () => {
      const center = middle(rail);
      return scenes.reduce((best, scene, index) => (Math.abs(middle(scene.item) - center) < Math.abs(middle(scenes[best].item) - center) ? index : best), 0);
    };

    /* O destaque acompanha a rolagem; a história só começa quando o trilho assenta, para as páginas por onde a
       rolagem só passa não começarem e pararem no caminho. */
    const onScroll = () => {
      const index = nearest();
      if (index !== active) light(index);
      window.clearTimeout(settle);
      settle = window.setTimeout(() => play(active), 160);
    };

    const onEnter = (event: PointerEvent) => {
      if (event.pointerType === "mouse") held = true;
    };
    const onLeave = () => {
      held = false;
    };

    const cleanups: (() => void)[] = [];
    const listen = <Target extends EventTarget>(target: Target, type: string, handler: (event: never) => void, options?: AddEventListenerOptions) => {
      target.addEventListener(type, handler as EventListener, options);
      cleanups.push(() => target.removeEventListener(type, handler as EventListener, options));
    };

    listen(rail, "scroll", onScroll, { passive: true });
    listen(rail, "pointerenter", onEnter);
    listen(rail, "pointerleave", onLeave);
    tabs.forEach((tab, index) => listen(tab, "click", () => go(index)));
    scenes.forEach((scene, index) => listen(scene.item, "click", () => index !== active && go(index)));

    root.setAttribute("data-live", "");
    light(nearest());

    const context = gsap.context(() => {
      if (!still) gsap.from(rail, { opacity: 0, y: 48, duration: 1, ease: SETTLE, clearProps: "opacity,transform", scrollTrigger: { trigger: rail, start: "top 88%", once: true } });

      ScrollTrigger.create({
        trigger: rail,
        start: "top 78%",
        end: "bottom 12%",
        onToggle: (self) => {
          visible = self.isActive;
          if (visible) play(active);
          else current?.pause();
        },
      });
    }, root);

    return () => {
      window.clearTimeout(settle);
      cleanups.forEach((cleanup) => cleanup());
      stop();
      context.revert();
      root.removeAttribute("data-live");
    };
  }, []);

  return null;
}
