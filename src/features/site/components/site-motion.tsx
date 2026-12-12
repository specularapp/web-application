"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";

/* A curva de entrada da referência, a que assenta: sai rápido e pousa devagar. */
const SETTLE = "power4.out";
/* O estalo curto das peças que chegam numa conversa: passa um fio do ponto e volta. */
const POP = "back.out(1.5)";

type Timeline = gsap.core.Timeline;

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

/* A conversa que cresce de baixo para cima, como numa conversa de verdade: cada peça nasce sem altura e abre,
   empurrando as de cima, que saem pelo topo quando não cabem mais. Quem digita fica sempre logo abaixo da última
   mensagem. Devolve a linha do tempo de uma passada, que começa recolhendo tudo. */
function chat(box: HTMLElement, pace: number) {
  const items = gsap.utils.toArray<HTMLElement>("[data-seq]", box);
  const typing = box.querySelector<HTMLElement>("[data-typing]");
  const margins = items.map((item) => {
    const style = getComputedStyle(item);
    return { marginTop: style.marginTop, marginBottom: style.marginBottom };
  });
  const closed = { height: 0, marginTop: 0, marginBottom: 0, opacity: 0, overflow: "hidden" };
  gsap.set(items, closed);
  if (typing) gsap.set(typing, { opacity: 0 });

  const timeline = gsap.timeline().set(items, closed);
  if (typing) timeline.set(typing, { opacity: 0 });
  items.forEach((item, index) => {
    if (typing) timeline.to(typing, { opacity: 1, duration: 0.18 });
    timeline.to({}, { duration: pace });
    if (typing) timeline.to(typing, { opacity: 0, duration: 0.12 });
    timeline.to(item, { height: "auto", ...margins[index], duration: 0.5, ease: SETTLE }, "<").to(item, { opacity: 1, duration: 0.35, ease: "power1.out" }, "<0.08").set(item, { overflow: "visible" });
  });
  return timeline.to({}, { duration: 2.2 });
}

/* O quadro de tarefas: os cartões chegam em cascata e dois deles andam de etapa. Cada cartão que anda existe duas
   vezes: onde sai (`data-task-move`) e, fechado, onde chega (`data-task-slot`). O de saída se levanta, voa até o
   lugar do outro enquanto a coluna de origem fecha o vão e a de destino abre espaço, pousa, e os dois trocam. A
   distância é medida na tela e desfeita da escala da prévia, porque o deslocamento vale na medida de dentro. */
function tasks(scene: HTMLElement) {
  const cards = gsap.utils.toArray<HTMLElement>("[data-task-card]", scene);
  const counts = (values: Record<string, number>) => () => Object.entries(values).forEach(([id, value]) => scene.querySelectorAll(`[data-task-count="${id}"]`).forEach((node) => (node.textContent = String(value))));
  const slots = gsap.utils.toArray<HTMLElement>("[data-task-slot]", scene);
  const movers = gsap.utils.toArray<HTMLElement>("[data-task-move]", scene);
  const inners = movers.map((mover) => mover.querySelector<HTMLElement>("[data-task-inner]")).filter((inner): inner is HTMLElement => inner !== null);
  const start = { backlog: 2, todo: 2, doing: 1, review: 1 };

  const timeline = gsap
    .timeline()
    .call(counts(start))
    .set(slots, { height: 0, opacity: 0, overflow: "hidden" })
    .set(movers, { height: "auto", clearProps: "height" })
    .set(inners, { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, boxShadow: "none" })
    .fromTo(cards, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: SETTLE, stagger: 0.06 })
    .set(slots, { opacity: 0 });

  const move = (key: string, after: Record<string, number>) => {
    const mover = scene.querySelector<HTMLElement>(`[data-task-move="${key}"]`);
    const slot = scene.querySelector<HTMLElement>(`[data-task-slot="${key}"]`);
    const inner = mover?.querySelector<HTMLElement>("[data-task-inner]");
    const column = mover?.closest<HTMLElement>("[data-task-column]");
    if (!mover || !slot || !inner || !column) return;

    const delta = () => {
      const from = mover.getBoundingClientRect();
      const to = slot.getBoundingClientRect();
      const scale = from.width / mover.offsetWidth || 1;
      return { x: (to.left - from.left) / scale, y: (to.top - from.top) / scale };
    };
    timeline
      .to({}, { duration: 0.7 })
      .call(() => column.setAttribute("data-lift", ""))
      .to(inner, { scale: 1.03, rotate: 1.6, boxShadow: "0 1.25rem 2.5rem -0.75rem rgb(0 0 0 / 0.55)", duration: 0.28, ease: "power2.out" })
      .to(inner, { x: () => delta().x, y: () => delta().y, duration: 0.8, ease: "power2.inOut" })
      .to(mover, { height: 0, duration: 0.55, ease: SETTLE }, "<0.1")
      .to(slot, { height: "auto", duration: 0.55, ease: SETTLE }, "<")
      .to(inner, { scale: 1, rotate: 0, boxShadow: "none", duration: 0.22, ease: "power2.out" })
      .set(slot, { opacity: 1, overflow: "visible" })
      .set(inner, { opacity: 0 })
      .call(() => column.removeAttribute("data-lift"))
      .call(counts(after));
  };
  move("a", { backlog: 2, todo: 1, doing: 2, review: 1 });
  move("b", { backlog: 2, todo: 1, doing: 1, review: 2 });
  return timeline.to({}, { duration: 1.6 });
}

