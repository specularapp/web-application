"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";

type Timeline = gsap.core.Timeline;

const SETTLE = "power3.out";
const GLIDE = "power3.inOut";

const one = (root: Element, selector: string) => root.querySelector<HTMLElement>(selector);
const all = (root: Element, selector: string) => gsap.utils.toArray<HTMLElement>(selector, root);

/* Onde uma peça mora dentro da cena, pela posição de layout: não muda com o que o movimento desloca. */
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

/* O ponto de uma peça (de 0 a 1 na largura e na altura), lido de novo a cada volta (`repeatRefresh`). */
const at = (root: HTMLElement, target: HTMLElement | null, across = 0.5, down = 0.5) => ({
  x: () => (target ? placeOf(target, root).x + target.offsetWidth * across : 0),
  y: () => (target ? placeOf(target, root).y + target.offsetHeight * down : 0),
});

/* O clique de um cursor: afunda e volta. */
const press = (timeline: Timeline, cursor: HTMLElement, onPress: () => void, position?: string) => {
  timeline.to(cursor, { scale: 0.86, duration: 0.14, ease: "power2.out" }, position).call(onPress).to(cursor, { scale: 1, duration: 0.4, ease: "back.out(2.6)" });
};

/* Um laço que só toca enquanto a cena está à vista. */
function loop(scene: HTMLElement, build: (timeline: Timeline) => void, refresh = false) {
  const timeline = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 0.4, repeatRefresh: refresh });
  build(timeline);
  ScrollTrigger.create({ trigger: scene, start: "top 88%", end: "bottom 8%", onToggle: ({ isActive }) => (isActive ? timeline.play() : timeline.pause()) });
  return timeline;
}

type Story = (scene: HTMLElement) => (() => void) | void;

