import { sampleValues, socialColors, socialLabels } from "./email-blocks";
import type { Block, EmailDocument, EmailSettings, Row, Spacing } from "./email-document";

/*
 * O HTML de e-mail, gerado do documento. É a única tradução do editor para a caixa de entrada: a prévia, o
 * envio, a exportação e as miniaturas dos modelos saem daqui, e o próprio editor desenha cada bloco com
 * `blockHtml`. Por isso as regras de e-mail moram só aqui: tabelas para o layout (o Outlook não entende
 * flex), estilos em linha (o Gmail tira o <style> de quem encaminha) e uma folha curta só para o celular.
 */

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const box = (spacing: Spacing) => `${spacing.top}px ${spacing.right}px ${spacing.bottom}px ${spacing.left}px`;

/** Troca `{{chave}}` pelo valor; sem valor, a chave fica como está (o envio real preenche por contato). */
export const fillVariables = (html: string, values: Record<string, string> = sampleValues) => html.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) => (key in values ? esc(values[key]) : match));

type RenderOptions = { /** No editor: mostra os lugares vazios (imagem sem foto) para a pessoa ver onde clicar. */ editing?: boolean };

/** O conteúdo de um bloco, com o espaço interno e o fundo dele. */
export function blockHtml(block: Block, settings: EmailSettings, options: RenderOptions = {}): string {
  const wrap = (inner: string) => `<div style="padding:${box(block.padding)};${block.background ? `background:${block.background};` : ""}">${inner}</div>`;
  const font = `font-family:${settings.fontFamily};`;

  switch (block.kind) {
    case "heading": {
      const tag = `h${block.level}`;
      const headingFont = block.font ? `font-family:${block.font};font-weight:400;` : `${font}font-weight:700;`;
      const tracking = block.letterSpacing ? `letter-spacing:${block.letterSpacing}px;` : "";
      return wrap(`<${tag} style="margin:0;${headingFont}${tracking}font-size:${block.size}px;line-height:1.2;color:${block.color || settings.textColor};text-align:${block.align}">${block.html}</${tag}>`);
    }
    case "text":
      return wrap(`<div class="em-text" style="${font}font-size:${block.size}px;line-height:${block.lineHeight};color:${block.color || settings.textColor};text-align:${block.align}">${block.html}</div>`);
    case "image": {
      if (!block.src) return options.editing ? wrap(`<div style="${font}padding:36px 12px;text-align:center;font-size:13px;color:#8a8a8a;background:#f1f1f1;border:1px dashed #cfcfcf;border-radius:${block.radius}px">Clique para escolher a imagem</div>`) : "";
      const image = `<img src="${esc(block.src)}" alt="${esc(block.alt)}" width="${Math.round((settings.width * block.width) / 100)}" style="display:inline-block;width:${block.width}%;max-width:100%;height:auto;border:0;border-radius:${block.radius}px" />`;
      return wrap(`<div style="text-align:${block.align};line-height:0">${block.href ? `<a href="${esc(block.href)}" target="_blank">${image}</a>` : image}</div>`);
    }
    case "button": {
      const width = block.fullWidth ? "display:block;" : "display:inline-block;";
      return wrap(
        `<div style="text-align:${block.align}"><a href="${esc(block.href)}" target="_blank" style="${width}${font}font-size:${block.size}px;font-weight:700;line-height:1.2;color:${block.textColor};background:${block.color};text-decoration:none;padding:14px 28px;border-radius:${block.radius}px;mso-padding-alt:0;text-align:center">${esc(block.label)}</a></div>`,
      );
    }
    case "divider":
      return wrap(`<div style="margin:0 auto;width:${block.width}%;border-top:${block.thickness}px ${block.style} ${block.color};line-height:0;font-size:0">&nbsp;</div>`);
    case "spacer":
      return `<div style="height:${block.height}px;line-height:${block.height}px;font-size:0;${block.background ? `background:${block.background};` : ""}">&nbsp;</div>`;
    case "social": {
      const icons = block.links
        .map((link) => {
          const color = block.style === "color" ? socialColors[link.network] : block.style === "dark" ? "#222222" : "#FFFFFF";
          const ink = block.style === "light" ? "#222222" : "#FFFFFF";
          const short = { instagram: "IG", facebook: "f", whatsapp: "WA", youtube: "YT", tiktok: "TT", site: "www" }[link.network];
          return `<a href="${esc(link.url)}" target="_blank" title="${socialLabels[link.network]}" style="display:inline-block;margin:0 4px;width:${block.size}px;height:${block.size}px;line-height:${block.size}px;border-radius:50%;background:${color};color:${ink};${font}font-size:${Math.round(block.size * 0.36)}px;font-weight:700;text-align:center;text-decoration:none;${block.style === "light" ? "border:1px solid #dddddd;" : ""}">${short}</a>`;
        })
        .join("");
      return wrap(`<div style="text-align:${block.align}">${icons}</div>`);
    }
    case "menu":
      return wrap(
        `<div style="text-align:${block.align};${font}font-size:${block.size}px">${block.items
          .map((item) => `<a href="${esc(item.href)}" target="_blank" style="color:${block.color};text-decoration:none;font-weight:600">${esc(item.label)}</a>`)
          .join(`<span style="color:#bbbbbb;padding:0 10px">${esc(block.separator)}</span>`)}</div>`,
      );
    case "video": {
      const cover = block.thumbnail
        ? `<img src="${esc(block.thumbnail)}" alt="${esc(block.alt)}" style="display:block;width:100%;height:auto;border:0" />`
        : `<div style="padding:70px 12px;background:#1f1f1f;color:#ffffff;text-align:center;${font}font-size:14px">▶ ${esc(block.alt || "Assista ao vídeo")}</div>`;
      return wrap(`<a href="${esc(block.url)}" target="_blank" style="display:block;text-decoration:none">${cover}</a><div style="text-align:center;padding-top:8px;${font}font-size:13px"><a href="${esc(block.url)}" target="_blank" style="color:${settings.linkColor}">▶ Assistir ao vídeo</a></div>`);
    }
    case "table": {
      const cell = (text: string, header: boolean, row: number) =>
        `<${header ? "th" : "td"} style="padding:10px 12px;border:1px solid ${block.borderColor};text-align:left;${header ? `background:${block.headerBackground};font-weight:700;` : block.striped && row % 2 === 0 ? "background:#FAFAFC;" : ""}">${esc(text)}</${header ? "th" : "td"}>`;
      const rows = block.cells.map((cells, row) => `<tr>${cells.map((text) => cell(text, block.header && row === 0, row)).join("")}</tr>`).join("");
      return wrap(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;${font}font-size:${block.size}px;color:${settings.textColor}">${rows}</table>`);
    }
    case "html":
      return wrap(block.code);
  }
}

/** Uma linha: a faixa de ponta a ponta, a área do conteúdo e as colunas lado a lado. */
function rowHtml(row: Row, settings: EmailSettings) {
  const total = row.layout.reduce((sum, part) => sum + part, 0);
  const hide = row.hideOn === "mobile" ? " em-hide-mobile" : row.hideOn === "desktop" ? " em-hide-desktop" : "";
  const columns = row.columns
    .map((column, index) => {
      const width = Math.round((row.layout[index] / total) * 1000) / 10;
      return `<td class="${row.stack ? "em-col" : ""}" width="${width}%" valign="${row.valign}" style="width:${width}%;vertical-align:${row.valign}">${column.blocks.map((block) => blockHtml(block, settings)).join("")}</td>`;
    })
    .join("");
  return `<tr class="${hide.trim()}"><td align="center" style="${row.background ? `background:${row.background};` : ""}padding:0">
<table role="presentation" class="em-container" width="${settings.width}" cellpadding="0" cellspacing="0" style="width:${settings.width}px;max-width:100%;background:${row.contentBackground || settings.contentBackground}">
<tr><td style="padding:${box(row.padding)}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${columns}</tr></table></td></tr>
</table></td></tr>`;
}

type DocumentOptions = { subject?: string; preheader?: string; values?: Record<string, string>; webVersionUrl?: string; unsubscribeUrl?: string };

/** O e-mail inteiro, pronto para enviar ou para a prévia (com os valores de exemplo nas variáveis). */
export function renderEmail(doc: EmailDocument, options: DocumentOptions = {}) {
  const { settings } = doc;
  const preheader = options.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(options.preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>` : "";
  const top = settings.webVersion
    ? `<tr><td align="center" style="padding:14px 12px 6px;font-family:${settings.fontFamily};font-size:11px;color:#8E8E93">Não está vendo direito? <a href="${options.webVersionUrl ?? "#"}" style="color:#8E8E93">Veja como página web</a></td></tr>`
    : "";
  const footer = `<tr><td align="center" style="padding:20px 24px 28px;font-family:${settings.fontFamily};font-size:11px;line-height:1.6;color:#8E8E93">${settings.footer.company ? `Enviado por ${esc(settings.footer.company)}<br />` : ""}${settings.footer.address ? `${esc(settings.footer.address)}<br />` : ""}Não quer mais receber nossos e-mails? <a href="${options.unsubscribeUrl ?? "#"}" style="color:#8E8E93">Cancele a sua inscrição</a>.</td></tr>`;
  const body = doc.rows.map((row) => rowHtml(row, settings)).join("\n");
  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="x-apple-disable-message-reformatting" />
<title>${esc(options.subject ?? "")}</title>
<style>
body{margin:0;padding:0;-webkit-text-size-adjust:100%}
table{border-collapse:collapse}
img{-ms-interpolation-mode:bicubic}
a{color:${settings.linkColor}}
.em-text p{margin:0 0 10px}.em-text p:last-child{margin-bottom:0}
.em-text ul,.em-text ol{margin:0 0 10px;padding-left:22px}.em-text li{margin:0 0 4px}
.em-text mark{padding:0 2px}
.em-hide-desktop{display:none}
@media (max-width:520px){
.em-container{width:100%!important}
.em-col{display:block!important;width:100%!important}
.em-hide-mobile{display:none!important}
.em-hide-desktop{display:table-row!important}
}
</style></head>
<body style="margin:0;padding:0;background:${settings.background}">${preheader}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${settings.background}">
${top}
${body}
${footer}
</table></body></html>`;
  return fillVariables(html, options.values);
}

/** O texto puro do e-mail, para a versão texto que os provedores pedem junto (e que ajuda contra o spam). */
export function plainText(doc: EmailDocument) {
  return doc.rows
    .flatMap((row) => row.columns.flatMap((column) => column.blocks))
    .map((block) => {
      if (block.kind === "heading" || block.kind === "text") return block.html.replace(/<li>/g, "• ").replace(/<\/(p|li|h\d)>/g, "\n").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").trim();
      if (block.kind === "button") return `${block.label}: ${block.href}`;
      return "";
    })
    .filter(Boolean)
    .join("\n\n");
}
