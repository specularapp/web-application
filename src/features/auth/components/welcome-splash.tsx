"use client";

import { useEffect, useState, type AnimationEvent, type CSSProperties } from "react";
import { LOGO_BOX, LOGO_VIEWBOX, MARK_PATH, MARK_TO_CENTER, MARK_TRANSFORM, WORDMARK_PATHS, WORDMARK_START_X } from "@/components/layout/logo/paths";
import { clearWelcome } from "../welcome";
import styles from "./welcome-splash.module.css";

/** Teto para a abertura sair mesmo que o fim da animação nunca chegue ao React, como numa hidratação lenta. */
const FALLBACK_MS = 3600;

const percent = (value: number) => `${Math.round(value * 10000) / 100}%`;

/* As medidas do desenho em porcentagem da caixa da logo, que a animação lê em variáveis: quanto o S anda até o
   centro, e onde o nome começa, para ele nascer e se recolher rente ao S. */
const motion = {
  "--mark-x": percent(MARK_TO_CENTER.x / LOGO_BOX.width),
  "--mark-y": percent(MARK_TO_CENTER.y / LOGO_BOX.height),
  "--word-hidden": percent(1 - (WORDMARK_START_X - LOGO_BOX.x) / LOGO_BOX.width),
} as CSSProperties;

// A abertura depois do login (2026-12-10, a pedido, refeita ao longo do dia até ficar "bonita, fluida e
// profissional"): a tela inteira em preto, como as telas de entrada, em qualquer tema da página (a ilha de tema
// escuro dos tokens). O S surge e o nome sai de trás dele; depois o nome se recolhe de volta para dentro do S, o S
// desliza sozinho até o meio sem mudar de tamanho, e o preto fecha num círculo até o centro, recortando tudo até o S
// sumir no último ponto, com o painel, que já carregou por baixo, aparecendo em volta. O S e o nome são duas camadas
// próprias, então o movimento é só transformação, recorte e opacidade. Vem pronta no HTML do servidor, então o
// painel não pisca antes; não segura clique nem foco, e some sozinha. Em movimento reduzido nada anda: o S aparece
// parado no centro e a tela sai num instante.
export function WelcomeSplash() {
  const [done, setDone] = useState(false);

  useEffect(() => {
    clearWelcome();
    const timer = window.setTimeout(() => setDone(true), FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, []);

  if (done) return null;

  const finish = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) setDone(true);
  };

  return (
    <div className={styles.splash} data-scheme="dark" aria-hidden="true" onAnimationEnd={finish}>
      <div className={styles.logo} style={motion}>
        <svg className={styles.word} viewBox={LOGO_VIEWBOX} fill="currentColor" xmlns="http://www.w3.org/2000/svg">
          {WORDMARK_PATHS.map((path) => (
            <path key={path.slice(0, 24)} d={path} />
          ))}
        </svg>
        <svg className={styles.mark} viewBox={LOGO_VIEWBOX} fill="currentColor" xmlns="http://www.w3.org/2000/svg">
          <path transform={MARK_TRANSFORM} d={MARK_PATH} />
        </svg>
      </div>
    </div>
  );
}
