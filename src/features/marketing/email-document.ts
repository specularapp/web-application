/*
 * O documento do e-mail: linhas, colunas e blocos. A linha define as colunas (uma, um terço e dois terços,
 * três iguais), cada coluna empilha blocos (título, texto, imagem, botão). O mesmo documento serve ao editor,
 * à prévia, aos modelos e ao envio: o HTML sai dele por uma função só (`email-render.ts`), então o que se vê
 * no editor é o que chega na caixa. As cores e medidas daqui são do e-mail, em hexadecimal e pixels, porque
 * ele é lido fora do aplicativo e não acompanha o tema.
 */

export type Align = "left" | "center" | "right";

/** Espaço interno de um bloco ou linha, em px, na ordem do CSS. */
export type Spacing = { top: number; right: number; bottom: number; left: number };

type BlockBase = { id: string; padding: Spacing; background: string };

/** `font` é opcional: sem ela o título usa a fonte do e-mail. */
export type HeadingBlock = BlockBase & { kind: "heading"; html: string; level: 1 | 2 | 3; align: Align; color: string; size: number; font?: string; letterSpacing?: number };
/** Parágrafo, lista ou texto livre: HTML simples do editor de texto (negrito, itálico, link, cor, listas). */
export type TextBlock = BlockBase & { kind: "text"; html: string; align: Align; color: string; size: number; lineHeight: number };
export type ImageBlock = BlockBase & { kind: "image"; src: string; alt: string; width: number; href: string; align: Align; radius: number };
export type ButtonBlock = BlockBase & { kind: "button"; label: string; href: string; align: Align; color: string; textColor: string; radius: number; fullWidth: boolean; size: number };
export type DividerBlock = BlockBase & { kind: "divider"; color: string; thickness: number; width: number; style: "solid" | "dashed" | "dotted" };
export type SpacerBlock = BlockBase & { kind: "spacer"; height: number };
export type SocialNetwork = "instagram" | "facebook" | "whatsapp" | "youtube" | "tiktok" | "site";
export type SocialBlock = BlockBase & { kind: "social"; links: { network: SocialNetwork; url: string }[]; align: Align; size: number; style: "color" | "dark" | "light" };
export type HtmlBlock = BlockBase & { kind: "html"; code: string };
export type VideoBlock = BlockBase & { kind: "video"; url: string; thumbnail: string; alt: string };
export type TableBlock = BlockBase & { kind: "table"; cells: string[][]; header: boolean; headerBackground: string; borderColor: string; striped: boolean; size: number };
export type MenuBlock = BlockBase & { kind: "menu"; items: { label: string; href: string }[]; align: Align; color: string; separator: string; size: number };

export type Block = HeadingBlock | TextBlock | ImageBlock | ButtonBlock | DividerBlock | SpacerBlock | SocialBlock | HtmlBlock | VideoBlock | TableBlock | MenuBlock;
export type BlockKind = Block["kind"];

export type Column = { id: string; blocks: Block[] };

export type Row = {
  id: string;
  /** As proporções das colunas: [1] é uma coluna, [1, 2] é um terço e dois terços. */
  layout: number[];
  columns: Column[];
  /** Fundo da faixa inteira, de ponta a ponta. */
  background: string;
  /** Fundo da área do conteúdo (a largura do e-mail). */
  contentBackground: string;
  padding: Spacing;
  valign: "top" | "middle" | "bottom";
  /** No celular as colunas viram uma embaixo da outra. */
  stack: boolean;
  hideOn: "none" | "mobile" | "desktop";
};

export type EmailSettings = {
  width: number;
  background: string;
  contentBackground: string;
  fontFamily: string;
  textColor: string;
  linkColor: string;
  /** O "ver como página web" no topo. */
  webVersion: boolean;
  /** O rodapé com remetente, endereço e o descadastro, que a lei exige e por isso não sai. */
  footer: { company: string; address: string };
};

export type EmailDocument = { settings: EmailSettings; rows: Row[] };
