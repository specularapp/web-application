import type { CSSProperties } from "react";
import { bubbleMeta, tintMeta, type InboxAppearance } from "../appearance";

/**
 * As variáveis que pintam a conversa com a aparência escolhida: a cor do fundo (`--chat-bg`), a tinta do desenho do fundo
 * (`--chat-ink`) e a cor do balão de quem escreve pela equipe (`--tone-agent`, a mesma que o balão já lê). O desenho em
 * si vem do `data-wallpaper` de quem as recebe.
 */
export function appearanceStyle(appearance: InboxAppearance): CSSProperties {
  const hue = tintMeta[appearance.tint].hue;
  const bubble = bubbleMeta[appearance.bubble].hue;
  return {
    "--chat-bg": hue ? `color-mix(in oklab, ${hue} 7%, var(--color-bg-secondary))` : "var(--color-bg-secondary)",
    "--chat-ink": `color-mix(in oklab, ${hue ?? "var(--color-label)"} ${hue ? 26 : 10}%, transparent)`,
    "--chat-hue": hue ?? "var(--color-label)",
    "--tone-agent": `color-mix(in oklab, ${bubble} ${appearance.bubble === "grafite" ? 12 : 16}%, var(--color-bg-tertiary))`,
  } as CSSProperties;
}
