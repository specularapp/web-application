import { z } from "zod";

/**
 * A aparência da conversa de cada pessoa (2026-12-14, a pedido: "personalizar o fundo da conversa de acordo com a conta
 * de cada usuário, opções genéricas e variação de cores, e mudar a cor do balão também"). É detalhe de tela: fica nos
 * dados da conta (`user_metadata.inbox_appearance`), vale em qualquer navegador e não muda nada para o contato.
 */
export const wallpaperValues = ["liso", "pontos", "rabiscos", "ondas", "losangos", "grade", "diagonais", "colmeia", "confete", "estrelas", "circulos", "aurora"] as const;
export const tintValues = ["neutro", "ceu", "menta", "areia", "rosa", "grafite"] as const;
export const bubbleValues = ["azul", "verde", "grafite", "menta", "rosa", "areia"] as const;

export type Wallpaper = (typeof wallpaperValues)[number];
export type Tint = (typeof tintValues)[number];
export type Bubble = (typeof bubbleValues)[number];

export type InboxAppearance = { wallpaper: Wallpaper; tint: Tint; bubble: Bubble };

/** O padrão é o fundo de antes da escolha: pontos sobre o cinza claro da casa, com o balão azul. */
export const defaultAppearance: InboxAppearance = { wallpaper: "pontos", tint: "neutro", bubble: "azul" };

export const wallpaperLabels: Record<Wallpaper, string> = { liso: "Liso", pontos: "Pontos", rabiscos: "Rabiscos", ondas: "Ondas", losangos: "Losangos", grade: "Grade", diagonais: "Diagonais", colmeia: "Colmeia", confete: "Confete", estrelas: "Estrelas", circulos: "Círculos", aurora: "Aurora" };

/** O nome e o matiz do sistema de cada cor de fundo; o neutro é o fundo da casa. */
export const tintMeta: Record<Tint, { label: string; hue: string | null }> = {
  neutro: { label: "Neutro", hue: null },
  ceu: { label: "Céu", hue: "var(--sys-blue)" },
  menta: { label: "Menta", hue: "var(--sys-mint)" },
  areia: { label: "Areia", hue: "var(--sys-orange)" },
  rosa: { label: "Rosa", hue: "var(--sys-pink)" },
  grafite: { label: "Grafite", hue: "var(--sys-gray)" },
};

export const bubbleMeta: Record<Bubble, { label: string; hue: string }> = {
  azul: { label: "Azul", hue: "var(--sys-blue)" },
  verde: { label: "Verde", hue: "var(--sys-green)" },
  grafite: { label: "Grafite", hue: "var(--sys-gray)" },
  menta: { label: "Menta", hue: "var(--sys-teal)" },
  rosa: { label: "Rosa", hue: "var(--sys-pink)" },
  areia: { label: "Areia", hue: "var(--sys-orange)" },
};

export const appearanceSchema = z.object({
  wallpaper: z.enum(wallpaperValues),
  tint: z.enum(tintValues),
  bubble: z.enum(bubbleValues),
});

/** O que veio guardado na conta, conferido: um valor torto ou antigo volta ao padrão, sem derrubar a tela. */
export function appearanceOf(value: unknown): InboxAppearance {
  /* Campo por campo: um fundo que saiu da lista (a grade e as diagonais de antes) volta ao padrão sem levar junto a cor
     do fundo e a do balão que a pessoa escolheu. */
  const saved = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const pick = <T extends string>(options: readonly T[], entry: unknown, fallback: T) => (options.includes(entry as T) ? (entry as T) : fallback);
  return {
    wallpaper: pick(wallpaperValues, saved.wallpaper, defaultAppearance.wallpaper),
    tint: pick(tintValues, saved.tint, defaultAppearance.tint),
    bubble: pick(bubbleValues, saved.bubble, defaultAppearance.bubble),
  };
}

export const APPEARANCE_KEY = "inbox_appearance";
