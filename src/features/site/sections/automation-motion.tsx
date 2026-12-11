"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";

/* As duas curvas do site: a que assenta e o estalo curto de uma peça que chega (as mesmas de `SiteMotion`). */
const SETTLE = "power4.out";
const POP = "back.out(1.5)";

/* Quanto tempo um passo fica "rodando", com o anel girando, antes de terminar. */
const RUN = 0.7;

/* O pulso é um traço curto que corre pela ligação. A curva tem `pathLength` 1, então o deslocamento é a fração do
   caminho: começa escondido antes da saída e termina depois da entrada, com folga para a ponta redonda não sobrar. */
const PULSE_HIDDEN = 0.2;
const PULSE_GONE = -1.04;

/* O deslocamento do traço anda pelo atributo do SVG, e não pelo estilo: como propriedade de CSS o GSAP o escreve em
   pixels e a fração se perde (pedido 0,2, o navegador recebeu `0px`), e aqui ele é uma fração do caminho. */
const OFFSET = "stroke-dashoffset";
const offset = (value: number) => ({ attr: { [OFFSET]: value } });

type Timeline = gsap.core.Timeline;
type RunState = "running" | "active" | "done";

/** Uma tela só toca enquanto está à vista: fora dela a sequência para, sem gastar quadro. */
function playInView(trigger: Element, timeline: Timeline) {
  ScrollTrigger.create({
    trigger,
    start: "top 80%",
    end: "bottom 8%",
    onEnter: () => timeline.play(),
    onEnterBack: () => timeline.play(),
    onLeave: () => timeline.pause(),
    onLeaveBack: () => timeline.pause(),
  });
}

const setRun = (element: Element, state: RunState | null) => (state ? element.setAttribute("data-run", state) : element.removeAttribute("data-run"));

/* A execução no quadro. O servidor manda o fluxo já terminado; aqui ele volta ao começo e a história é contada: as
   ligações se desenham, o "Testar fluxo" é apertado e, passo a passo, o pulso corre pela ligação, o nó acende
   "rodando" e depois "feito", e a linha dele entra no registro. O ramo do Não fica parado, como numa execução de
   verdade. Os estados são atributos (`data-run`, `data-on`, `data-busy`) que o CSS desenha; aqui só andam o traço das
   ligações, o toque no botão e a câmera. Devolve a limpeza, que repõe o estado terminado. */
