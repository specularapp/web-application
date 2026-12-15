/**
 * O layout de todos os e-mails da casa (2026-12-09, a pedido, no padrão do ClickUp): fundo branco único, a logo
 * grande no topo com a frase da marca, cada assunto num cartão próprio, o primeiro com a faixa de degradê do
 * contexto e a etiqueta em pílula, e o rodapé no padrão de mercado (redes, links, para quem foi, a logo, os dados
 * da empresa). HTML em tabela e estilo inline, que é o que o Gmail, o Outlook e o Apple Mail leem.
 *
 * Módulo puro, sem dependência do Next: o mesmo código monta os e-mails do sistema, as prévias e os modelos de
 * login do Supabase (`db/supabase/templates`).
 */

import { company, companyLines } from "../company.ts";

export type EmailTone = "billing" | "reminder" | "success" | "contract" | "invite" | "account" | "security" | "survey";

export type EmailBlock =
  | { type: "title"; text: string }
  | { type: "subtitle"; text: string }
  /** HTML já seguro: quem chama escapa o que veio da pessoa. */
  | { type: "text"; html: string }
  | { type: "amount"; value: string; caption?: string }
  | { type: "details"; rows: Array<[string, string]> }
  /** Cada item em HTML já seguro. */
  | { type: "steps"; items: string[] }
  | { type: "code"; value: string }
  | { type: "button"; label: string; url: string; fallback?: boolean }
  | { type: "note"; html: string }
  /**
   * Quem fala com a pessoa (2026-12-14, a pedido: "quando eu enviar convite, ir com a minha foto"): a foto redonda, o
   * nome e uma linha embaixo. Sem foto, as iniciais num círculo.
   */
  | { type: "person"; name: string; photoUrl?: string | null; caption?: string };

/** O primeiro cartão é o de abertura, com a faixa de degradê e a etiqueta. */
export type EmailCard = { badge?: string; blocks: EmailBlock[] };

/** A equipe que fala com o cliente dela: vira o cartão de contato no fim. */
export type EmailSender = { name: string; email?: string | null; phone?: string | null };

export type EmailDocument = {
  subject: string;
  preheader: string;
  recipient: string;
  tone: EmailTone;
  cards: EmailCard[];
  sender?: EmailSender | null;
  /** Por que a pessoa recebeu, em HTML já seguro. */
  reason: string;
};

/* Os dados da empresa vêm de um lugar só (`lib/company.ts`), o mesmo das páginas legais do site. */
export const emailCompany = company;

const FONT = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO = "'SF Mono', ui-monospace, Menlo, Consolas, monospace";
const C = { border: "#ebebeb", rule: "#f0f0f0", ink: "#1d1d1f", body: "#2c2c2e", muted: "#86868b", faint: "#aeaeb2", button: "#2a2a2a" };

const escapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => escapes[character] ?? character);
export const strong = (value: string) => `<strong style="color:${C.ink};font-weight:600;">${escapeHtml(value)}</strong>`;

const font = (size: number, extra = "") => `font-family:${FONT};font-size:${size}px;${extra}`;

