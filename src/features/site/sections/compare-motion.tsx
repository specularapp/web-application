"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";

/* Quanto do voo de um logo passa antes de o seguinte sair. O voo dura 1, então eles saem em fila e dois voam juntos. */
const STEP = 0.5;
/* O instante do voo em que o logo chega à marca: é quando a contagem desce e a marca pulsa. */
const LANDING = 0.9;
/* O recorte do logotipo: fechado mostra só a marca; aberto, o nome também. A folga em cima e embaixo é do desfoque. */
const CLOSED = "inset(-20% 80% -20% -5%)";
const OPEN = "inset(-20% -5% -20% -5%)";
/* Onde o meio da marca fica dentro do logotipo, e quanto ele anda para o logotipo inteiro ficar no centro. */
const MARK_AT = 0.086;

/**
 * O movimento de "No lugar de dez ferramentas". A seção é do servidor e já está completa sem isto; aqui ela ganha
 * `data-live`, o trilho fica mais alto que a cena e a cena gruda no meio da tela (é `position: sticky`, do CSS).
 * Uma linha do tempo presa à rolagem conta a cena:
 *
 * - os anéis giram devagar o tempo todo, um para cada lado;
 * - cada logo (`data-compare-tool`) é puxado pelo fio dele (`data-compare-link`, que se recolhe na frente do logo)
 *   num arco até a marca, girando, encolhendo e borrando na chegada; a marca pulsa, o clarão de trás cresce um
 *   degrau e a contagem (`data-compare-count`) desce;
 * - os dois últimos entram juntos, a palavra troca de "ferramentas" para "sistema" (`data-done` na raiz) e uma
 *   onda sai da marca;
 * - no fim os anéis implodem, a grade, o clarão e a contagem apagam, o azulejo dá lugar à marca branca do
 *   logotipo (`data-compare-lockup`) e o recorte dele abre: o nome sai de trás da marca enquanto o conjunto vai
 *   para o centro. Fica só o logotipo.
 *
 * O lugar de cada logo é medido pelo layout (`offsetLeft`), que o movimento não muda, então a medida pode ser
 * refeita a qualquer hora. Fora da rolagem os logos flutuam de leve no azulejo de dentro (`data-compare-tile`),
 * que é outro elemento, para os dois movimentos não brigarem. Com movimento reduzido nada disto roda.
 */