function execution(editor: HTMLElement) {
  const viewport = editor.querySelector<HTMLElement>("[data-auto-viewport]");
  const nodes = gsap.utils.toArray<SVGGElement>("[data-auto-node]", editor);
  const edges = gsap.utils.toArray<SVGGElement>("[data-auto-edge]", editor);
  const lines = gsap.utils.toArray<SVGPathElement>("[data-auto-line]", editor);
  const pulses = gsap.utils.toArray<SVGPathElement>("[data-auto-pulse]", editor);
  const rows = gsap.utils.toArray<HTMLElement>("[data-auto-log]", editor);
  const total = editor.querySelector<HTMLElement>("[data-auto-total]");
  const test = editor.querySelector<HTMLElement>("[data-auto-test]");

  const order = (element: Element) => Number(element.getAttribute("data-auto-step"));
  const steps = nodes.filter((node) => node.hasAttribute("data-auto-step")).sort((a, b) => order(a) - order(b));
  const visited = edges.filter((edge) => edge.hasAttribute("data-auto-into"));
  if (steps.length === 0) return () => undefined;

  /* Em tela estreita o quadro é mais largo que a moldura e rola por dentro dela: a câmera acompanha o passo da vez,
     como quem arrasta o quadro. Com o quadro inteiro à vista não há o que rolar e nada acontece. */
  const camera = { x: 0 };
  let pan: gsap.core.Tween | undefined;
  const follow = (node: Element) => {
    if (!viewport) return;
    const room = viewport.scrollWidth - viewport.clientWidth;
    if (room <= 0) return;

    const box = node.getBoundingClientRect();
    const frame = viewport.getBoundingClientRect();
    const center = box.left - frame.left + viewport.scrollLeft + box.width / 2;
    camera.x = viewport.scrollLeft;
    pan?.kill();
    pan = gsap.to(camera, {
      x: gsap.utils.clamp(0, room, center - viewport.clientWidth / 2),
      duration: 0.8,
      ease: "power2.inOut",
      onUpdate: () => {
        viewport.scrollLeft = camera.x;
      },
    });
  };

  /* Tira todo estado do quadro: nenhum nó rodou, nenhuma ligação foi percorrida e o registro está vazio. */
  const clear = () => {
    nodes.forEach((node) => setRun(node, null));
    edges.forEach((edge) => setRun(edge, null));
    rows.forEach((row) => row.removeAttribute("data-on"));
    total?.removeAttribute("data-on");
    test?.removeAttribute("data-busy");
  };

  const reset = () => {
    clear();
    gsap.set(lines, { ...offset(1), opacity: 1 });
    gsap.set(pulses, offset(PULSE_HIDDEN));
    follow(steps[0]);
  };

  editor.setAttribute("data-live", "");
  reset();

  const timeline = gsap.timeline({ paused: true, repeat: -1 });
  timeline.call(reset).to(lines, { ...offset(0), duration: 0.55, ease: "power2.out", stagger: 0.1 }, 0.3);

  if (test) {
    timeline
      .to(test, { scale: 0.92, duration: 0.12, ease: "power1.in" }, "+=0.3")
      .call(() => test.setAttribute("data-busy", ""))
      .to(test, { scale: 1, duration: 0.28, ease: POP });
  }

  steps.forEach((node, index) => {
    const edge = visited.find((item) => Number(item.getAttribute("data-auto-into")) === order(node));
    if (edge) {
      timeline
        .call(() => setRun(edge, "active"))
        .to(gsap.utils.toArray<SVGPathElement>("[data-auto-pulse]", edge), { ...offset(PULSE_GONE), duration: 0.6, ease: "power1.inOut" })
        .call(() => setRun(edge, "done"), [], "-=0.1");
    }
    timeline
      .call(() => {
        setRun(node, "running");
        follow(node);
      })
      .call(
        () => {
          setRun(node, "done");
          rows[index]?.setAttribute("data-on", "");
        },
        [],
        `+=${RUN}`,
      )
      .to({}, { duration: 0.2 });
  });

  timeline
    .call(() => {
      total?.setAttribute("data-on", "");
      test?.removeAttribute("data-busy");
    })
    .to({}, { duration: 3.2 })
    .to(lines, { opacity: 0, duration: 0.4, ease: "power1.in" });

  playInView(editor.querySelector("[data-auto-canvas]") ?? editor, timeline);

  /* A limpeza roda depois de o GSAP desfazer o que ele mesmo criou. O traço das ligações também é escrito de dentro
     da sequência, fora do alcance dele, e por isso volta à mão ao que o servidor mandou; nada de GSAP aqui, para não
     deixar estilo para trás. */
  return () => {
    pan?.kill();
    lines.forEach((line) => {
      line.removeAttribute(OFFSET);
      line.style.removeProperty("opacity");
    });
    pulses.forEach((pulse) => pulse.setAttribute(OFFSET, String(PULSE_HIDDEN)));
    editor.removeAttribute("data-live");
    clear();
    steps.forEach((node) => setRun(node, "done"));
    visited.forEach((edge) => setRun(edge, "done"));
    if (viewport) viewport.scrollLeft = 0;
  };
}

/* As telas pequenas dos cartões: as peças (`data-auto-item`) entram uma a uma, cada uma depois da espera escrita no
   próprio atributo, ficam um respiro e somem para recomeçar. Escondidas, seguem ocupando o lugar delas, então nada
   empurra nada. */
function sequence(box: HTMLElement) {
  const items = gsap.utils.toArray<HTMLElement>("[data-auto-item]", box);
  if (items.length === 0) return;

  gsap.set(items, { opacity: 0, y: 8 });

  const timeline = gsap.timeline({ paused: true, repeat: -1 });
  items.forEach((item) => {
    timeline.to(item, { opacity: 1, y: 0, duration: 0.5, ease: SETTLE }, `+=${Number(item.getAttribute("data-auto-item")) || 0.6}`);
  });
  timeline.to({}, { duration: 3.4 }).to(items, { opacity: 0, duration: 0.35, ease: "power1.in" }).set(items, { y: 8 });
  playInView(box, timeline);
}

/**
 * O movimento da seção de automação, restrito a ela (`#automacao`). A marcação é do servidor e já está completa sem
 * isto: o quadro sai com a execução terminada e os cartões com tudo à vista. Aqui entram, por cima:
 *
 * - `data-auto-editor`: a execução contada no quadro do editor, em laço;
 * - `data-auto-sequence`: a pergunta ao SpeculAI e a resposta da API, peça por peça, em laço.
 *
 * As duas só tocam enquanto estão à vista. Com movimento reduzido nada disto roda e a seção fica como o servidor
 * mandou. A entrada das peças ao cruzar a tela (`data-reveal`) é do `SiteMotion`, e não daqui.
 */
export function AutomationMotion() {
  useEffect(() => {
    const root = document.getElementById("automacao");
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const stops = gsap.utils.toArray<HTMLElement>("[data-auto-editor]", root).map(execution);
      gsap.utils.toArray<HTMLElement>("[data-auto-sequence]", root).forEach(sequence);
      return () => stops.forEach((stop) => stop());
    });

    return () => media.revert();
  }, []);

  return null;
}
