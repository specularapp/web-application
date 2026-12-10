"use client";

import { useEffect, useState, type AnimationEvent } from "react";
import { LOGO_VIEWBOX, MARK_PATH, MARK_TRANSFORM, WORDMARK_PATHS } from "@/components/layout/logo/paths";
import { clearWelcome } from "../welcome";
import styles from "./welcome-splash.module.css";

/** Teto para a abertura sair mesmo que o fim da animação nunca chegue ao React, como numa hidratação lenta. */
const FALLBACK_MS = 3200;

// A abertura depois do login (2026-12-10, a pedido): a tela inteira no fundo da casa, com as persianas da tela de
// entrada passando devagar e uma luz no centro; o contorno do S se desenha, o S se preenche, o nome entra da
// esquerda para a direita e tudo se dissolve no painel, que já carregou por baixo. Vem pronta no HTML do
// servidor, então não pisca o painel antes; não segura clique nem foco, e some sozinha. Em movimento reduzido
// a logo aparece parada e sai num instante.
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
    <div className={styles.splash} aria-hidden="true" onAnimationEnd={finish}>
      <span className={styles.blinds} />
      <span className={styles.glow} />
      <svg className={styles.logo} viewBox={LOGO_VIEWBOX} fill="none" xmlns="http://www.w3.org/2000/svg">
        <path className={styles.mark} transform={MARK_TRANSFORM} d={MARK_PATH} pathLength={1} />
        <g className={styles.word}>
          {WORDMARK_PATHS.map((path) => (
            <path key={path.slice(0, 24)} d={path} />
          ))}
        </g>
      </svg>
    </div>
  );
}