/* O editor de fluxos: uma execução corre pelo desenho. Cada nó gira o anel de "rodando" e vira "feito" (os estados
   são os do editor de verdade, em `data-run`), e um pulso corre pela ligação até o próximo. Depois do terceiro nó
   o fluxo abre em dois ramos, que rodam juntos. */
function flows(scene: HTMLElement) {
  const nodes = gsap.utils.toArray<HTMLElement>("[data-flow-node]", scene);
  const pulses = gsap.utils.toArray<SVGPathElement>("[data-flow-edge]", scene);
  const mark = (index: number, state: string | null) => () => {
    const node = nodes[index];
    if (!node) return;
    if (state) node.setAttribute("data-run", state);
    else node.removeAttribute("data-run");
  };
  const reset = () => nodes.forEach((node) => node.removeAttribute("data-run"));

  const timeline = gsap.timeline().call(reset).set(pulses, { strokeDashoffset: 1, opacity: 1 }).fromTo(nodes, { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: 0.45, ease: POP, stagger: 0.07 });
  const run = (index: number, at?: string) => timeline.call(mark(index, "running"), [], at).to({}, { duration: 0.62 }).call(mark(index, "done"));
  const pulse = (index: number, at?: string) => timeline.to(pulses[index] ?? {}, { strokeDashoffset: 0, duration: 0.5, ease: "power1.inOut" }, at);

  timeline.to({}, { duration: 0.4 });
  run(0);
  pulse(0);
  run(1);
  pulse(1);
  run(2);
  timeline.addLabel("fork");
  pulse(2, "fork");
  pulse(4, "fork");
  timeline.addLabel("branches");
  timeline.call(mark(5, "running"), [], "branches");
  run(3, "branches");
  timeline.call(mark(5, "done"));
  pulse(3);
  run(4);
  return timeline.to(pulses, { opacity: 0.35, duration: 0.5 }).to({}, { duration: 1.6 });
}

/* A prévia do herói alterna três telas do sistema: as conversas, as tarefas e os fluxos. A cada troca o menu
   lateral acompanha (a pasta abre, a página acende), o caminho e a ação do topo mudam, e a tela que sai some
   subindo num desfoque enquanto a outra chega de baixo; então a cena conta a história dela. Em tela estreita só
   a conversa aparece, e ela roda sozinha em laço. */
