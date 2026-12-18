"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { ArrowClockwiseIcon, ArrowSquareOutIcon, ImageIcon } from "@/components/ui/icon";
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

      <Dialog open={open} onClose={() => setOpen(false)} label={label} size="xl" surface="solid">
        <DialogHeader
          title={label}
          onClose={() => setOpen(false)}
          actions={
            <Button variant="outline" size="sm" radius="md" iconStart={<ArrowSquareOutIcon />} href={src} target="_blank" rel="noreferrer">
              Abrir em outra aba
            </Button>
          }
        />
        <div className={styles.viewer}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={label} />
        </div>
      </Dialog>
    </>
  );
}