function block(item: EmailBlock) {
  switch (item.type) {
    case "title":
      return `<h1 style="margin:0;${font(34, `line-height:1.15;font-weight:700;letter-spacing:-1.1px;color:${C.ink};`)}">${escapeHtml(item.text)}</h1>`;
    case "subtitle":
      return `<h2 style="margin:0;${font(22, `line-height:1.25;font-weight:700;letter-spacing:-0.5px;color:${C.ink};`)}">${escapeHtml(item.text)}</h2>`;
    case "text":
      return `<p style="margin:16px 0 0;${font(17, `line-height:1.6;color:${C.body};`)}">${item.html}</p>`;
    case "amount":
      return `<p style="margin:28px 0 0;${font(44, `line-height:1.05;font-weight:700;letter-spacing:-1.5px;color:${C.ink};`)}">${escapeHtml(item.value)}</p>${item.caption ? `<p style="margin:10px 0 0;${font(15, `line-height:1.5;color:${C.muted};`)}">${escapeHtml(item.caption)}</p>` : ""}`;
    case "details":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0 0;">${item.rows
        .map(([label, value], index) => {
          const line = index ? `border-top:1px solid ${C.rule};` : "";
          return `<tr><td style="padding:15px 16px 15px 0;${line}${font(16, `line-height:1.4;color:${C.muted};`)}">${escapeHtml(label)}</td><td align="right" style="padding:15px 0;${line}${font(16, `line-height:1.4;font-weight:600;color:${C.ink};`)}">${escapeHtml(value)}</td></tr>`;
        })
        .join("")}</table>`;
    case "steps":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 0;">${item.items
        .map(
          (step, index) =>
            `<tr><td valign="top" width="40" style="padding:16px 0 0;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="26" height="26" align="center" valign="middle" style="width:26px;height:26px;border-radius:26px;background-color:${C.ink};${font(13, "line-height:1;font-weight:700;color:#ffffff;")}">${index + 1}</td></tr></table></td><td valign="top" style="padding:18px 0 0;${font(16, `line-height:1.55;color:${C.body};`)}">${step}</td></tr>`,
        )
        .join("")}</table>`;
    case "code":
      return `<p style="margin:24px 0 0;padding-left:12px;text-align:center;font-family:${MONO};font-size:42px;line-height:1;font-weight:700;letter-spacing:12px;color:${C.ink};">${escapeHtml(item.value)}</p>`;
    case "button": {
      const url = escapeHtml(item.url);
      const fallback =
        item.fallback === false
          ? ""
          : `<p style="margin:18px 0 0;${font(13, `line-height:1.6;color:${C.muted};`)}">Se o botão não abrir, copie este endereço no navegador:<br /><a href="${url}" style="color:${C.muted};text-decoration:underline;word-break:break-all;">${url}</a></p>`;
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0 0;"><tr><td align="center" style="border-radius:14px;background-color:${C.button};"><a href="${url}" target="_blank" style="display:block;padding:18px 24px;${font(16, "line-height:1.2;font-weight:700;color:#ffffff;text-decoration:none;text-align:center;border-radius:14px;")}">${escapeHtml(item.label)}</a></td></tr></table>${fallback}`;
    }
    case "note":
      return `<p style="margin:20px 0 0;${font(14, `line-height:1.6;color:${C.muted};`)}">${item.html}</p>`;
    case "person": {
      const initials =
        item.name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() ?? "")
          .join("") || "?";
      const photo = item.photoUrl && /^https:\/\//.test(item.photoUrl)
        ? `<img src="${escapeHtml(item.photoUrl)}" alt="${escapeHtml(item.name)}" width="56" height="56" style="display:block;width:56px;height:56px;border:0;border-radius:28px;object-fit:cover;" />`
        : `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="56" height="56" align="center" valign="middle" style="width:56px;height:56px;border-radius:28px;background-color:${C.rule};${font(20, `font-weight:700;color:${C.ink};`)}">${escapeHtml(initials)}</td></tr></table>`;
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;"><tr><td valign="middle" width="56" style="width:56px;">${photo}</td><td valign="middle" style="padding:0 0 0 14px;"><p style="margin:0;${font(17, `line-height:1.3;font-weight:700;color:${C.ink};`)}">${escapeHtml(item.name)}</p>${item.caption ? `<p style="margin:4px 0 0;${font(14, `line-height:1.4;color:${C.muted};`)}">${escapeHtml(item.caption)}</p>` : ""}</td></tr></table>`;
    }
  }
}

function card(assets: string, tone: EmailTone, item: EmailCard, hero: boolean) {
  const top = hero
    ? `<tr><td style="padding:0;line-height:0;font-size:0;"><img src="${assets}/bg/email-${tone}.png" alt="" width="598" style="display:block;width:100%;height:auto;border:0;border-radius:23px 23px 0 0;" /></td></tr>`
    : "";
  const badge = item.badge
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px;border:1px solid #e3e3e6;border-radius:999px;background-color:#ffffff;"><tr><td valign="middle" style="padding:9px 0 9px 14px;"><img src="${assets}/logotipo/specular-icon-black.png" alt="" width="16" height="16" style="display:block;width:16px;height:16px;border:0;" /></td><td valign="middle" style="padding:9px 18px 9px 10px;${font(15, `line-height:1;font-weight:600;color:${C.ink};white-space:nowrap;`)}">${escapeHtml(item.badge)}</td></tr></table>`
    : "";
  return `<tr><td style="padding:0 0 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid ${C.border};border-radius:24px;">${top}<tr><td class="pad" style="padding:${hero ? "0" : "40px"} 40px 40px;">${badge}${item.blocks.map(block).join("")}</td></tr></table></td></tr>`;
}

function contactCard(sender: EmailSender): EmailCard {
  const lines = [sender.email, sender.phone].filter((value): value is string => Boolean(value)).map(escapeHtml);
  return {
    blocks: [
      { type: "subtitle", text: `Dúvidas? Fale com ${sender.name}` },
      { type: "text", html: `${sender.email ? "Responda este e-mail ou use os contatos abaixo." : "Fale direto com a equipe pelos canais de sempre."}${lines.length ? `<br /><strong style="font-weight:600;color:${C.ink};">${lines.join("<br />")}</strong>` : ""}` },
    ],
  };
}

