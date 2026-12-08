"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { mountEmailMarkup } from "../email-sanitize";

/** Um trecho do HTML do e-mail desenhado dentro do aplicativo: os nós entram limpos e com o estilo pelo CSSOM. */
export function EmailMarkup({ html, className, style }: { html: string; className?: string; style?: CSSProperties }) {
  const host = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (host.current) mountEmailMarkup(host.current, html);
  }, [html]);

  return <div ref={host} className={className} style={style} />;
}