export function CompareMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-compare]");
    const track = root?.querySelector<HTMLElement>("[data-compare-track]");
    const scene = root?.querySelector<HTMLElement>("[data-compare-scene]");
    if (!root || !track || !scene) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const pick = <Element extends HTMLElement | SVGElement>(name: string) => root.querySelector<Element>(`[data-compare-${name}]`);
      const tools = gsap.utils.toArray<HTMLElement>("[data-compare-tool]", root);
      const tiles = gsap.utils.toArray<HTMLElement>("[data-compare-tile]", root);
      const links = gsap.utils.toArray<SVGLineElement>("[data-compare-link]", root);
      const rings = gsap.utils.toArray<HTMLElement>("[data-compare-ring]", root);
      const core = pick<HTMLElement>("core");
      const mark = pick<HTMLElement>("mark");
      const pulse = pick<HTMLElement>("pulse");
      const shock = pick<HTMLElement>("shock");
      const glow = pick<HTMLElement>("glow");
      const grid = pick<HTMLElement>("grid");
      const tally = pick<HTMLElement>("tally");
      const count = pick<HTMLElement>("count");
      const lockup = pick<HTMLElement>("lockup");
      if (!core || !mark || !pulse || !shock || !glow || !grid || !tally || !count || !lockup) return;

      root.setAttribute("data-live", "");

      /* A distância do logo até o centro da cena, que é onde a marca está. */
      const toCenter = (tool: HTMLElement) => ({
        x: scene.clientWidth / 2 - (tool.offsetLeft + tool.offsetWidth / 2),
        y: scene.clientHeight / 2 - (tool.offsetTop + tool.offsetHeight / 2),
      });

      /* A fila: de cima para baixo, alternando os lados, e os dois últimos juntos. */
      const order = [0, 3, 1, 2, 4, 5, 6, 9, 7, 8];
      const starts = order.map((_, position) => 0.4 + Math.min(position, order.length - 2) * STEP);
      const landings = starts.map((start) => start + LANDING);
      const last = Math.max(...landings);

      /* A contagem lê o tempo da linha do tempo a cada quadro dela, e não a cada rolagem: a linha anda um pouco
         atrás da rolagem, e lendo na rolagem a contagem parava antes de os últimos logos chegarem. */
      const recount = () => {
        const time = timeline.time();
        const left = tools.length - landings.filter((landing) => time >= landing).length;
        count.textContent = String(left > 0 ? left : 1);
        root.toggleAttribute("data-done", left === 0);
      };

      /* Cada fio vira um traço só, do tamanho dele, para poder se recolher do logo até a marca. O que é posto aqui
         o `revert` do contexto desfaz sozinho; nada de `clearProps: "all"`, que apagaria as variáveis que o `Logo`
         guarda no `style` e o logotipo sumiria. */
      gsap.set(links, { strokeDasharray: (_index: number, link: SVGGeometryElement) => link.getTotalLength() + 1 });
      gsap.set(tools, { filter: "blur(0px)" });
      gsap.set(lockup, { clipPath: CLOSED, scale: 0.6, filter: "blur(12px)" });

      const stuck = () => (window.innerHeight - scene.offsetHeight) / 2;
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        onUpdate: recount,
        scrollTrigger: {
          trigger: track,
          start: () => `top ${stuck()}px`,
          end: () => `bottom ${stuck() + scene.offsetHeight}px`,
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      });

      timeline.to(rings[0], { rotation: 120, duration: last + 0.4 }, 0).to(rings[1], { rotation: -80, duration: last + 0.4 }, 0);

      order.forEach((index, position) => {
        const tool = tools[index];
        const link = links[index];
        if (!tool || !link) return;
        const start = starts[position];
        const spin = index % 2 === 0 ? -70 : 70;
        /* O `x` e o `y` com curvas diferentes fazem o caminho em arco, e não em linha reta. */
        timeline
          .to(link, { strokeDashoffset: () => -link.getTotalLength(), duration: 0.9, ease: "power2.in" }, start)
          .to(tool, { x: () => toCenter(tool).x, duration: 1, ease: "power2.in" }, start)
          .to(tool, { y: () => toCenter(tool).y, duration: 1, ease: "power1.inOut" }, start)
          .to(tool, { rotation: spin, duration: 1, ease: "power1.in" }, start)
          .to(tool, { scale: 0.28, filter: "blur(3px)", duration: 0.55, ease: "power2.in" }, start + 0.42)
          .to(tool, { opacity: 0, duration: 0.16 }, start + 0.84)
          .fromTo(pulse, { scale: 1, opacity: 0.55 }, { scale: 2, opacity: 0, duration: 0.45, ease: "power1.out", immediateRender: false }, start + LANDING)
          .to(mark, { scale: 1.1, duration: 0.12, ease: "power1.out", yoyo: true, repeat: 1 }, start + LANDING)
          .to(glow, { opacity: 0.2 + position * 0.08, scale: 0.8 + position * 0.05, duration: 0.3, ease: "power1.out" }, start + LANDING);
      });

      /* O fim: a onda, a implosão dos anéis, e o logotipo no lugar do resto. */
      const end = last + 0.55;
      timeline
        .fromTo(shock, { scale: 1, opacity: 0.7 }, { scale: 7, opacity: 0, duration: 1, ease: "power2.out", immediateRender: false }, last)
        .to(rings, { scale: 0.05, opacity: 0, duration: 0.7, ease: "power3.in" }, end)
        .to(grid, { opacity: 0, duration: 0.7 }, end)
        .to(tally, { opacity: 0, y: 14, duration: 0.4, ease: "power1.in" }, end)
        .to(glow, { opacity: 1, scale: 1.5, duration: 0.5, ease: "power2.out" }, end + 0.2)
        .to(core, { scale: 0.5, opacity: 0, duration: 0.45, ease: "power2.in" }, end + 0.3)
        .to(lockup, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.55, ease: "power3.out" }, end + 0.55)
        .to(glow, { opacity: 0, scale: 2.2, duration: 0.9, ease: "power1.out" }, end + 0.75)
        .to(lockup, { clipPath: OPEN, x: () => -lockup.offsetWidth * (0.5 - MARK_AT), duration: 1.1, ease: "power3.inOut" }, end + 1.1)
        .to({}, { duration: 0.7 });

      /* A entrada, uma vez, e a flutuação de sempre: as duas no azulejo de dentro. */
      gsap.from(tiles, { scale: 0.4, opacity: 0, duration: 0.9, ease: "back.out(1.7)", stagger: { each: 0.05, from: "random" }, scrollTrigger: { trigger: scene, start: "top 82%", once: true } });
      const floats = tiles.map((tile, index) =>
        gsap.to(tile, { x: gsap.utils.random(-6, 6), y: gsap.utils.random(-8, 8), duration: gsap.utils.random(2.6, 3.8), ease: "sine.inOut", yoyo: true, repeat: -1, delay: index * 0.12, paused: true }),
      );
      ScrollTrigger.create({ trigger: track, start: "top bottom", end: "bottom top", onToggle: (self) => floats.forEach((float) => (self.isActive ? float.play() : float.pause())) });

      ScrollTrigger.sort();
      ScrollTrigger.refresh();

      return () => {
        root.removeAttribute("data-live");
        root.removeAttribute("data-done");
        count.textContent = "10";
      };
    });

    return () => media.revert();
  }, []);

  return null;
}
