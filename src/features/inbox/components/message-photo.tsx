"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowClockwiseIcon, ArrowSquareOutIcon, ImageIcon, XIcon } from "@/components/ui/icon";
import styles from "./message-photo.module.css";

/**
 * A foto de uma mensagem (2026-12-18, a pedido: "coloque um loading mais bonito enquanto carrega" e "faça ter como abrir
 * a imagem"): o quadro reservado brilha enquanto a foto vem da Meta, a foto aparece suave no tamanho dela, e o toque
 * abre a foto inteira por cima da conversa, com o abrir em outra aba. Se a Meta não entregar, o quadro diz e deixa
 * tentar de novo.
 */
export function MessagePhoto({ url, name }: { url: string; name: string }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);
  const src = attempt > 0 ? `${url}${url.includes("?") ? "&" : "?"}tentativa=${attempt}` : url;
  const label = name && name !== "Imagem" ? `Foto ${name}` : "Foto";

  if (state === "error") {
    return (
      <span className={styles.frame} data-state="error">
        <ImageIcon aria-hidden="true" />
        <small>Não deu para carregar a foto</small>
        <Button
          variant="outline"
          size="sm"
          radius="md"
          iconStart={<ArrowClockwiseIcon />}
          onClick={() => {
            setState("loading");
            setAttempt((value) => value + 1);
          }}
        >
          Tentar de novo
        </Button>
      </span>
    );
  }

  return (
    <>
      <button type="button" className={styles.frame} data-state={state} onClick={() => state === "ready" && setOpen(true)} aria-label={state === "ready" ? `Abrir ${label.toLowerCase()}` : `Carregando ${label.toLowerCase()}`} aria-busy={state === "loading"}>
        {state === "loading" && <ImageIcon aria-hidden="true" className={styles.glyph} />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={attempt} className={styles.photo} src={src} alt={label} decoding="async" onLoad={() => setState("ready")} onError={() => setState("error")} />
      </button>

      {open && <PhotoViewer src={src} label={label} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * A foto inteira por cima de tudo (2026-12-18, a pedido: "faça a imagem aberta ficar alinhada corretamente"): o
 * `<dialog>` nativo na camada de cima, fundo escuro na tela toda e a foto no centro, nos dois eixos, sem cortar. Esc,
 * o fechar e o clique fora fecham; o foco volta para a foto da conversa.
 */
function PhotoViewer({ src, label, onClose }: { src: string; label: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.viewer}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {/* O fundo inteiro é o fechar: clicar fora da foto sai. */}
      <button type="button" className={styles.viewerBackdrop} aria-label="Fechar a foto" tabIndex={-1} onClick={onClose} />
      <div className={styles.viewerBar}>
        <Button variant="secondary" size="sm" radius="md" iconStart={<ArrowSquareOutIcon />} href={src} target="_blank" rel="noreferrer">
          Abrir em outra aba
        </Button>
        <Button variant="secondary" size="sm" radius="md" iconOnly aria-label="Fechar a foto" onClick={onClose}>
          <XIcon />
        </Button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.viewerPhoto} src={src} alt={label} />
    </dialog>
  );
}
