"use client";

import { useEffect, useRef, useState } from "react";
import { mountEmailDocument } from "../email-sanitize";
import styles from "./email-frame.module.css";

type EmailFrameProps = {
  html: string;
  /** A largura em que o e-mail é desenhado: 600 no computador, 375 no celular. */
  width?: number;
  /** Encolhe para caber (miniatura): o e-mail é desenhado na largura real e reduzido. */
  scale?: number;
  /** Altura fixa da janela (miniatura); sem ela, o quadro cresce até o fim do e-mail. */
  height?: number;
  title: string;
  interactive?: boolean;
};

const MIN_HEIGHT = 200;

// O e-mail como chega: o documento de verdade num quadro isolado, sem script, na largura do leitor. É a mesma
// peça das miniaturas dos modelos, da prévia e do relatório, para o que se vê ser o que vai. O HTML não entra
// por `srcDoc`: o quadro herdaria a política de conteúdo do aplicativo, que recusa estilo em linha, e o e-mail
// sairia sem desenho. Quem monta o documento dentro do quadro é `mountEmailDocument`.
export function EmailFrame({ html, width = 600, scale = 1, height, title, interactive = false }: EmailFrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [contentHeight, setContentHeight] = useState(height ?? 600);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const measure = () => {
      const body = element.contentDocument?.body;
      if (body && !height) setContentHeight(Math.max(body.scrollHeight, MIN_HEIGHT));
    };
    const paint = () => {
      const target = element.contentDocument;
      if (!target?.body) return;
      mountEmailDocument(target, html);
      measure();
    };
    paint();
    /* O quadro vazio termina de carregar depois do primeiro desenho em alguns navegadores e troca o documento:
       o e-mail entra de novo. A altura é medida outra vez mais tarde, quando as imagens já chegaram. */
    element.addEventListener("load", paint);
    const timer = window.setTimeout(measure, 400);
    return () => {
      element.removeEventListener("load", paint);
      window.clearTimeout(timer);
    };
  }, [html, height]);

  const frameHeight = height ? height / scale : contentHeight;

  return (
    <div className={styles.frame} data-scheme="light" style={{ width: width * scale, height: frameHeight * scale }}>
      <iframe ref={frame} title={title} sandbox="allow-same-origin allow-popups" scrolling={interactive ? "auto" : "no"} inert={!interactive} style={{ width, height: frameHeight, transform: scale === 1 ? undefined : `scale(${scale})`, pointerEvents: interactive ? "auto" : "none" }} />
    </div>
  );
}
