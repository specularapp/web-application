"use client";

import { EmojiPicker, type EmojiPickerListCategoryHeaderProps, type EmojiPickerListEmojiProps, type EmojiPickerListRowProps } from "frimousse";
import type { KeyboardEvent } from "react";
import styles from "./composer.module.css";

/* As peças da lista ficam fora do componente: a biblioteca as compara entre desenhos, e criá-las a cada desenho
   remontaria a grade inteira. */
function CategoryHeader({ category, ...props }: EmojiPickerListCategoryHeaderProps) {
  return (
    <div {...props} className={styles.emojiCategory}>
      {category.label}
    </div>
  );
}

function Row({ children, ...props }: EmojiPickerListRowProps) {
  return (
    <div {...props} className={styles.emojiRow}>
      {children}
    </div>
  );
}

function Emoji({ emoji, ...props }: EmojiPickerListEmojiProps) {
  return (
    <button {...props} className={styles.emojiButton} data-active={emoji.isActive || undefined}>
      {emoji.emoji}
    </button>
  );
}

export type EmojiPanelProps = { onPick: (emoji: string) => void; onClose: () => void };

/**
 * Os emojis do campo (2026-12-14, a pedido: "use uma lib de emoji completa e funcional"): o `frimousse`, sem estilo
 * próprio, no desenho do cartão do campo. Todos os emojis do Unicode, com busca em português, categorias, tom de pele
 * e a navegação pelo teclado. Os dados vêm do próprio Specular (`public/emojibase/pt`, do `emojibase-data`), sem
 * chamar CDN de fora.
 */
export function EmojiPanel({ onPick, onClose }: EmojiPanelProps) {
  const closeOnEscape = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onClose();
  };

  return (
    <EmojiPicker.Root className={styles.emojiRoot} locale="pt" emojibaseUrl="/emojibase" columns={10} onEmojiSelect={({ emoji }) => onPick(emoji)} onKeyDown={closeOnEscape}>
      <div className={styles.emojiTop}>
        {/* eslint-disable-next-line jsx-a11y/no-autofocus -- o painel abre pelo botão de emoji e a busca é o primeiro passo */}
        <EmojiPicker.Search className={styles.emojiSearch} placeholder="Buscar emoji" aria-label="Buscar emoji" autoFocus />
        <EmojiPicker.SkinToneSelector className={styles.emojiSkin} aria-label="Mudar o tom de pele" />
      </div>
      <EmojiPicker.Viewport className={styles.emojiViewport}>
        <EmojiPicker.Loading className={styles.emojiNote}>Carregando os emojis</EmojiPicker.Loading>
        <EmojiPicker.Empty className={styles.emojiNote}>Nenhum emoji com esse nome.</EmojiPicker.Empty>
        <EmojiPicker.List className={styles.emojiList} components={{ CategoryHeader, Row, Emoji }} />
      </EmojiPicker.Viewport>
      <EmojiPicker.ActiveEmoji>
        {({ emoji }) => (
          <div className={styles.emojiFooter} aria-hidden="true">
            {emoji ? (
              <>
                <span className={styles.emojiFooterGlyph}>{emoji.emoji}</span>
                <span className={styles.emojiFooterLabel}>{emoji.label}</span>
              </>
            ) : (
              <span className={styles.emojiFooterLabel}>Escolha um emoji</span>
            )}
          </div>
        )}
      </EmojiPicker.ActiveEmoji>
    </EmojiPicker.Root>
  );
}