function preview(box: HTMLElement) {
  const scene = (name: string) => box.querySelector<HTMLElement>(`[data-scene="${name}"][class*="appScene"]`);
  const chatScene = scene("chat");
  const tasksScene = scene("tasks");
  const flowsScene = scene("flows");
  if (!chatScene) return;

  const master = gsap.timeline({ paused: true, repeat: -1 });
  if (!tasksScene || !flowsScene || window.matchMedia("(max-width: 60rem)").matches) {
    master.add(chat(chatScene, 0.8)).to(gsap.utils.toArray<HTMLElement>("[data-seq]", chatScene), { opacity: 0, duration: 0.35, ease: "power1.in" });
    playInView(box, master);
    return;
  }

  /* O menu lateral acompanha a cena: a pasta dela abre, as outras fecham, e a página da vez fica marcada. */
  const activate = (name: string) => () => {
    box.setAttribute("data-scene", name);
    box.querySelectorAll<HTMLElement>("[data-scene-folder]").forEach((folder) => {
      const open = folder.getAttribute("data-scene-folder") === name;
      folder.querySelector("[data-scene-sub]")?.toggleAttribute("data-open", open);
      folder.querySelector("[data-scene-chevron]")?.toggleAttribute("data-open", open);
      folder.querySelector("[data-scene-parent]")?.toggleAttribute("data-parent", open);
    });
    box.querySelectorAll<HTMLElement>("[data-scene-row]").forEach((row) => row.toggleAttribute("data-active", row.getAttribute("data-scene-row") === name));
  };

  const scenes = [
    { name: "chat", element: chatScene, story: chat(chatScene, 0.8) },
    { name: "tasks", element: tasksScene, story: tasks(tasksScene) },
    { name: "flows", element: flowsScene, story: flows(flowsScene) },
  ];
  gsap.set([tasksScene, flowsScene], { autoAlpha: 0 });
  gsap.set(chatScene, { autoAlpha: 1 });

  scenes.forEach((current, index) => {
    const previous = scenes[(index + scenes.length - 1) % scenes.length];
    if (!previous) return;
    master
      .call(activate(current.name))
      .to(previous.element, { autoAlpha: 0, y: -10, filter: "blur(8px)", duration: 0.4, ease: "power1.in" })
      .fromTo(current.element, { autoAlpha: 0, y: 14, filter: "blur(10px)" }, { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.6, ease: SETTLE, clearProps: "filter" }, ">-0.08")
      .add(current.story, "<0.15");
  });
  playInView(box, master);
}

/* Os fluxos das áreas, como a abertura do n8n (2026-12-11, a pedido: "uma animação tipo automação igual tem no
   n8n", e depois "faz 3 fluxos ... mais fluido e mais elegante"). Os três se revezam no mesmo quadro. Cada um se
   monta nó a nó: a ligação se desenha e o passo nasce na ponta dela, crescendo de leve, com o nome entrando um
   instante depois. Então a execução corre de ponta a ponta: o passo acende, fica verde, e um pulso desliza pela
   ligação até o seguinte. No fim o fluxo sai num fundido e o próximo começa a se montar. O "+" com a etiqueta
   que chama fica, de um fluxo para o outro. */