function footer(assets: string, recipient: string, reason: string) {
  const gap = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;";
  const link = (label: string, href: string) => `<a href="${escapeHtml(href)}" style="color:${C.ink};text-decoration:none;font-weight:700;">${escapeHtml(label)}</a>`;
  const links = [link("specular.com.br", company.site), link("Central de ajuda", `mailto:${company.support}`), link("Termos de uso", `${company.site}/termos`), link("Privacidade", `${company.site}/privacidade`)];
  const social = company.social.length
    ? `<tr><td align="center" style="padding:36px 8px 0;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${company.social
        .map(([label, href, icon]) => `<td style="padding:0 6px;"><a href="${escapeHtml(href)}"><img src="${assets}/bg/email-${icon}.png" alt="${escapeHtml(label)}" width="44" height="44" style="display:block;width:44px;height:44px;border:0;" /></a></td>`)
        .join("")}</tr></table></td></tr>`
    : "";
  const legal = companyLines().map(escapeHtml);
  return `${social}
<tr><td align="center" style="padding:${social ? "24px" : "36px"} 8px 0;${font(15, "line-height:1.5;")}">${links.join(gap)}</td></tr>
<tr><td align="center" style="padding:24px 24px 0;${font(14, `line-height:1.65;color:${C.body};`)}">Este e-mail foi enviado para <strong style="font-weight:600;color:${C.ink};">${escapeHtml(recipient)}</strong>. ${reason}</td></tr>
<tr><td align="center" style="padding:32px 8px 0;"><table role="presentation" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid ${C.border};border-radius:16px;"><tr><td style="padding:14px 20px;"><img src="${assets}/logotipo/specular-logotipo-black.png" alt="Specular" width="118" height="27" style="display:block;width:118px;height:27px;border:0;" /></td></tr></table></td></tr>
${legal.length ? `<tr><td align="center" style="padding:24px 24px 0;${font(13, `line-height:1.7;color:${C.muted};`)}">${legal.join("<br />")}</td></tr>` : ""}
<tr><td align="center" style="padding:18px 24px 0;${font(12, `line-height:1.6;color:${C.faint};`)}">© ${new Date().getFullYear()} ${escapeHtml(company.name)}. Todos os direitos reservados.</td></tr>`;
}

const plain = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();

function textOf(item: EmailBlock): string {
  switch (item.type) {
    case "person":
      return [item.name, item.caption].filter(Boolean).join("\n");
    case "title":
    case "subtitle":
      return item.text;
    case "text":
    case "note":
      return plain(item.html);
    case "amount":
      return [item.value, item.caption].filter(Boolean).join("\n");
    case "details":
      return item.rows.map(([label, value]) => `${label}: ${value}`).join("\n");
    case "steps":
      return item.items.map((step, index) => `${index + 1}. ${plain(step)}`).join("\n");
    case "code":
      return item.value;
    case "button":
      return `${item.label}: ${item.url}`;
  }
}

/**
 * Monta o e-mail em HTML e em texto puro (a versão em texto ajuda a entrega e é o que leitores de tela e relógios
 * mostram). `assets` é o endereço público de onde saem as imagens: sempre o do aplicativo em produção, porque o
 * e-mail é aberto fora da máquina de quem desenvolve.
 */
export function composeEmail(doc: EmailDocument, assets: string): { html: string; text: string } {
  const cards = doc.sender ? [...doc.cards, contactCard(doc.sender)] : doc.cards;
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light only" />
<meta name="supported-color-schemes" content="light" />
<title>${escapeHtml(doc.subject)}</title>
<style>
@media (max-width: 620px) {
  .outer { padding: 28px 12px 40px !important; }
  .pad { padding-left: 24px !important; padding-right: 24px !important; }
  .logo { width: 140px !important; height: auto !important; }
  .tagline { display: none !important; }
}
</style>
</head>
<body style="margin:0;padding:0;background-color:#ffffff;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(doc.preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;">
<tr><td align="center" class="outer" style="padding:44px 16px 56px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
<tr><td style="padding:0 4px 32px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td valign="middle"><img class="logo" src="${assets}/logotipo/specular-logotipo-black.png" alt="Specular" width="160" height="36" style="display:block;width:160px;height:36px;border:0;" /></td><td valign="middle" align="right" class="tagline" style="${font(16, "line-height:1.4;color:#6e6e73;")}">${escapeHtml(emailCompany.tagline)}</td></tr></table></td></tr>
${cards.map((item, index) => card(assets, doc.tone, item, index === 0)).join("\n")}
${footer(assets, doc.recipient, doc.reason)}
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    ...cards.map((item) => [item.badge, ...item.blocks.map(textOf)].filter(Boolean).join("\n\n")),
    `Este e-mail foi enviado para ${doc.recipient}. ${plain(doc.reason)}`,
    `${emailCompany.name}, ${emailCompany.site}`,
  ].join("\n\n");

  return { html, text };
}
