import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

/*
 * A conversa com a Meta (2026-12-06, ampliada em 2026-12-07 com o Messenger e o login da Meta): o WhatsApp pela
 * WhatsApp Cloud API e o Messenger pela página, os dois em `graph.facebook.com`, e o Instagram pela API do Instagram
 * com login do Instagram, em `graph.instagram.com`. Os endereços são fixos e da Meta, então a chamada vai por `fetch`
 * com teto de tempo, sem passar pelo filtro de endereço digitado. A versão da Graph API sai do ambiente
 * (`META_GRAPH_VERSION`, v27.0 por padrão). Nada daqui grava: quem guarda é o serviço.
 */

const TIMEOUT_MS = 10_000;

export type ChannelKind = "whatsapp" | "instagram" | "messenger";

export const channelLabels: Record<ChannelKind, string> = { whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Messenger" };

const version = () => env.metaLogin().META_GRAPH_VERSION;
export const facebookGraph = (path: string) => `https://graph.facebook.com/${version()}/${path}`;
export const instagramGraph = (path: string) => `https://graph.instagram.com/${version()}/${path}`;

export type GraphResult = { ok: true; data: Record<string, unknown> } | { ok: false; error: string; status: number; code: number | null };

type GraphInit = { method: "GET" | "POST" | "DELETE"; token?: string; body?: unknown; form?: Record<string, string> };

/* Ids da Meta passam de 2^53 (o id da conta do Instagram, por exemplo): lidos como número, perderiam os últimos
   dígitos. Antes do `JSON.parse`, todo id numérico longo vira texto. */
const keepLongIds = (text: string) => text.replace(/"(id|user_id|recipient_id|page_id|business_manager_id|business_id|client_business_id|waba_id|phone_number_id)"\s*:\s*(\d{15,})/g, '"$1":"$2"');

/** O corpo do webhook lido sem perder os dígitos dos ids longos. */
export const readMetaPayload = (raw: string): unknown => JSON.parse(keepLongIds(raw));

export async function graph(url: string, init: GraphInit): Promise<GraphResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const headers: Record<string, string> = {};
    if (init.token) headers.Authorization = `Bearer ${init.token}`;
    let body: string | undefined;
    if (init.form) {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      body = new URLSearchParams(init.form).toString();
    } else if (init.body) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(init.body);
    }
    const response = await fetch(url, { method: init.method, headers, body, signal: controller.signal, cache: "no-store", redirect: "error" });
    const text = await response.text();
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(keepLongIds(text)) as Record<string, unknown>;
    } catch {
      data = {};
    }
    if (!response.ok) {
      const error = data.error as { message?: string; code?: number; error_user_msg?: string } | string | undefined;
      const message = typeof error === "string" ? error : (error?.error_user_msg ?? error?.message ?? (typeof data.error_message === "string" ? data.error_message : `A Meta respondeu ${response.status}.`));
      const code = typeof error === "object" && typeof error?.code === "number" ? error.code : null;
      return { ok: false, error: String(message).slice(0, 300), status: response.status, code };
    }
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: error instanceof Error && error.name === "AbortError" ? "A Meta não respondeu em 10 segundos." : "Não deu para falar com a Meta.", status: 0, code: null };
  } finally {
    clearTimeout(timer);
  }
}

/** Token vencido, revogado ou de senha trocada: a Meta responde 190 (ou 401 no Instagram). */
export const tokenRejected = (result: Extract<GraphResult, { ok: false }>) => result.code === 190 || result.status === 401;

const text = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

/* ---------- Conferência do token colado na tela ---------- */

export type Verified = { ok: true; displayName: string } | { ok: false; error: string };

/** Confere o número e o token do WhatsApp, devolvendo o número com o nome verificado para a tela mostrar. */
export async function verifyWhatsApp(phoneNumberId: string, token: string): Promise<Verified> {
  const result = await graph(facebookGraph(`${phoneNumberId}?fields=display_phone_number,verified_name`), { method: "GET", token });
  if (!result.ok) return { ok: false, error: tokenRejected(result) ? "O token não vale ou expirou." : result.error };
  return { ok: true, displayName: whatsappName(result.data, phoneNumberId) };
}

