"use client";

import { CopySimpleIcon, type Icon } from "@/components/ui/icon";
import { useEffect, type RefObject } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Tooltip } from "@/components/ui/tooltip";
import styles from "./account-settings.module.css";

/**
 * As peças do cabeçalho de perfil das configurações, divididas entre a conta e a equipe (2026-12-07, a pedido:
 * "coloque nas configurações uma edição da equipe, igual tem em conta"): o cabeçalho que encolhe com o scroll e os
 * dados só como ícone, com o copiar.
 */

export function useCollapsingProfile(frameRef: RefObject<HTMLDivElement | null>) {
  /* O cabeçalho que encolhe com o scroll (a pedido, 2026-12-06: "ao rolar, o topo fica fixo com a foto na esquerda,
     só o nome na frente e um pedaço do bg, tudo fluido de acordo com o scroll"). A moldura gruda no alto da área que
     rola com topo negativo, a altura dela menos os 56px recolhidos, e sobe junto com a página até sobrar só a faixa. O avanço
     dessa subida vai para `--p` (0 no topo, 1 recolhido), e as medidas de onde a capa, a foto e o nome precisam
     terminar vão para variáveis que o `Profile` lê: a capa sobe com a página e some aos poucos, a foto encolhe para
     36px e para no centro da faixa com o selo, levando o recorte junto até a capa sumir, o nome encolhe e para ao
     lado dela, e o resto some.
     Tudo é linear no scroll, então o desenho segue o dedo e volta junto, sem estado do React a cada quadro. */
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let scroller: HTMLElement | null = frame.parentElement;
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    const target: HTMLElement | Window = scroller ?? window;
    /* Recolhido: só a foto de 36px com o selo e o nome, numa faixa de 56px na cor da página, sem a capa (a pedido:
       "apenas a foto, selo e nome, sem o banner, mais fluido e elegante"). */
    const BAR = 56;
    const FACE = 36;
    let travel = 1;
    let frameId = 0;

    /* A posição de um elemento dentro da moldura, pela cadeia de `offsetParent`, que ignora as transformações. */
    const offsetIn = (node: HTMLElement) => {
      let x = 0;
      let y = 0;
      let current: HTMLElement | null = node;
      while (current && current !== frame) {
        x += current.offsetLeft;
        y += current.offsetTop;
        current = current.offsetParent as HTMLElement | null;
      }
      return { x, y };
    };

    const measure = () => {
      const photo = frame.querySelector<HTMLElement>("[data-collapse='photo']");
      const title = frame.querySelector<HTMLElement>("[data-collapse='title']");
      const cover = frame.querySelector<HTMLElement>("[data-collapse='cover']");
      if (!photo || !title || !cover) return;
      const height = frame.offsetHeight;
      travel = Math.max(1, height - BAR);
      const face = offsetIn(photo);
      const name = offsetIn(title);
      const faceScale = FACE / photo.offsetWidth;
      const nameScale = 0.66;
      /* Recolhido, a foto e o nome formam um grupo centrado na largura do topo (a pedido, 2026-12-06). */
      const group = FACE + 12 + title.scrollWidth * nameScale;
      const groupX = Math.max(face.x, (frame.clientWidth - group) / 2);
      const faceY = travel + (BAR - FACE) / 2;
      const nameX = groupX + FACE + 12;
      const nameY = travel + (BAR - title.offsetHeight * nameScale) / 2;
      const set = (key: string, value: number) => frame.style.setProperty(key, `${value.toFixed(2)}px`);
      set("--collapse-top", -travel);
      set("--photo-y0", face.y);
      set("--photo-tx", groupX - face.x);
      set("--photo-x0", face.x);
      set("--photo-ty", faceY - face.y);
      frame.style.setProperty("--photo-shrink", (1 - faceScale).toFixed(4));
      set("--title-tx", nameX - name.x);
      set("--title-ty", nameY - name.y);
      frame.style.setProperty("--title-shrink", (1 - nameScale).toFixed(4));
    };

    const update = () => {
      frameId = 0;
      const top = scroller ? scroller.getBoundingClientRect().top : 0;
      const passed = top - frame.getBoundingClientRect().top;
      frame.style.setProperty("--p", Math.min(1, Math.max(0, passed / travel)).toFixed(4));
    };
    const schedule = () => {
      if (!frameId) frameId = requestAnimationFrame(update);
    };

    measure();
    update();
    const observer = new ResizeObserver(() => {
      measure();
      schedule();
    });
    observer.observe(frame);
    target.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      target.removeEventListener("scroll", schedule);
    };
  }, [frameRef]);
}

/**
 * Um dado do cabeçalho só como ícone (2026-12-06, a pedido: "deixe e-mail, cidade e nome apenas com ícone; ao passar
 * o mouse aparece o tooltip com o dado e o ícone vira o de copiar"): o balão mostra o valor, o glifo troca pelo de
 * copiar no hover e no foco do teclado, e o clique copia e avisa. Sem valor, não aparece.
 */
export function CopyFact({ icon: Glyph, label, value }: { icon: Icon; label: string; value: string }) {
  const { toast } = useToast();
  if (!value) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: `${label} copiado`, description: value, tone: "success" });
    } catch {
      toast({ title: "Não deu para copiar", description: value, tone: "warning" });
    }
  };

  return (
    <Tooltip content={value}>
      <button type="button" aria-label={`Copiar ${label.toLowerCase()}: ${value}`} className={styles.copyFact} onClick={() => void copy()}>
        <Glyph data-role="idle" aria-hidden="true" />
        <CopySimpleIcon data-role="copy" aria-hidden="true" />
      </button>
    </Tooltip>
  );
}