function network(box: HTMLElement) {
  const boards = gsap.utils.toArray<HTMLElement>("[data-flow-board]", box);
  const plus = box.querySelector<HTMLElement>("[data-flow-plus]");
  const cta = box.querySelector<HTMLElement>("[data-flow-cta]");
  const scroller = box.closest<HTMLElement>("[data-flow-scroller]");
  if (boards.length === 0) return;

  /* No celular o quadro é mais largo que a tela: a câmera desliza até o passo da vez. */
  const follow = (target: Element | null) => () => {
    if (!scroller || !target || scroller.scrollWidth <= scroller.clientWidth + 1) return;
    const frame = scroller.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    const goal = scroller.scrollLeft + rect.left + rect.width / 2 - frame.left - frame.width / 2;
    gsap.to(scroller, { scrollLeft: Math.max(0, goal), duration: 0.9, ease: "power2.inOut", overwrite: true });
  };

  const parts = (board: HTMLElement) => ({
    steps: gsap.utils.toArray<HTMLElement>("[data-flow-step]", board),
    boxes: gsap.utils.toArray<HTMLElement>("[data-flow-box]", board),
    labels: gsap.utils.toArray<HTMLElement>("[data-flow-label]", board),
    lines: gsap.utils.toArray<SVGPathElement>("[data-flow-line]", board),
    runs: gsap.utils.toArray<SVGPathElement>("[data-flow-run]", board),
    tags: gsap.utils.toArray<SVGTextElement>("[data-flow-tag]", board),
  });

  const reset = (board: HTMLElement) => {
    const { steps, boxes, labels, lines, runs, tags } = parts(board);
    steps.forEach((step) => step.removeAttribute("data-run"));
    gsap.set(board, { autoAlpha: 0, y: 0, filter: "blur(0px)" });
    gsap.set(boxes, { opacity: 0, scale: 0.9, y: 8 });
    gsap.set(labels, { opacity: 0, y: 6 });
    gsap.set(lines, { attr: { "stroke-dasharray": "1 1", "stroke-dashoffset": 1 } });
    gsap.set(runs, { opacity: 0, attr: { "stroke-dasharray": "0.2 1.3", "stroke-dashoffset": 0.2 } });
    gsap.set(tags, { opacity: 0 });
  };
  boards.forEach(reset);
  if (plus) gsap.set(plus, { opacity: 0, scale: 0.7 });
  if (cta) gsap.set(cta, { opacity: 0, y: 6 });

  const master = gsap.timeline({ paused: true, repeat: -1, onRepeat: () => boards.forEach(reset) });

  boards.forEach((board, index) => {
    const { steps, boxes, labels } = parts(board);
    const stepAt = (i: number) => steps[i] ?? null;
    const link = (key: string) => board.querySelector<SVGPathElement>(`[data-flow-link="${key}"] [data-flow-line]`);
    const run = (key: string) => board.querySelector<SVGPathElement>(`[data-flow-link="${key}"] [data-flow-run]`);
    const tag = (key: string) => board.querySelector<SVGTextElement>(`[data-flow-link="${key}"] [data-flow-tag]`);
    const keys = gsap.utils.toArray<SVGGElement>("[data-flow-link]", board).map((group) => group.getAttribute("data-flow-link") ?? "");
    const into = (target: number) => keys.filter((key) => key.endsWith(`-${target}`) && key !== "end");
    const set = (i: number, state: string | null) => () => {
      const step = stepAt(i);
      if (!step) return;
      if (state) step.setAttribute("data-run", state);
      else step.removeAttribute("data-run");
    };

    /* A ordem em que os passos nascem e rodam: por coluna, da esquerda para a direita. */
    const columns = new Map<number, number[]>();
    steps.forEach((step, i) => {
      const column = Number(step.getAttribute("data-col") ?? 0);
      columns.set(column, [...(columns.get(column) ?? []), i]);
    });
    const waves = [...columns.entries()].sort(([a], [b]) => a - b).map(([, members]) => members);

    const timeline = gsap.timeline();
    timeline.set(board, { autoAlpha: 1, y: 0, filter: "blur(0px)" });

    /* A montagem. */
    waves.forEach((wave, waveIndex) => {
      const incoming = wave.flatMap(into);
      if (waveIndex > 0 && incoming.length > 0) {
        timeline.to(incoming.map(link), { attr: { "stroke-dashoffset": 0 }, duration: 0.6, ease: "power2.inOut" });
        const tags = incoming.map(tag).filter(Boolean);
        if (tags.length > 0) timeline.to(tags, { opacity: 1, duration: 0.3, ease: "power1.out" }, "<0.35");
      }
      timeline
        .to(wave.map((i) => boxes[i]).filter(Boolean), { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "back.out(1.4)", stagger: 0.08 }, waveIndex > 0 ? "-=0.12" : ">")
        .to(wave.map((i) => labels[i]).filter(Boolean), { opacity: 1, y: 0, duration: 0.45, ease: "power3.out", stagger: 0.08 }, "<0.12")
        .call(follow(stepAt(wave[0] ?? 0)), [], "<");
    });
    timeline.to(link("end"), { attr: { "stroke-dashoffset": 0 }, duration: 0.5, ease: "power2.inOut" }, "-=0.2");
    if (index === 0 && plus) timeline.to(plus, { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.6)" }, "-=0.15");
    if (index === 0 && cta) timeline.to(cta, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out" }, "<0.15");

    /* A execução. */
    timeline.to({}, { duration: 0.45 }).call(follow(stepAt(0)));
    waves.forEach((wave, waveIndex) => {
      if (waveIndex > 0) {
        const incoming = wave.flatMap(into);
        if (incoming.length > 0) {
          timeline.set(incoming.map(run), { opacity: 1, attr: { "stroke-dashoffset": 0.2 } }).to(incoming.map(run), { attr: { "stroke-dashoffset": -1.1 }, duration: 0.7, ease: "sine.inOut" }).set(incoming.map(run), { opacity: 0 });
        }
      }
      wave.forEach((i) => timeline.call(set(i, "running"), [], waveIndex > 0 ? "-=0.12" : ">"));
      timeline.call(follow(stepAt(wave[0] ?? 0))).to({}, { duration: 0.5 });
      wave.forEach((i) => timeline.call(set(i, "done")));
    });
    if (plus) timeline.to(plus, { scale: 1.1, duration: 0.2, ease: "power2.out" }).to(plus, { scale: 1, duration: 0.45, ease: "back.out(2)" });
    if (cta) timeline.to(cta, { y: -4, duration: 0.4, ease: "sine.inOut", yoyo: true, repeat: 1 }, "<");

    /* O respiro e a saída num fundido, para o próximo fluxo se montar no lugar. */
    timeline.to({}, { duration: 1.2 }).to(board, { autoAlpha: 0, y: -8, filter: "blur(6px)", duration: 0.55, ease: "power2.in" });
    master.add(timeline);
  });

  playInView(box, master);
}

/* O menu do cabeçalho: a pílula que desliza atrás do link sob o ponteiro e a superfície única que abre embaixo e
   muda de tamanho de um painel para o outro. Aqui só se mede e se marca: as posições vão para variáveis no `nav`
   e os estados para atributos (`data-hover`, `data-open`, `data-current`), e o CSS anima. O painel abre com o
   ponteiro ou com o foco, fecha um instante depois de o ponteiro sair (para o caminho até ele não derrubar),
   com Esc, ao clicar num link dele e quando a janela muda de tamanho. No toque nada abre: o link só navega. */
function menus(nav: HTMLElement) {
  const items = Array.from(nav.querySelectorAll<HTMLElement>("[data-nav-item]"));
  const margin = 16;
  let timer = 0;

  const close = () => {
    window.clearTimeout(timer);
    nav.removeAttribute("data-hover");
    nav.removeAttribute("data-open");
    items.forEach((item) => {
      item.removeAttribute("data-open");
      item.removeAttribute("data-current");
    });
  };

  const open = (item: HTMLElement) => {
    window.clearTimeout(timer);
    const link = item.querySelector<HTMLElement>("a");
    if (!link) return;

    const panel = item.querySelector<HTMLElement>("[data-nav-panel]");
    const box = nav.getBoundingClientRect();
    const rect = link.getBoundingClientRect();
    const fresh = !nav.hasAttribute("data-hover") || (panel !== null && !nav.hasAttribute("data-open"));
    if (fresh) nav.setAttribute("data-instant", "");

    nav.style.setProperty("--pill-x", `${rect.left - box.left}px`);
    nav.style.setProperty("--pill-w", `${rect.width}px`);
    if (panel) {
      const width = panel.offsetWidth;
      const least = margin - box.left;
      const most = Math.max(least, document.documentElement.clientWidth - margin - width - box.left);
      nav.style.setProperty("--menu-x", `${Math.min(Math.max(rect.left - box.left - 40, least), most)}px`);
      nav.style.setProperty("--menu-w", `${width}px`);
      nav.style.setProperty("--menu-h", `${panel.offsetHeight}px`);
    }

    if (fresh) {
      void nav.offsetWidth;
      nav.removeAttribute("data-instant");
    }
    nav.setAttribute("data-hover", "");
    nav.toggleAttribute("data-open", panel !== null);
    items.forEach((other) => {
      other.toggleAttribute("data-current", other === item);
      other.toggleAttribute("data-open", other === item && panel !== null);
    });
  };

  const controller = new AbortController();
  const options = { signal: controller.signal };
  items.forEach((item) => {
    item.addEventListener("pointerenter", (event) => event.pointerType !== "touch" && open(item), options);
    item.addEventListener("focusin", () => open(item), options);
  });
  nav.addEventListener("pointerenter", () => window.clearTimeout(timer), options);
  nav.addEventListener("pointerleave", () => (timer = window.setTimeout(close, 160)), options);
  nav.addEventListener("focusout", (event) => !(event.relatedTarget instanceof Node && nav.contains(event.relatedTarget)) && close(), options);
  nav.addEventListener("click", (event) => event.target instanceof Element && event.target.closest("[data-nav-panel] a") && close(), options);
  document.addEventListener("keydown", (event) => event.key === "Escape" && close(), options);
  window.addEventListener("resize", close, options);

  return () => {
    controller.abort();
    close();
  };
}

/**
 * O movimento do site público, sobre o da OpenBot. A página é do servidor e já está legível sem isto; aqui o
 * movimento entra por cima, lendo os atributos `data-*` da marcação:
 *
 * - `data-hero`: a abertura, cada peça subindo um fio e saindo do desfoque, em cascata;
 * - `data-reveal`: o que entra ao cruzar a tela, do mesmo jeito, em lote;
 * - `data-words`: o título que acende palavra por palavra conforme a página rola;
 * - `data-sequence`: as telas vivas (a venda na janela e os fluxos que se montam na seção das áreas), que tocam em
 *   laço só enquanto estão à vista (as cenas do bento têm o movimento delas, no `BentoMotion`).
 *
 * As marquises, os pontos de quem digita, os fios do diagrama e o mosaico são CSS puro. Com
 * movimento reduzido nada disto roda, e o conteúdo fica como o servidor mandou.
 */
export function SiteMotion({ lead }: { lead: number }) {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-site]");
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    const header = root.querySelector<HTMLElement>("[data-header]");
    const headerTrigger = ScrollTrigger.create({
      start: 12,
      end: "max",
      onToggle: (self) => header?.toggleAttribute("data-scrolled", self.isActive),
    });

    media.add("(prefers-reduced-motion: no-preference)", () => {
      /* A entrada do herói, a mesma da referência: cada peça sobe um fio e sai de um desfoque leve, em cascata,
         na curva que assenta. Começa quando a abertura da casa termina, e o raio desce logo depois (`SiteBeam`). */
      gsap.fromTo(
        "[data-hero]",
        { opacity: 0, y: 12, filter: "blur(3px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.6, ease: SETTLE, stagger: 0.08, delay: lead, clearProps: "filter" },
      );

      gsap.set("[data-reveal]", { opacity: 0, y: 10, filter: "blur(6px)" });
      ScrollTrigger.batch("[data-reveal]", {
        start: "top 92%",
        once: true,
        onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.8, ease: SETTLE, stagger: 0.06, overwrite: true, clearProps: "filter" }),
      });

      gsap.utils.toArray<HTMLElement>("[data-words]").forEach((title) => {
        const words = gsap.utils.toArray<HTMLElement>("[data-word]", title);
        gsap.fromTo(
          words,
          { opacity: 0.22, filter: "blur(2px)" },
          { opacity: 1, filter: "blur(0px)", ease: "none", stagger: 0.4, scrollTrigger: { trigger: title, start: "top 86%", end: "top 42%", scrub: 0.4 } },
        );
      });

      gsap.utils.toArray<HTMLElement>("[data-sequence]").forEach((box) => {
        const kind = box.getAttribute("data-sequence");
        if (kind === "network") network(box);
        else if (kind === "preview") preview(box);
      });


    });

    const nav = root.querySelector<HTMLElement>("[data-nav]");
    const stopMenus = nav ? menus(nav) : undefined;

    /* O seletor de idioma é um `details`: fecha ao clicar fora dele e com Esc. */
    const language = root.querySelector<HTMLDetailsElement>("[data-language]");
    const closeOutside = (event: MouseEvent) => {
      if (language?.open && event.target instanceof Node && !language.contains(event.target)) language.open = false;
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && language?.open) language.open = false;
    };
    document.addEventListener("click", closeOutside);
    document.addEventListener("keydown", closeOnEscape);

    /* As fontes e as imagens mudam a altura da página depois de montada; os gatilhos são medidos de novo. */
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    document.fonts?.ready.then(refresh).catch(() => undefined);

    /* A página também muda de altura depois disso (uma seção liga o próprio movimento e ganha ou perde altura, uma
       peça do sistema termina de montar), e quem está abaixo ficava com o gatilho no lugar antigo: a cena presa de
       "No lugar de dez ferramentas" começava adiantada. A altura do corpo é vigiada e os gatilhos são medidos de
       novo um instante depois de ela assentar; o `scale` e o `translate` dos movimentos não mudam essa altura. */
    let height = document.body.offsetHeight;
    let settle = 0;
    const watch = new ResizeObserver(() => {
      if (document.body.offsetHeight === height) return;
      height = document.body.offsetHeight;
      window.clearTimeout(settle);
      settle = window.setTimeout(refresh, 200);
    });
    watch.observe(document.body);

    return () => {
      watch.disconnect();
      window.clearTimeout(settle);
      window.removeEventListener("load", refresh);
      document.removeEventListener("click", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
      stopMenus?.();
      headerTrigger.kill();
      media.revert();
    };
  }, [lead]);

  return null;
}