export const whatsappName = (data: Record<string, unknown>, fallback: string) =>
  [text(data.display_phone_number), text(data.verified_name)].filter(Boolean).join(" · ").slice(0, 120) || fallback;

/** Confere a conta e o token do Instagram: o token tem de ser da mesma conta informada. */
export async function verifyInstagram(accountId: string, token: string): Promise<Verified> {
  const result = await graph(instagramGraph("me?fields=user_id,username"), { method: "GET", token });
  if (!result.ok) return { ok: false, error: tokenRejected(result) ? "O token não vale ou expirou." : result.error };
  const userId = text(result.data.user_id);
  if (userId && userId !== accountId) return { ok: false, error: "Esse token é de outra conta do Instagram." };
  return { ok: true, displayName: result.data.username ? `@${text(result.data.username)}` : accountId };
}

/** Confere a página e o token de página do Messenger. */
export async function verifyMessenger(pageId: string, token: string): Promise<Verified> {
  const result = await graph(facebookGraph(`${pageId}?fields=id,name`), { method: "GET", token });
  if (!result.ok) return { ok: false, error: tokenRejected(result) ? "O token não vale ou expirou." : result.error };
  if (text(result.data.id) !== pageId) return { ok: false, error: "Esse token é de outra página." };
  return { ok: true, displayName: text(result.data.name).slice(0, 120) || pageId };
}

/* ---------- Envio ---------- */

export type SendResult = { ok: true; messageId: string | null } | { ok: false; error: string; expired?: boolean };

const failed = (label: string, result: Extract<GraphResult, { ok: false }>): SendResult => ({ ok: false, error: `O ${label} recusou: ${result.error}`, expired: tokenRejected(result) });

/* O destinatário do WhatsApp: o telefone só com dígitos (sem DDI, entra o do Brasil) ou, quando a Meta não mandou
   telefone, o id de usuário do contato no campo `recipient`. */
function whatsappTarget(to: string) {
  const digits = to.replace(/\D/g, "");
  if (/^\+?[0-9\s().-]{8,20}$/.test(to.trim())) return { to: digits.length <= 11 ? `55${digits}` : digits };
  return { recipient: to };
}

const whatsappMessageId = (data: Record<string, unknown>) => {
  const first = Array.isArray(data.messages) ? (data.messages[0] as { id?: unknown } | undefined) : undefined;
  return text(first?.id) || null;
};

/** Uma mensagem de texto pelo WhatsApp, opcionalmente respondendo a uma mensagem anterior. */
export async function sendWhatsApp(phoneNumberId: string, token: string, to: string, body: string, replyTo?: string | null): Promise<SendResult> {
  const result = await graph(facebookGraph(`${phoneNumberId}/messages`), {
    method: "POST",
    token,
    body: {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      ...whatsappTarget(to),
      type: "text",
      text: { preview_url: false, body: body.slice(0, 4096) },
      ...(replyTo ? { context: { message_id: replyTo } } : {}),
    },
  });
  return result.ok ? { ok: true, messageId: whatsappMessageId(result.data) } : failed("WhatsApp", result);
}

/** Um modelo aprovado pelo WhatsApp, com as variáveis do corpo na ordem ({{1}}, {{2}}…). */
export async function sendWhatsAppTemplate(phoneNumberId: string, token: string, to: string, name: string, language: string, values: string[]): Promise<SendResult> {
  const result = await graph(facebookGraph(`${phoneNumberId}/messages`), {
    method: "POST",
    token,
    body: {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      ...whatsappTarget(to),
      type: "template",
      template: {
        name,
        language: { code: language },
        ...(values.length > 0 ? { components: [{ type: "body", parameters: values.map((value) => ({ type: "text", text: value })) }] } : {}),
      },
    },
  });
  return result.ok ? { ok: true, messageId: whatsappMessageId(result.data) } : failed("WhatsApp", result);
}

/** Uma resposta no direct do Instagram, para quem escreveu (o id do contato vem do webhook). */
export async function sendInstagram(accountId: string, token: string, to: string, body: string, replyTo?: string | null, unified = false): Promise<SendResult> {
  /* Pelo login unificado, a conta fala por `graph.facebook.com`; pelo login do Instagram, por `graph.instagram.com`. */
  const result = await graph((unified ? facebookGraph : instagramGraph)(`${accountId}/messages`), {
    method: "POST",
    token,
    body: { recipient: { id: to }, message: { text: body.slice(0, 1000) }, ...(replyTo ? { reply_to: { mid: replyTo } } : {}) },
  });
  return result.ok ? { ok: true, messageId: text(result.data.message_id) || null } : failed("Instagram", result);
}

