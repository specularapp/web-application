"use client";

import type { CSSProperties } from "react";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { CheckIcon, PaletteIcon } from "@/components/ui/icon";
import { bubbleMeta, bubbleValues, tintMeta, tintValues, wallpaperLabels, wallpaperValues, type InboxAppearance } from "../appearance";
import styles from "./appearance-dialog.module.css";
import { appearanceStyle } from "./appearance-style";

export type AppearanceDialogProps = {
  open: boolean;
  value: InboxAppearance;
  /** O que mudou; quem guarda soma ao valor mais recente, para dois toques seguidos não se apagarem. */
  onChange: (patch: Partial<InboxAppearance>) => void;
  onClose: () => void;
};

/**
 * O menu do fundo da conversa e da cor do balão (2026-12-14, a pedido: "personalizar o fundo da conversa de acordo com a
 * conta de cada usuário, opções genéricas e variação de cores, um menu bonitinho, e mudar a cor do balão"). Em cima, a
 * prévia ao vivo, com uma mensagem do contato e uma sua; embaixo, o fundo, a cor do fundo e a cor do seu balão. Cada
 * toque vale na hora e fica guardado na sua conta.
 */
export function AppearanceDialog({ open, value, onChange, onClose }: AppearanceDialogProps) {
  const set = onChange;

  return (
    <Dialog open={open} onClose={onClose} label="Aparência da conversa" size="md" surface="solid">
      <DialogHeader
        title="Aparência da conversa"
        description="Só você vê. Fica guardada na sua conta."
        before={
          <span className={styles.mark} aria-hidden="true">
            <PaletteIcon />
          </span>
        }
        onClose={onClose}
      />
      <div className={styles.body}>
        <div className={styles.preview} data-wallpaper={value.wallpaper} style={appearanceStyle(value)} aria-hidden="true">
          <span className={styles.bubbleIn}>Oi! Conseguem me mandar o orçamento?</span>
          <span className={styles.bubbleOut}>Claro, já te mando por aqui.</span>
        </div>

        <fieldset className={styles.group}>
          <legend>Fundo</legend>
          <div className={styles.patterns}>
            {wallpaperValues.map((wallpaper) => (
              <button
                key={wallpaper}
                type="button"
                className={styles.pattern}
                aria-pressed={value.wallpaper === wallpaper}
                onClick={() => set({ wallpaper })}
              >
                <span className={styles.patternTile} data-wallpaper={wallpaper} style={appearanceStyle({ ...value, wallpaper })} />
                <span className={styles.patternName}>{wallpaperLabels[wallpaper]}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.group}>
          <legend>Cor do fundo</legend>
          <div className={styles.swatches}>
            {tintValues.map((tint) => (
              <button
                key={tint}
                type="button"
                className={styles.swatch}
                aria-pressed={value.tint === tint}
                aria-label={tintMeta[tint].label}
                title={tintMeta[tint].label}
                style={{ "--swatch": tintMeta[tint].hue ?? "var(--color-label-tertiary)" } as CSSProperties}
                data-neutral={tintMeta[tint].hue ? undefined : ""}
                onClick={() => set({ tint })}
              >
                {value.tint === tint && <CheckIcon aria-hidden="true" />}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.group}>
          <legend>Cor do seu balão</legend>
          <div className={styles.swatches}>
            {bubbleValues.map((bubble) => (
              <button
                key={bubble}
                type="button"
                className={styles.swatch}
                aria-pressed={value.bubble === bubble}
                aria-label={bubbleMeta[bubble].label}
                title={bubbleMeta[bubble].label}
                style={{ "--swatch": bubbleMeta[bubble].hue } as CSSProperties}
                onClick={() => set({ bubble })}
              >
                {value.bubble === bubble && <CheckIcon aria-hidden="true" />}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </Dialog>
  );
}