const stories: Record<string, Story> = {
  /* As mensagens chegam uma a uma: o logo do canal pulsa e abre uma onda, o traço de luz corre pelo feixe dele até
     a marca, que pulsa e conta mais uma, e a conversa cai na frente da pilha enquanto as anteriores recuam um
     degrau cada (a quarta some). No fim a da frente é passada para a Camila. Tudo é deslocamento e escala, sem
     mexer em altura, para não travar. */
  inbox(scene) {
    const notes = all(scene, "[data-note]");
    const count = one(scene, "[data-count]");
    const passed = one(scene, "[data-passed]");
    const hub = one(scene, "[data-hub]");
    const runs = gsap.utils.toArray<SVGPathElement>("[data-beam]", scene);
    if (!passed || !hub || notes.length === 0) return;
    const total = count?.textContent ?? "";
    const write = (value: number) => () => {
      if (count) count.textContent = String(value);
    };
    /* As posições da pilha, da frente para o fundo; a última é a de quem sai. */
    const slots = [
      { y: 0, scale: 1, opacity: 1 },
      { y: 14, scale: 0.95, opacity: 0.7 },
      { y: 28, scale: 0.9, opacity: 0.4 },
      { y: 40, scale: 0.86, opacity: 0 },
    ];

    loop(scene, (timeline) => {
      timeline
        .call(write(0))
        .set(notes, { opacity: 0, y: -64, scale: 0.6 })
        .set(passed, { opacity: 0, scale: 0.8, y: -4 })
        .set(runs, { opacity: 0, attr: { "stroke-dasharray": "0.28 1.4", "stroke-dashoffset": 0.28 } });
      notes.forEach((note, arrival) => {
        const channel = note.getAttribute("data-channel") ?? "whatsapp";
        const source = one(scene, `[data-source="${channel}"]`);
        const ripple = source ? one(source, "[data-ripple]") : null;
        const run = scene.querySelector<SVGPathElement>(`[data-beam="${channel}"]`);
        timeline
          .to(source, { scale: 1.12, duration: 0.2, ease: "power2.out" }, arrival === 0 ? "+=0.3" : "+=0.5")
          .to(source, { scale: 1, duration: 0.55, ease: "back.out(3)" })
          .set(ripple, { scale: 1, opacity: 0.7 }, "<")
          .to(ripple, { scale: 1.9, opacity: 0, duration: 0.8, ease: "power2.out" }, "<")
          .set(run, { opacity: 1, attr: { "stroke-dashoffset": 0.28 } }, "<0.05")
          .to(run, { attr: { "stroke-dashoffset": -1 }, duration: 0.8, ease: "power1.inOut" }, "<")
          .set(run, { opacity: 0 })
          .to(hub, { scale: 1.14, duration: 0.18, ease: "power2.out" }, "-=0.12")
          .to(hub, { scale: 1, duration: 0.55, ease: "back.out(3)" })
          .call(write(arrival + 1), [], "<")
          .to(note, { ...slots[0], duration: 0.7, ease: "back.out(1.5)" }, "<");
        [1, 2, 3].forEach((depth) => {
          const earlier = notes[arrival - depth];
          if (earlier) timeline.to(earlier, { ...slots[depth], duration: 0.6, ease: SETTLE }, "<");
        });
      });
      timeline
        .to(passed, { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "back.out(2.2)" }, "+=0.5")
        .to({}, { duration: 2.8 })
        .to(notes.slice(-3), { opacity: 0, y: "+=12", duration: 0.45, ease: "power2.in", stagger: 0.05 });
    });

    return () => {
      if (count) count.textContent = total;
    };
  },

  /* Os dez módulos giram devagar em volta da marca e, de tempo em tempo, são puxados para dentro dela: a marca
     pulsa, e eles voltam para a órbita, um atrás do outro. */
  modules(scene) {
    const planets = all(scene, "[data-planet]");
    const core = one(scene, "[data-core]");
    const state = { angle: -Math.PI / 2, radius: 1 };
    scene.setAttribute("data-live", "");
    const place = () => {
      const rx = scene.offsetWidth * 0.38;
      const ry = Math.min(scene.offsetHeight * 0.36, 60);
      planets.forEach((planet, index) => {
        const angle = state.angle + (index * Math.PI * 2) / planets.length;
        gsap.set(planet, { x: Math.cos(angle) * rx * state.radius, y: Math.sin(angle) * ry * state.radius });
      });
    };
    place();

    const spin = gsap.to(state, { angle: `+=${Math.PI * 2}`, duration: 48, ease: "none", repeat: -1, paused: true, onUpdate: place });
    loop(scene, (timeline) => {
      timeline
        .to({}, { duration: 3.2 })
        .to(state, { radius: 0, duration: 1.1, ease: "power3.in", onUpdate: place })
        .to(planets, { scale: 0.35, opacity: 0, duration: 1.1, ease: "power3.in" }, "<")
        .to(core, { scale: 1.16, duration: 0.25, ease: "power2.out" }, "-=0.12")
        .to(core, { scale: 1, duration: 0.7, ease: "back.out(3)" })
        .to(state, { radius: 1, duration: 1.4, ease: "back.out(1.3)", onUpdate: place }, "-=0.45")
        .to(planets, { scale: 1, opacity: 1, duration: 1, ease: SETTLE, stagger: 0.05 }, "<");
    });
    ScrollTrigger.create({ trigger: scene, start: "top 88%", end: "bottom 8%", onToggle: ({ isActive }) => (isActive ? spin.play() : spin.pause()) });

    return () => scene.removeAttribute("data-live");
  },

  /* A chave do endereço embaralha e assenta, letra por letra, numa nova, e o cadeado fecha. */
  vault(scene) {
    const token = one(scene, "[data-token]");
    const lock = one(scene, "[data-lock]");
    if (!token) return;
    const original = token.textContent ?? "";
    const size = original.length;
    const letters = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const random = (length: number) => Array.from({ length }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
    const progress = { value: 0 };
    let target = original;

    loop(scene, (timeline) => {
      timeline
        .call(() => {
          target = random(size);
          lock?.removeAttribute("data-locked");
        })
        .set(progress, { value: 0 })
        .to(progress, {
          value: 1,
          duration: 1.6,
          ease: "power1.inOut",
          onUpdate: () => {
            const settled = Math.floor(progress.value * size);
            token.textContent = target.slice(0, settled) + random(size - settled);
          },
        })
        .call(() => {
          token.textContent = target;
          lock?.setAttribute("data-locked", "");
        })
        .to({}, { duration: 3.2 });
    });

    return () => {
      token.textContent = original;
      lock?.removeAttribute("data-locked");
    };
  },

  /* Três pessoas no mesmo projeto: a Maya conclui a primeira tarefa, a Camila pega a segunda para si e o Sam
     convida mais alguém, que entra no grupo do alto. Os três se movem ao mesmo tempo, cada um no seu ritmo. */
  team(scene) {
    const maya = one(scene, "[data-cursor='maya']");
    const camila = one(scene, "[data-cursor='camila']");
    const sam = one(scene, "[data-cursor='sam']");
    const first = one(scene, "[data-task='0']");
    const second = one(scene, "[data-task='1']");
    const check = first ? one(first, "[data-check]") : null;
    const slot = second ? one(second, "[data-assignee]") : null;
    const assigned = second ? one(second, "[data-assigned]") : null;
    const invite = one(scene, "[data-invite]");
    const joiner = one(scene, "[data-joiner]");
    if (!maya || !camila || !sam || !first || !assigned || !joiner) return;
    scene.setAttribute("data-live", "");
    const rest = (across: number, down: number) => ({ x: () => scene.offsetWidth * across, y: () => scene.offsetHeight * down });

    loop(
      scene,
      (timeline) => {
        timeline
          .call(() => first.removeAttribute("data-done"))
          .set(maya, rest(0.08, 0.86))
          .set(camila, rest(0.84, 0.9))
          .set(sam, rest(0.62, 0.62))
          .set(assigned, { scale: 0, opacity: 0 })
          .set(joiner, { width: 0, scale: 0, opacity: 0 })
          .addLabel("go", "+=0.4")
          .to(maya, { ...at(scene, check, 0.5, 0.55), duration: 1.1, ease: GLIDE }, "go")
          .to(sam, { ...at(scene, invite, 0.5, 0.6), duration: 1.5, ease: GLIDE }, "go+=0.3")
          .to(camila, { ...at(scene, slot, 0.5, 0.55), duration: 1.3, ease: GLIDE }, "go+=0.6");
        press(timeline, maya, () => first.setAttribute("data-done", ""), "go+=1.15");
        press(timeline, sam, () => undefined, "go+=1.85");
        timeline.to(joiner, { width: "auto", scale: 1, opacity: 1, duration: 0.55, ease: "back.out(2.2)" }, "go+=2");
        press(timeline, camila, () => undefined, "go+=1.95");
        timeline
          .to(assigned, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2.6)" }, "go+=2.05")
          .to(maya, { ...rest(0.3, 0.9), duration: 1.4, ease: GLIDE }, "go+=2.4")
          .to(sam, { ...rest(0.5, 0.2), duration: 1.6, ease: GLIDE }, "go+=2.7")
          .to(camila, { ...rest(0.8, 0.92), duration: 1.4, ease: GLIDE }, "go+=2.9")
          .to({}, { duration: 1.6 })
          .to([assigned, joiner], { opacity: 0, scale: 0.6, duration: 0.35, ease: "power2.in" })
          .to(joiner, { width: 0, duration: 0.3 }, "<0.1");
      },
      true,
    );

    return () => {
      scene.removeAttribute("data-live");
      first.setAttribute("data-done", "");
    };
  },

  /* O orçamento se monta, item por item, fecha no total e recebe o selo de aprovado; o elo aparece e o contrato
     nasce ao lado, com a origem e o mesmo valor, que acende um instante; cada parte entra e assina, uma depois da
     outra, e o selo de assinado fecha. */
  handoff(scene) {
    const items = all(scene, "[data-item]");
    const sum = one(scene, "[data-sum]");
    const approved = one(scene, "[data-approved]");
    const joint = one(scene, "[data-joint]");
    const contract = one(scene, "[data-paper='contract']");
    const facts = all(scene, "[data-fact]");
    const amount = one(scene, "[data-amount]");
    const parties = all(scene, "[data-party]");
    const signed = all(scene, "[data-signed]");
    const seal = one(scene, "[data-seal]");
    if (!sum || !approved || !joint || !contract || !amount || !seal) return;
    const light = (on: boolean) => () => (on ? amount.setAttribute("data-lit", "") : amount.removeAttribute("data-lit"));

    loop(scene, (timeline) => {
      timeline
        .call(light(false))
        .set(items, { opacity: 0, x: -10 })
        .set(sum, { opacity: 0, y: 6 })
        .set(approved, { opacity: 0, scale: 0.7 })
        .set(joint, { opacity: 0, scale: 0.4, rotation: -45 })
        .set(contract, { opacity: 0, x: 28 })
        .set(facts, { opacity: 0, y: 6 })
        .set(parties, { opacity: 0, y: 6 })
        .set(signed, { scale: 0 })
        .set(seal, { opacity: 0, scale: 0.85, y: 4 })
        .to(items, { opacity: 1, x: 0, duration: 0.5, ease: SETTLE, stagger: 0.14 }, "+=0.3")
        .to(sum, { opacity: 1, y: 0, duration: 0.5, ease: SETTLE }, "-=0.15")
        .to(approved, { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(2.4)" }, "+=0.35")
        .to(joint, { opacity: 1, scale: 1, rotation: 0, duration: 0.55, ease: "back.out(2)" }, "+=0.25")
        .to(contract, { opacity: 1, x: 0, duration: 0.8, ease: SETTLE }, "-=0.25")
        .to(facts, { opacity: 1, y: 0, duration: 0.45, ease: SETTLE, stagger: 0.14 }, "-=0.35")
        .call(light(true))
        .to(parties, { opacity: 1, y: 0, duration: 0.45, ease: SETTLE, stagger: 0.14 }, "+=0.35")
        .call(light(false))
        .to(signed, { scale: 1, duration: 0.5, ease: "back.out(2.8)", stagger: 0.55 }, "+=0.3")
        .to(seal, { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "back.out(2.2)" }, "+=0.1")
        .to({}, { duration: 2.8 })
        .to([...items, sum, approved, joint, contract], { opacity: 0, duration: 0.45, ease: "power2.in", stagger: 0.03 });
    });

    return () => amount.removeAttribute("data-lit");
  },

  /* A forma de pagar é escolhida (cartão, boleto, Pix), o QR aparece e é lido pela linha que desce, o visto verde
     entra por cima dele, a parcela acende, o pagamento aparece recebido e a entrada desce para o financeiro. */
  billing(scene) {
    const methods = all(scene, "[data-method]");
    const method = (name: string) => one(scene, `[data-method='${name}']`);
    const qr = one(scene, "[data-qr]");
    const scan = one(scene, "[data-scan]");
    const mark = one(scene, "[data-paid-mark]");
    const paid = one(scene, "[data-paid]");
    const link = one(scene, "[data-pay-link]");
    const entry = one(scene, "[data-entry]");
    const value = one(scene, "[data-entry-value]");
    const parcel = one(scene, "[data-parcel]");
    if (!qr || !scan || !mark || !paid || !link || !entry || !value || !parcel) return;
    const choose = (name: string | null) => () => methods.forEach((item) => (item === (name ? method(name) : null) ? item.setAttribute("data-current", "") : item.removeAttribute("data-current")));

    loop(
      scene,
      (timeline) => {
        timeline
          .call(choose(null))
          .call(() => parcel.removeAttribute("data-on"))
          .set(qr, { opacity: 0, scale: 0.9 })
          .set(scan, { opacity: 0, y: 0 })
          .set(mark, { scale: 0, opacity: 1 })
          .set(paid, { opacity: 0, y: 10 })
          .set(link, { scaleY: 0, opacity: 1 })
          .set(entry, { opacity: 0, y: -10, scale: 0.96 })
          .call(choose("card"), [], "+=0.45")
          .call(choose("boleto"), [], "+=0.55")
          .call(choose("pix"), [], "+=0.55")
          .to(qr, { opacity: 1, scale: 1, duration: 0.55, ease: SETTLE }, "+=0.15")
          .set(scan, { opacity: 1 })
          .to(scan, { y: () => (scan.parentElement?.offsetHeight ?? 0) - 2, duration: 0.9, ease: "power1.inOut", yoyo: true, repeat: 1 })
          .set(scan, { opacity: 0 })
          .to(qr, { opacity: 0.22, duration: 0.3 })
          .to(mark, { scale: 1, duration: 0.6, ease: "back.out(2.4)" }, "<")
          .call(() => parcel.setAttribute("data-on", ""))
          .to(paid, { opacity: 1, y: 0, duration: 0.55, ease: SETTLE }, "-=0.25")
          .to(link, { scaleY: 1, duration: 0.4, ease: GLIDE }, "+=0.2")
          .to(entry, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: "back.out(1.8)" })
          .to(value, { scale: 1.12, duration: 0.2, ease: "power2.out" })
          .to(value, { scale: 1, duration: 0.5, ease: "back.out(3)" })
          .to({}, { duration: 2.8 })
          .to([mark, paid, link, entry], { opacity: 0, duration: 0.4, ease: "power2.in" });
      },
      true,
    );

    return () => {
      choose("pix")();
      parcel.setAttribute("data-on", "");
    };
  },
};

/**
 * O movimento das cenas do bento, só para quem aceita movimento. Cada cena (`data-bento`, com o nome da história)
 * ganha o seu laço, que só toca enquanto ela está à vista e recomeça igual a cada volta. Sem movimento, cada cena
 * fica no estado final, que é como o servidor manda.
 */
export function BentoMotion() {
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = anchor.current?.closest<HTMLElement>("section");
    if (!root) return;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const undo: (() => void)[] = [];
      gsap.utils.toArray<HTMLElement>("[data-bento]", root).forEach((scene) => {
        const story = stories[scene.getAttribute("data-bento") ?? ""];
        const restore = story?.(scene);
        if (restore) undo.push(restore);
      });
      return () => undo.forEach((fn) => fn());
    });

    return () => media.revert();
  }, []);

  /* A âncora só existe para o efeito achar a seção em que foi posto, sem procurar no documento inteiro. */
  return <span ref={anchor} hidden />;
}