/**
 * Uma reação da equipe a uma mensagem do contato pelo WhatsApp (2026-12-14): `type: "reaction"` com o id da mensagem
 * e o emoji. A Meta só aceita reagir a mensagem que o contato mandou, de até 30 dias; fora disso ela responde pelo
 * webhook com o erro 131009. Tirar a reação não está documentado: vai o emoji vazio, e se a Meta recusar, o erro volta.
 */
export async function reactWhatsApp(phoneNumberId: string, token: string, to: string, messageId: string, emoji: string | null): Promise<SendResult> {
  const result = await graph(facebookGraph(`${phoneNumberId}/messages`), {
    method: "POST",
    token,
    body: { messaging_product: "whatsapp", recipient_type: "individual", ...whatsappTarget(to), type: "reaction", reaction: { message_id: messageId, emoji: emoji ?? "" } },
  });
  return result.ok ? { ok: true, messageId: whatsappMessageId(result.data) } : failed("WhatsApp", result);
}

/** Uma reação da equipe pelo Instagram: `sender_action` "react" com o emoji, ou "unreact" para tirar. */
export async function reactInstagram(accountId: string, token: string, to: string, messageId: string, emoji: string | null, unified = false): Promise<SendResult> {
  const result = await graph((unified ? facebookGraph : instagramGraph)(`${accountId}/messages`), {
    method: "POST",
    token,
    body: emoji
      ? { recipient: { id: to }, sender_action: "react", payload: { message_id: messageId, reaction: emoji } }
      : { recipient: { id: to }, sender_action: "unreact", payload: { message_id: messageId } },
  });
  return result.ok ? { ok: true, messageId: null } : failed("Instagram", result);
}

/** Uma mensagem além do texto pelo WhatsApp (botões, lista, Pix, link, localização, contato), já montada em `rich.ts`. */
export async function sendWhatsAppPayload(phoneNumberId: string, token: string, to: string, payload: Record<string, unknown>): Promise<SendResult> {
  const result = await graph(facebookGraph(`${phoneNumberId}/messages`), {
    method: "POST",
    token,
    body: { messaging_product: "whatsapp", recipient_type: "individual", ...whatsappTarget(to), ...payload },
  });
  return result.ok ? { ok: true, messageId: whatsappMessageId(result.data) } : failed("WhatsApp", result);
}

/** Uma mensagem além do texto pelo Instagram (respostas rápidas, cartão com link), já montada em `rich.ts`. */
export async function sendInstagramPayload(accountId: string, token: string, to: string, message: Record<string, unknown>, unified = false): Promise<SendResult> {
  const result = await graph((unified ? facebookGraph : instagramGraph)(`${accountId}/messages`), {
    method: "POST",
    token,
    body: { recipient: { id: to }, message },
  });
  return result.ok ? { ok: true, messageId: text(result.data.message_id) || null } : failed("Instagram", result);
}

/** Uma resposta pelo Messenger da página, dentro da janela de 24 horas da última mensagem do contato. */
export async function sendMessenger(pageId: string, token: string, to: string, body: string): Promise<SendResult> {
  const result = await graph(facebookGraph(`${pageId}/messages`), {
    method: "POST",
    token,
    body: { recipient: { id: to }, messaging_type: "RESPONSE", message: { text: body.slice(0, 2000) } },
  });
  return result.ok ? { ok: true, messageId: text(result.data.message_id) || null } : failed("Messenger", result);
}

/* ---------- Modelos aprovados do WhatsApp ---------- */

export type WhatsAppTemplate = {
  name: string;
  language: string;
  category: string;
  header?: string;
  body: string;
  footer?: string;
  buttons: string[];
  variables: number;
};

