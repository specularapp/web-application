import type { Block, BlockKind, Column, EmailDocument, EmailSettings, Row, SocialNetwork, Spacing } from "./email-document";

/*
 * O catálogo do editor: cada tipo de bloco com o nome, a descrição e como ele nasce, e os layouts de linha.
 * É a fonte única do painel de conteúdo, do painel de linhas, dos modelos prontos e do editor: bloco novo
 * entra aqui (e no `email-render.ts`) e aparece em todo lugar.
 */

export const uid = () => Math.random().toString(36).slice(2, 10);

export const pad = (top: number, right = top, bottom = top, left = right): Spacing => ({ top, right, bottom, left });

/** As cores com que um e-mail nasce. São do documento, e não do tema: o e-mail é lido fora do aplicativo. */
export const MAIL = { accent: "#0A84FF", ink: "#1C1C1E", soft: "#6E6E73", page: "#F2F2F7", paper: "#FFFFFF", border: "#E5E5EA", band: "#F7F7FA" };

export const defaultSettings: EmailSettings = {
  width: 600,
  background: MAIL.page,
  contentBackground: MAIL.paper,
  fontFamily: "Arial, Helvetica, sans-serif",
  textColor: MAIL.ink,
  linkColor: MAIL.accent,
  webVersion: true,
  footer: { company: "", address: "" },
};

/** As cores prontas do seletor de cor dentro do editor de e-mail. */
export const mailPalette = [
  { value: "#1C1C1E", label: "Texto" },
  { value: "#6E6E73", label: "Cinza" },
  { value: "#E5E5EA", label: "Borda" },
  { value: "#F2F2F7", label: "Névoa" },
  { value: "#F7F7FA", label: "Faixa" },
  { value: "#FFFFFF", label: "Branco" },
  { value: "#0A84FF", label: "Azul" },
  { value: "#5E5CE6", label: "Índigo" },
  { value: "#BF5AF2", label: "Roxo" },
  { value: "#FF375F", label: "Rosa" },
  { value: "#FF9F0A", label: "Laranja" },
  { value: "#30B0C7", label: "Turquesa" },
  { value: "#34C759", label: "Verde" },
  { value: "#FF3B30", label: "Vermelho" },
  { value: "#FFD60A", label: "Amarelo" },
  { value: "#111111", label: "Preto" },
];

export const fontOptions = [
  { value: "Arial, Helvetica, sans-serif", label: "Arial" },
  { value: "Helvetica, Arial, sans-serif", label: "Helvetica" },
  { value: "Verdana, Geneva, sans-serif", label: "Verdana" },
  { value: "'Trebuchet MS', Tahoma, sans-serif", label: "Trebuchet" },
  { value: "Georgia, 'Times New Roman', serif", label: "Georgia" },
  { value: "'Courier New', Courier, monospace", label: "Courier" },
];

export type BlockSpec = { kind: BlockKind; label: string; description: string; create: () => Block };

const base = () => ({ id: uid(), padding: pad(10, 24), background: "" });

export const blockSpecs: BlockSpec[] = [
  { kind: "heading", label: "Título", description: "Chamada em destaque", create: () => ({ ...base(), kind: "heading", html: "Escreva o seu título", level: 1, align: "center", color: "", size: 26 }) },
  {
    kind: "text",
    label: "Parágrafo",
    description: "Texto com negrito, link e variáveis",
    create: () => ({ ...base(), kind: "text", html: "<p>Olá, {{primeiro_nome}}! Escreva aqui o seu texto.</p>", align: "left", color: "", size: 15, lineHeight: 1.6 }),
  },
  {
    kind: "text",
    label: "Lista",
    description: "Itens com marcador",
    create: () => ({ ...base(), kind: "text", html: "<ul><li>Primeiro ponto</li><li>Segundo ponto</li><li>Terceiro ponto</li></ul>", align: "left", color: "", size: 15, lineHeight: 1.6 }),
  },
  { kind: "image", label: "Imagem", description: "Foto, banner ou logo", create: () => ({ ...base(), kind: "image", src: "", alt: "", width: 100, href: "", align: "center", radius: 0, padding: pad(0) }) },
  {
    kind: "button",
    label: "Botão",
    description: "Chamada para ação",
    create: () => ({ ...base(), kind: "button", label: "Ver mais", href: "https://", align: "center", color: MAIL.accent, textColor: "#FFFFFF", radius: 8, fullWidth: false, size: 15, padding: pad(16, 24) }),
  },
  {
    kind: "table",
    label: "Tabela",
    description: "Preços, horários, comparativos",
    create: () => ({
      ...base(),
      kind: "table",
      cells: [
        ["Plano", "Mensal", "Anual"],
        ["Essencial", "R$ 290", "R$ 2.900"],
        ["Completo", "R$ 490", "R$ 4.900"],
      ],
      header: true,
      headerBackground: MAIL.band,
      borderColor: MAIL.border,
      striped: false,
      size: 14,
    }),
  },
  { kind: "divider", label: "Divisor", description: "Linha entre seções", create: () => ({ ...base(), kind: "divider", color: MAIL.border, thickness: 1, width: 100, style: "solid" }) },
  { kind: "spacer", label: "Espaçador", description: "Respiro vertical", create: () => ({ ...base(), kind: "spacer", height: 24, padding: pad(0) }) },
  {
    kind: "social",
    label: "Redes sociais",
    description: "Instagram, WhatsApp e site",
    create: () => ({
      ...base(),
      kind: "social",
      links: [
        { network: "instagram", url: "https://instagram.com/" },
        { network: "whatsapp", url: "https://wa.me/" },
        { network: "site", url: "https://" },
      ],
      align: "center",
      size: 32,
      style: "color",
    }),
  },
  {
    kind: "menu",
    label: "Menu",
    description: "Links em linha no topo",
    create: () => ({ ...base(), kind: "menu", items: [{ label: "Serviços", href: "https://" }, { label: "Cases", href: "https://" }, { label: "Contato", href: "https://" }], align: "center", color: MAIL.ink, separator: "|", size: 13 }),
  },
  { kind: "video", label: "Vídeo", description: "Capa com play que abre o vídeo", create: () => ({ ...base(), kind: "video", url: "https://", thumbnail: "", alt: "Assista ao vídeo" }) },
  { kind: "html", label: "HTML", description: "Código próprio", create: () => ({ ...base(), kind: "html", code: '<p style="margin:0;text-align:center">Seu HTML aqui</p>' }) },
];

