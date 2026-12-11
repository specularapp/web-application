"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";

/* As duas curvas do site: a que assenta e o estalo curto de uma peça que chega (as mesmas de `SiteMotion`). */
const SETTLE = "power4.out";
const POP = "back.out(1.5)";

/* O gráfico termina em hoje, a 460 de 644 do quadro: a máscara das curvas para um fio depois desse ponto, e a da
   projeção começa um fio antes dele, para a ponta arredondada do traço não aparecer antes da hora. */
const HIDDEN = "inset(0% 100% 0% 0%)";
const UNTIL_TODAY = "inset(0% 28% 0% 0%)";
const BEFORE_FORECAST = "inset(0% 29.5% 0% 0%)";
const OPEN = "inset(0% 0% 0% 0%)";

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Uma sequência só toca enquanto a tela dela está à vista; `onToggle` avisa quem mais precisa saber disso. */
function playInView(trigger: Element, timeline: gsap.core.Timeline, onToggle?: (active: boolean) => void) {
  const enter = () => {
    onToggle?.(true);
    timeline.play();
  };
  const leave = () => {
    onToggle?.(false);
    timeline.pause();
  };
  ScrollTrigger.create({ trigger, start: "top 84%", end: "bottom 10%", onEnter: enter, onEnterBack: enter, onLeave: leave, onLeaveBack: leave });
}

/**
 * O movimento da seção de cobrança e financeiro, restrito à raiz dela (`data-finance`). A marcação do servidor já
 * está na cena final; aqui ela volta ao começo e a história toca em laço enquanto a composição está à vista:
 *
 * - `data-finance-trace`, `data-finance-forecast` e `data-finance-today`: o gráfico que se desenha uma vez ao
 *   entrar na tela, primeiro as curvas até hoje, depois o marcador e por fim a projeção;
 * - `data-finance-charge` e `data-finance-plan`: o cliente toca em "Já paguei" (`data-finance-press`), o aviso
 *   chega, a equipe confirma, e a parcela vira paga no link e na lista. Os estados são atributos `data-state`, e
 *   quem desenha cada um é o CSS;
 * - `data-finance-entry` e `data-finance-count`: a entrada que aparece no gráfico e os valores que andam o valor
 *   da parcela (o saldo, as entradas, o que falta receber);
 * - `data-finance-invoice`: a nota que passa de aguardando a autorizada, no ritmo dela;
 * - `data-finance-split`: a régua do que vence a receber e a pagar, que abre uma vez.
 *
 * Com movimento reduzido nada disto roda. Ao desmontar, o `matchMedia` desfaz as animações e os gatilhos, e a
 * limpeza devolve os atributos e os textos à cena final.
 */
export function FinanceMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-finance]");
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(root);

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const find = (name: string) => root.querySelector<HTMLElement>(`[data-finance-${name}]`);
      const stage = find("stage");
      const cash = find("cash");
      const trace = find("trace");
      const forecast = find("forecast");
      const today = find("today");
      const entry = find("entry");
      const charge = find("charge");
      const press = find("press");
      const plan = find("plan");
      const invoice = find("invoice");
      const split = find("split");

      const counters = gsap.utils.toArray<HTMLElement>("[data-finance-count]", root).map((element) => ({
        element,
        from: Number(element.dataset.from),
        to: Number(element.dataset.to),
        text: element.textContent ?? "",
      }));
      const paid = { progress: 0 };
      const count = () => counters.forEach(({ element, from, to }) => (element.textContent = money.format(Math.round((from + (to - from) * paid.progress) / 100))));
      const mark = (element: HTMLElement | null, state: string) => element?.setAttribute("data-state", state);

      if (cash && trace && forecast && today) {
        gsap.set(trace, { clipPath: HIDDEN });
        gsap.set(forecast, { clipPath: BEFORE_FORECAST });
        gsap.set(today, { opacity: 0 });
        gsap
          .timeline({ scrollTrigger: { trigger: cash, start: "top 72%", once: true } })
          .to(trace, { clipPath: UNTIL_TODAY, duration: 1.6, ease: "power2.inOut", clearProps: "clipPath" })
          .to(today, { opacity: 1, duration: 0.4, ease: "power1.out" }, "-=0.2")
          .to(forecast, { clipPath: OPEN, duration: 0.9, ease: "power2.out", clearProps: "clipPath" }, "-=0.1");
      }

      if (stage && charge && plan && press && entry) {
        const away = { opacity: 0, y: 8, scale: 0.96 };
        const reset = () => {
          mark(charge, "open");
          mark(plan, "open");
        };
        reset();
        count();
        gsap.set(entry, away);

        const story = gsap.timeline({ paused: true, repeat: -1 });
        story
          .call(reset)
          .to(press, { scale: 0.94, duration: 0.12, ease: "power1.in" }, "+=2")
          .to(press, { scale: 1, duration: 0.24, ease: POP })
          .call(() => mark(charge, "reported"))
          .call(
            () => {
              mark(charge, "paid");
              mark(plan, "paid");
            },
            [],
            "+=1.6",
          )
          .to(entry, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: POP }, "+=0.15")
          .to(paid, { progress: 1, duration: 0.9, ease: "power2.out", onUpdate: count }, "<")
          .to(entry, { opacity: 0, duration: 0.3, ease: "power1.in" }, "+=4")
          .to(paid, { progress: 0, duration: 0.5, ease: "power2.inOut", onUpdate: count }, "<")
          .set(entry, away);
        playInView(stage, story, (active) => stage.toggleAttribute("data-live", active));
      }

      if (invoice) {
        mark(invoice, "pending");
        const reconcile = gsap.timeline({ paused: true, repeat: -1 });
        reconcile
          .call(() => mark(invoice, "pending"))
          .call(() => mark(invoice, "authorized"), [], "+=1.8")
          .to({}, { duration: 5 });
        playInView(invoice, reconcile);
      }

      if (split) gsap.from(gsap.utils.toArray<HTMLElement>(split.children), { scaleX: 0, transformOrigin: "0% 50%", duration: 0.9, ease: SETTLE, stagger: 0.12, scrollTrigger: { trigger: split, start: "top 90%", once: true } });

      return () => {
        mark(charge, "paid");
        mark(plan, "paid");
        mark(invoice, "authorized");
        stage?.removeAttribute("data-live");
        counters.forEach(({ element, text }) => (element.textContent = text));
      };
    });

    return () => media.revert();
  }, []);

  return null;
}