/** Os modelos aprovados da conta do WhatsApp Business. Os de variável com nome ficam de fora: a tela só preenche por posição. */
export async function listWhatsAppTemplates(wabaId: string, token: string): Promise<WhatsAppTemplate[]> {
  const result = await graph(facebookGraph(`${wabaId}/message_templates?fields=name,language,status,category,components&status=APPROVED&limit=100`), { method: "GET", token });
  if (!result.ok || !Array.isArray(result.data.data)) return [];
  const templates: WhatsAppTemplate[] = [];
  for (const raw of result.data.data as Record<string, unknown>[]) {
    if (text(raw.status) && text(raw.status) !== "APPROVED") continue;
    const components = Array.isArray(raw.components) ? (raw.components as Record<string, unknown>[]) : [];
    const part = (type: string) => components.find((component) => text(component.type).toUpperCase() === type);
    const body = text(part("BODY")?.text);
    if (!body || /\{\{[^0-9}]/.test(body)) continue;
    const header = part("HEADER");
    const buttons = Array.isArray(part("BUTTONS")?.buttons) ? ((part("BUTTONS")?.buttons as Record<string, unknown>[]).map((button) => text(button.text)).filter(Boolean)) : [];
    templates.push({
      name: text(raw.name),
      language: text(raw.language) || "pt_BR",
      category: text(raw.category).toUpperCase(),
      header: text(header?.format).toUpperCase() === "TEXT" ? text(header?.text) || undefined : undefined,
      body,
      footer: text(part("FOOTER")?.text) || undefined,
      buttons,
      variables: new Set(body.match(/\{\{\d+\}\}/g) ?? []).size,
    });
  }
  return templates;
}

/* ---------- Modelos criados pela equipe (2026-12-09) ---------- */

export type TemplateButton = { type: "QUICK_REPLY" | "URL"; text: string; url?: string };

export type TemplateDraft = {
  name: string;
  language: string;
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  headerText: string | null;
  body: string;
  footer: string | null;
  buttons: TemplateButton[];
  examples: string[];
};

export type RemoteTemplate = {
  id: string;
  name: string;
  language: string;
  category: string;
  status: string;
  rejectionReason: string | null;
  headerText: string | null;
  body: string;
  footer: string | null;
  buttons: TemplateButton[];
};

/** Manda um modelo para a Meta revisar. A resposta traz o id e a situação inicial (quase sempre pendente). */
export async function createWhatsAppTemplate(wabaId: string, token: string, draft: TemplateDraft): Promise<{ ok: true; id: string; status: string } | { ok: false; error: string }> {
  const components: Record<string, unknown>[] = [];
  if (draft.headerText) components.push({ type: "HEADER", format: "TEXT", text: draft.headerText });
  components.push({ type: "BODY", text: draft.body, ...(draft.examples.length > 0 ? { example: { body_text: [draft.examples] } } : {}) });
  if (draft.footer) components.push({ type: "FOOTER", text: draft.footer });
  if (draft.buttons.length > 0) {
    components.push({
      type: "BUTTONS",
      buttons: draft.buttons.map((button) => (button.type === "URL" ? { type: "URL", text: button.text, url: button.url } : { type: "QUICK_REPLY", text: button.text })),
    });
  }
  const result = await graph(facebookGraph(`${wabaId}/message_templates`), {
    method: "POST",
    token,
    body: { name: draft.name, language: draft.language, category: draft.category, components },
  });
  if (!result.ok) return { ok: false, error: `A Meta recusou o modelo: ${result.error}` };
  return { ok: true, id: text(result.data.id), status: text(result.data.status).toUpperCase() || "PENDING" };
}

/** Todos os modelos da conta, em qualquer situação, para a sincronização trazer a decisão da Meta. */
export async function fetchWhatsAppTemplates(wabaId: string, token: string): Promise<{ ok: true; templates: RemoteTemplate[] } | { ok: false; error: string }> {
  const result = await graph(facebookGraph(`${wabaId}/message_templates?fields=id,name,language,status,category,components,rejected_reason&limit=200`), { method: "GET", token });
  if (!result.ok) return { ok: false, error: `A Meta não devolveu os modelos: ${result.error}` };
  const rows = Array.isArray(result.data.data) ? (result.data.data as Record<string, unknown>[]) : [];
  return {
    ok: true,
    templates: rows.map((raw) => {
      const components = Array.isArray(raw.components) ? (raw.components as Record<string, unknown>[]) : [];
      const part = (type: string) => components.find((component) => text(component.type).toUpperCase() === type);
      const header = part("HEADER");
      const rawButtons = Array.isArray(part("BUTTONS")?.buttons) ? (part("BUTTONS")?.buttons as Record<string, unknown>[]) : [];
      const reason = text(raw.rejected_reason);
      return {
        id: text(raw.id),
        name: text(raw.name),
        language: text(raw.language) || "pt_BR",
        category: text(raw.category).toUpperCase(),
        status: text(raw.status).toUpperCase(),
        rejectionReason: reason && reason !== "NONE" ? reason : null,
        headerText: text(header?.format).toUpperCase() === "TEXT" ? text(header?.text) || null : null,
        body: text(part("BODY")?.text),
        footer: text(part("FOOTER")?.text) || null,
        buttons: rawButtons
          .map((button): TemplateButton => (text(button.type).toUpperCase() === "URL" ? { type: "URL", text: text(button.text), url: text(button.url) } : { type: "QUICK_REPLY", text: text(button.text) }))
          .filter((button) => button.text),
      };
    }),
  };
}

/** Apaga o modelo na Meta, pelo nome (todas as línguas dele). */
export async function deleteWhatsAppTemplate(wabaId: string, token: string, name: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const result = await graph(facebookGraph(`${wabaId}/message_templates?name=${encodeURIComponent(name)}`), { method: "DELETE", token });
  return result.ok ? { ok: true } : { ok: false, error: `A Meta não apagou o modelo: ${result.error}` };
}

/* ---------- Webhook ---------- */

/**
 * A assinatura do webhook: `sha256=<HMAC SHA256 do corpo cru com o segredo do app>`, comparada em tempo constante.
 * Aceita mais de um segredo porque o Instagram com login do Instagram tem app próprio na Meta, com segredo próprio.
 */
export function validMetaSignature(rawBody: string, header: string | null, secrets: string[]) {
  if (!header?.startsWith("sha256=")) return false;
  const received = Buffer.from(header.slice("sha256=".length), "hex");
  return secrets.some((secret) => {
    const expected = createHmac("sha256", secret).update(rawBody).digest();
    return received.length === expected.length && timingSafeEqual(received, expected);
  });
}

export type InboundKind = "text" | "image" | "audio" | "document";

export type InboundMessage = {
  type: "message";
  channel: ChannelKind;
  /** O número (WhatsApp), a conta (Instagram) ou a página (Messenger) que recebeu: é por ele que se acha a equipe. */
  accountId: string;
  contactId: string;
  contactPhone: string | null;
  contactName: string;
  messageId: string;
  at: string;
  kind: InboundKind;
  text: string;
  attachment: InboundAttachment | null;
  replyTo: string | null;
};

export type DeliveryUpdate = { type: "status"; channel: ChannelKind; accountId: string; messageId: string; status: "sent" | "delivered" | "read" | "failed"; error: string | null };

/** O Messenger diz "leu tudo até aqui" por um instante, sem os ids das mensagens. */
export type ReadUntil = { type: "read_until"; channel: ChannelKind; accountId: string; contactId: string; until: string };

/*
 * Coexistência do WhatsApp (2026-12-09): o número segue no app WhatsApp Business do celular e na Cloud API ao mesmo
 * tempo. O que a pessoa manda pelo celular volta como eco (`smb_message_echoes`); o histórico de até 180 dias chega em
 * pedaços (`history`); os contatos do celular, em `smb_app_state_sync`. Nada disso dispara automação.
 */
export type OutboundEcho = { type: "echo"; channel: "whatsapp"; accountId: string; contactId: string; messageId: string; at: string; kind: InboundKind; text: string; attachment: InboundAttachment | null };

export type HistoryMessage = { type: "history"; channel: "whatsapp" | "instagram"; accountId: string; contactId: string; fromBusiness: boolean; messageId: string; at: string; kind: InboundKind; text: string; attachment: InboundAttachment | null };

export type ContactSync = { type: "contact_sync"; channel: "whatsapp"; accountId: string; contactId: string; name: string; removed: boolean };

/** A conta saiu: o cliente tirou o app da conta do WhatsApp Business (`account_update`) ou desinstalou a integração. */
export type AccountRemoved = { type: "account_removed"; channel: ChannelKind; accountId: string };

/**
 * O contato reagiu a uma mensagem, ou tirou a reação (2026-12-14). `messageId` é o id na Meta da mensagem que levou a
 * reação; `emoji` nulo é tirar. No WhatsApp a reação vem em `messages` com `type: "reaction"` (sem `emoji` quando é
 * tirada); no Instagram, em `messaging[].reaction` com `action` "react" ou "unreact".
 */
export type ReactionUpdate = { type: "reaction"; channel: ChannelKind; accountId: string; contactId: string; messageId: string; emoji: string | null };

export type MetaEvent = InboundMessage | DeliveryUpdate | ReadUntil | OutboundEcho | HistoryMessage | ContactSync | AccountRemoved | ReactionUpdate;

const asArray = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? (value.filter((entry) => entry && typeof entry === "object") as Record<string, unknown>[]) : []);
const record = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});