export const specOf = (label: string) => blockSpecs.find((spec) => spec.label === label) ?? blockSpecs[0];
export const createBlock = (label: string) => specOf(label).create();

export const blockLabel = (block: Block) => {
  if (block.kind === "text") return block.html.includes("<ul") || block.html.includes("<ol") ? "Lista" : "Parágrafo";
  return blockSpecs.find((spec) => spec.kind === block.kind)?.label ?? block.kind;
};

/** Os layouts de linha do painel de linhas, em proporções. */
export const rowLayouts: { layout: number[]; label: string }[] = [
  { layout: [1], label: "Uma coluna" },
  { layout: [1, 3], label: "Um quarto e três quartos" },
  { layout: [1, 2], label: "Um terço e dois terços" },
  { layout: [1, 1], label: "Duas colunas" },
  { layout: [2, 1], label: "Dois terços e um terço" },
  { layout: [3, 1], label: "Três quartos e um quarto" },
  { layout: [1, 1, 1], label: "Três colunas" },
  { layout: [1, 1, 1, 1], label: "Quatro colunas" },
];

export const createRow = (layout: number[] = [1], columns: Block[][] = []): Row => ({
  id: uid(),
  layout,
  columns: layout.map((_, index): Column => ({ id: uid(), blocks: columns[index] ?? [] })),
  background: "",
  contentBackground: "",
  padding: pad(8, 0),
  valign: "top",
  stack: true,
  hideOn: "none",
});

/** Muda as colunas de uma linha sem perder blocos: o que sobrar das colunas cortadas vai para a última. */
export function relayout(row: Row, layout: number[]): Row {
  const columns = layout.map((_, index) => row.columns[index] ?? { id: uid(), blocks: [] });
  const dropped = row.columns.slice(layout.length).flatMap((column) => column.blocks);
  if (dropped.length) columns[columns.length - 1] = { ...columns[columns.length - 1], blocks: [...columns[columns.length - 1].blocks, ...dropped] };
  return { ...row, layout, columns };
}

/** Cópia profunda com ids novos: duplicar linha, bloco ou o e-mail inteiro. */
export function cloneWithIds<T>(value: T): T {
  const copy = structuredClone(value);
  const walk = (node: unknown) => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === "object") {
      const record = node as Record<string, unknown>;
      if (typeof record.id === "string" && ("blocks" in record || "kind" in record || "columns" in record)) record.id = uid();
      Object.values(record).forEach(walk);
    }
  };
  walk(copy);
  return copy;
}

/** O rodapé legal de um e-mail novo leva quem envia: o nome da equipe e o endereço de resposta. */
export const settingsFor = (sender: { name: string; email: string }): EmailSettings => ({ ...structuredClone(defaultSettings), footer: { company: sender.name, address: sender.email } });

export const emptyDoc = (sender: { name: string; email: string }): EmailDocument => ({ settings: settingsFor(sender), rows: [createRow([1], [[createBlock("Título"), createBlock("Parágrafo")]])] });

export const allBlocks = (doc: EmailDocument) => doc.rows.flatMap((row) => row.columns.flatMap((column) => column.blocks));

export const socialLabels: Record<SocialNetwork, string> = { instagram: "Instagram", facebook: "Facebook", whatsapp: "WhatsApp", youtube: "YouTube", tiktok: "TikTok", site: "Site" };
export const socialColors: Record<SocialNetwork, string> = { instagram: "#E1306C", facebook: "#1877F2", whatsapp: "#25D366", youtube: "#FF0000", tiktok: "#111111", site: "#1C1C1E" };

/** As variáveis que o texto aceita, no formato `{{chave}}`, e um exemplo de cada para a prévia. */
export const emailVariables = [
  { key: "primeiro_nome", label: "Primeiro nome", sample: "Camila" },
  { key: "nome", label: "Nome completo", sample: "Camila Duarte" },
  { key: "email", label: "E-mail", sample: "camila@exemplo.com.br" },
  { key: "empresa", label: "Empresa", sample: "Estúdio Aurora" },
];

export const sampleValues: Record<string, string> = Object.fromEntries(emailVariables.map((item) => [item.key, item.sample]));