/* O instante da Meta chega em segundos (WhatsApp) ou em milissegundos (Instagram e Messenger). */
function instant(value: unknown) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return new Date().toISOString();
  return new Date(number < 1e12 ? number * 1000 : number).toISOString();
}

/** O anexo que chega: o id da mídia no WhatsApp (baixada pela Graph API com o token) ou o endereço no Instagram. */
export type InboundAttachment = { name: string; mime: string | null; mediaId?: string | null; url?: string | null };

const attachmentKind = (type: string): InboundKind => (type === "image" || type === "video" || type === "sticker" || type === "ig_reel" || type === "reel" || type === "story_mention" ? "image" : type === "audio" ? "audio" : "document");

const attachmentLabels: Record<string, string> = { image: "Imagem", video: "Vídeo", sticker: "Figurinha", audio: "Áudio", document: "Documento", file: "Arquivo", story_mention: "Menção no story", share: "Compartilhamento", ig_reel: "Reel", reel: "Reel", location: "Localização", contacts: "Contato" };

/* A localização e o contato que o contato mandou, em texto legível (2026-12-14): o nome e o endereço com o link do mapa,
   e o nome com o telefone de cada contato. Antes chegavam só como "Localização" e "Contato". */
function sharedContent(type: string, message: Record<string, unknown>) {
  if (type === "location") {
    const location = record(message.location);
    const latitude = Number(location.latitude);
    const longitude = Number(location.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return "";
    return ["📍 " + (text(location.name) || "Localização"), text(location.address), `https://maps.google.com/?q=${latitude},${longitude}`].filter(Boolean).join("\n");
  }
  if (type === "contacts") {
    return asArray(message.contacts)
      .map((contact) => {
        const name = text(record(contact.name).formatted_name) || "Contato";
        const phones = asArray(contact.phones).map((phone) => text(phone.phone)).filter(Boolean);
        return ["👤 " + name, ...phones].join("\n");
      })
      .join("\n\n");
  }
  return "";
}

/* O conteúdo de uma mensagem do WhatsApp, igual no que chega, no eco e no histórico. */
function whatsappContent(message: Record<string, unknown>) {
  const type = text(message.type);
  const media = record(message[type]);
  const isMedia = ["image", "video", "audio", "document", "sticker"].includes(type);
  const body =
    text(record(message.text).body) ||
    text(record(message.button).text) ||
    text(record(record(message.interactive).button_reply).title) ||
    text(record(record(message.interactive).list_reply).title) ||
    text(media.caption) ||
    sharedContent(type, message);
  if (!body && !isMedia && type !== "location" && type !== "contacts") return null;
  return {
    kind: isMedia ? attachmentKind(type) : ("text" as InboundKind),
    text: (body || (isMedia ? "" : (attachmentLabels[type] ?? ""))).slice(0, 4096),
    attachment: isMedia ? { name: text(media.filename) || attachmentLabels[type] || "Arquivo", mime: text(media.mime_type) || null, mediaId: text(media.id) || null } : null,
  };
}

const digitsOf = (value: string) => value.replace(/\D/g, "");

/* Os campos da coexistência e da conta. O número vem em `metadata`; sem ele, vale a conta do WhatsApp Business
   (o `id` da entrada), que a busca da equipe também aceita. */
function coexistenceEvents(field: string, value: Record<string, unknown>, accountId: string): MetaEvent[] {
  const events: MetaEvent[] = [];
  if (field === "smb_message_echoes") {
    for (const echo of asArray(value.message_echoes)) {
      const to = digitsOf(text(echo.to));
      const id = text(echo.id);
      const content = whatsappContent(echo);
      if (!to || !id || !content) continue;
      events.push({ type: "echo", channel: "whatsapp", accountId, contactId: to, messageId: id, at: instant(echo.timestamp), ...content });
    }
  }
  if (field === "history") {
    for (const chunk of asArray(value.history)) {
      for (const thread of asArray(chunk.threads)) {
        const contactId = digitsOf(text(thread.id));
        if (!contactId) continue;
        for (const message of asArray(thread.messages)) {
          const id = text(message.id);
          const content = whatsappContent(message);
          if (!id || !content) continue;
          events.push({ type: "history", channel: "whatsapp", accountId, contactId, fromBusiness: digitsOf(text(message.from)) !== contactId, messageId: id, at: instant(message.timestamp), ...content });
        }
      }
    }
  }
  if (field === "smb_app_state_sync") {
    for (const item of asArray(value.state_sync)) {
      const contact = record(item.contact);
      const phone = digitsOf(text(contact.phone_number));
      if (text(item.type) !== "contact" || !/^[0-9]{8,15}$/.test(phone)) continue;
      events.push({ type: "contact_sync", channel: "whatsapp", accountId, contactId: phone, name: (text(contact.full_name) || text(contact.first_name)).slice(0, 120), removed: text(item.action) === "remove" });
    }
  }
  if (field === "account_update" && ["PARTNER_REMOVED", "ACCOUNT_OFFBOARDED"].includes(text(value.event))) {
    events.push({ type: "account_removed", channel: "whatsapp", accountId });
  }
  return events;
}

function whatsappEvents(body: Record<string, unknown>): MetaEvent[] {
  const events: MetaEvent[] = [];
  for (const entry of asArray(body.entry)) {
    for (const change of asArray(entry.changes)) {
      const field = text(change.field);
      if (field !== "messages") {
        const value = record(change.value);
        const accountId = field === "account_update" ? text(entry.id) : text(record(value.metadata).phone_number_id) || text(entry.id);
        if (accountId) events.push(...coexistenceEvents(field, value, accountId));
        continue;
      }
      const value = record(change.value);
      const phoneNumberId = text(record(value.metadata).phone_number_id);
      if (!phoneNumberId) continue;
      const contacts = asArray(value.contacts);
      for (const message of asArray(value.messages)) {
        const from = text(message.from);
        const userId = text(message.from_user_id);
        const contactId = from || userId;
        const id = text(message.id);
        if (!contactId || !id) continue;
        if (text(message.type) === "reaction") {
          const reaction = record(message.reaction);
          const target = text(reaction.message_id);
          if (target) events.push({ type: "reaction", channel: "whatsapp", accountId: phoneNumberId, contactId, messageId: target, emoji: text(reaction.emoji) || null });
          continue;
        }
        const contact = contacts.find((entry) => (from && entry.wa_id === from) || (userId && entry.user_id === userId));
        const content = whatsappContent(message);
        if (!content) continue;
        events.push({
          type: "message",
          channel: "whatsapp",
          accountId: phoneNumberId,
          contactId,
          contactPhone: /^[0-9]{8,15}$/.test(from) ? from : null,
          contactName: text(record(contact?.profile).name).slice(0, 120),
          messageId: id,
          at: instant(message.timestamp),
          ...content,
          replyTo: text(record(message.context).id) || null,
        });
      }
      for (const status of asArray(value.statuses)) {
        const state = text(status.status);
        const id = text(status.id);
        if (!id || !["sent", "delivered", "read", "failed"].includes(state)) continue;
        const error = asArray(status.errors)[0];
        events.push({
          type: "status",
          channel: "whatsapp",
          accountId: phoneNumberId,
          messageId: id,
          status: state as DeliveryUpdate["status"],
          error: error ? (text(record(error.error_data).details) || text(error.message) || text(error.title)).slice(0, 300) || null : null,
        });
      }
    }
  }
  return events;
}

/* O nome da reação do Instagram, quando a Meta não manda o emoji junto (Graph API v12 em diante). */
const namedReactions: Record<string, string> = { love: "❤️", like: "👍", laugh: "😂", wow: "😮", sad: "😢", angry: "😡" };

/* Instagram e Messenger mandam o mesmo formato de `messaging`: muda o canal e o que é a conta. */
function messagingEvents(body: Record<string, unknown>, channel: "instagram" | "messenger"): MetaEvent[] {
  const events: MetaEvent[] = [];
  for (const entry of asArray(body.entry)) {
    const accountId = text(entry.id);
    if (!accountId) continue;
    for (const event of asArray(entry.messaging)) {
      const sender = text(record(event.sender).id);
      const message = record(event.message);
      if (event.message && message.is_echo !== true && message.is_deleted !== true && sender && sender !== accountId) {
        const mid = text(message.mid);
        const attachments = asArray(message.attachments);
        const firstType = text(attachments[0]?.type);
        const body = text(message.text) || text(record(event.postback).title);
        if (!mid || (!body && attachments.length === 0)) continue;
        events.push({
          type: "message",
          channel,
          accountId,
          contactId: sender,
          contactPhone: null,
          contactName: "",
          messageId: mid,
          at: instant(event.timestamp),
          kind: attachments.length > 0 && !body ? attachmentKind(firstType) : "text",
          text: (body || "").slice(0, 4096),
          attachment: attachments.length > 0 && !body ? { name: attachmentLabels[firstType] ?? "Anexo", mime: null, url: text(record(attachments[0]?.payload).url) || null } : null,
          replyTo: text(record(message.reply_to).mid) || null,
        });
        continue;
      }
      const reaction = record(event.reaction);
      if (event.reaction && sender && sender !== accountId) {
        const target = text(reaction.mid);
        const removed = text(reaction.action) === "unreact";
        const emoji = removed ? null : text(reaction.emoji) || namedReactions[text(reaction.reaction)] || null;
        if (target) events.push({ type: "reaction", channel, accountId, contactId: sender, messageId: target, emoji });
        continue;
      }
      const read = record(event.read);
      if (event.read && sender) {
        if (text(read.mid)) events.push({ type: "status", channel, accountId, messageId: text(read.mid), status: "read", error: null });
        else if (read.watermark) events.push({ type: "read_until", channel, accountId, contactId: sender, until: instant(read.watermark) });
        continue;
      }
      const delivery = record(event.delivery);
      for (const mid of Array.isArray(delivery.mids) ? delivery.mids : []) {
        if (text(mid)) events.push({ type: "status", channel, accountId, messageId: text(mid), status: "delivered", error: null });
      }
    }
  }
  return events;
}

/* O cliente tirou a integração no gerenciador de negócios (`business_integration_uninstall`, do objeto
   `application`): as conexões da empresa dele saem, pelo id do portfólio guardado ao conectar. */
function uninstallEvents(body: Record<string, unknown>): MetaEvent[] {
  const events: MetaEvent[] = [];
  for (const entry of asArray(body.entry)) {
    for (const change of asArray(entry.changes)) {
      if (change.field !== "business_integration_uninstall") continue;
      const value = record(change.value);
      const business = text(value.business_manager_id) || text(value.business_id);
      if (/^[0-9]{5,30}$/.test(business)) events.push({ type: "account_removed", channel: "whatsapp", accountId: `business:${business}` });
    }
  }
  return events;
}

/**
 * O que chegou num webhook da Meta: mensagens recebidas, situação de entrega das que saíram e leitura. Vale para o
 * WhatsApp (`whatsapp_business_account`), o Instagram (`instagram`) e o Messenger (`page`). O eco das próprias
 * mensagens e o que não é mensagem nem entrega ficam de fora.
 */
export function parseMetaEvents(payload: unknown): MetaEvent[] {
  const body = record(payload);
  if (body.object === "whatsapp_business_account") return whatsappEvents(body);
  if (body.object === "instagram") return messagingEvents(body, "instagram");
  if (body.object === "page") return messagingEvents(body, "messenger");
  if (body.object === "application") return uninstallEvents(body);
  return [];
}
