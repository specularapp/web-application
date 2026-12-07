import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/*
 * A conversa com a Meta (2026-12-06): o WhatsApp pela WhatsApp Cloud API (`graph.facebook.com`) e o Instagram pela
 * API do Instagram com login do Instagram (`graph.instagram.com`). Os dois endereços são fixos e da Meta, então a
 * chamada vai por `fetch` com teto de tempo, sem passar pelo filtro de endereço digitado. Nada daqui grava: quem
 * guarda a conexão é o serviço.
 */

const GRAPH_VERSION = "v21.0";
const TIMEOUT_MS = 10_000;

export type ChannelKind = "whatsapp" | "instagram";

type GraphResult = { ok: true; data: Record<string, unknown> } | { ok: false; error: string; status: number };

async function graph(url: string, init: { method: "GET" | "POST"; token: string; body?: unknown }): Promise<GraphResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: init.method,
      headers: { Authorization: `Bearer ${init.token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
      cache: "no-store",
    });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const error = (data.error as { message?: string } | undefined)?.message ?? `A Meta respondeu ${response.status}.`;
      return { ok: false, error: error.slice(0, 300), status: response.status };
    }
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: error instanceof Error && error.name === "AbortError" ? "A Meta não respondeu em 10 segundos." : "Não deu para falar com a Meta.", status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

/** Confere o número e o token do WhatsApp, devolvendo o número com o nome verificado para a tela mostrar. */
export async function verifyWhatsApp(phoneNumberId: string, token: string) {
  const result = await graph(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}?fields=display_phone_number,verified_name`, { method: "GET", token });
  if (!result.ok) return { ok: false as const, error: result.status === 401 || result.status === 190 ? "O token não vale ou expirou." : result.error };
  const phone = String(result.data.display_phone_number ?? "");
  const name = String(result.data.verified_name ?? "");
  return { ok: true as const, displayName: [phone, name].filter(Boolean).join(" · ").slice(0, 120) || phoneNumberId };
}

/** Confere a conta e o token do Instagram: o token tem de ser da mesma conta informada. */
export async function verifyInstagram(accountId: string, token: string) {
  const result = await graph(`https://graph.instagram.com/${GRAPH_VERSION}/me?fields=user_id,username`, { method: "GET", token });
  if (!result.ok) return { ok: false as const, error: result.status === 401 ? "O token não vale ou expirou." : result.error };
  const userId = String(result.data.user_id ?? result.data.id ?? "");
  if (userId && userId !== accountId) return { ok: false as const, error: "Esse token é de outra conta do Instagram." };
  return { ok: true as const, displayName: result.data.username ? `@${String(result.data.username)}` : accountId };
}

/** Uma mensagem de texto pelo WhatsApp. O número vai só com dígitos, com o DDI; sem DDI, entra o do Brasil. */
export async function sendWhatsApp(phoneNumberId: string, token: string, to: string, text: string) {
  const digits = to.replace(/\D/g, "");
  const number = digits.length <= 11 ? `55${digits}` : digits;
  const result = await graph(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`, {
    method: "POST",
    token,
    body: { messaging_product: "whatsapp", recipient_type: "individual", to: number, type: "text", text: { preview_url: false, body: text } },
  });
  return result.ok ? { ok: true as const } : { ok: false as const, error: `O WhatsApp recusou: ${result.error}` };
}

/** Uma resposta no direct do Instagram, para quem escreveu (o id da conversa vem do webhook). */
export async function sendInstagram(accountId: string, token: string, to: string, text: string) {
  const result = await graph(`https://graph.instagram.com/${GRAPH_VERSION}/${accountId}/messages`, {
    method: "POST",
    token,
    body: { recipient: { id: to }, message: { text } },
  });
  return result.ok ? { ok: true as const } : { ok: false as const, error: `O Instagram recusou: ${result.error}` };
}

/** A assinatura do webhook: `sha256=<HMAC do corpo cru com o segredo do app>`, comparada em tempo constante. */
export function validMetaSignature(rawBody: string, header: string | null, appSecret: string) {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody).digest();
  const received = Buffer.from(header.slice("sha256=".length), "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export type IncomingMessage = { channel: ChannelKind; externalId: string; from: string; name: string; text: string };

const asArray = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? (value.filter((entry) => entry && typeof entry === "object") as Record<string, unknown>[]) : []);

/**
 * As mensagens de texto que chegaram num webhook da Meta, do WhatsApp (`whatsapp_business_account`) ou do
 * Instagram (`instagram`). O resto (status de entrega, eco das próprias mensagens, mídia sem texto) fica de fora.
 */
export function parseMetaWebhook(payload: unknown): IncomingMessage[] {
  if (!payload || typeof payload !== "object") return [];
  const body = payload as Record<string, unknown>;
  const messages: IncomingMessage[] = [];

  if (body.object === "whatsapp_business_account") {
    for (const entry of asArray(body.entry)) {
      for (const change of asArray(entry.changes)) {
        const value = (change.value ?? {}) as Record<string, unknown>;
        const phoneNumberId = String((value.metadata as { phone_number_id?: unknown } | undefined)?.phone_number_id ?? "");
        const contacts = asArray(value.contacts);
        for (const message of asArray(value.messages)) {
          const text = String((message.text as { body?: unknown } | undefined)?.body ?? (message.button as { text?: unknown } | undefined)?.text ?? "").trim();
          if (!phoneNumberId || !text) continue;
          const from = String(message.from ?? "");
          const contact = contacts.find((entry) => entry.wa_id === from);
          const name = String((contact?.profile as { name?: unknown } | undefined)?.name ?? "");
          messages.push({ channel: "whatsapp", externalId: phoneNumberId, from, name, text: text.slice(0, 4000) });
        }
      }
    }
  }

  if (body.object === "instagram") {
    for (const entry of asArray(body.entry)) {
      const accountId = String(entry.id ?? "");
      for (const event of asArray(entry.messaging)) {
        const message = (event.message ?? {}) as Record<string, unknown>;
        if (message.is_echo === true) continue;
        const text = String(message.text ?? "").trim();
        const from = String((event.sender as { id?: unknown } | undefined)?.id ?? "");
        if (!accountId || !from || !text || from === accountId) continue;
        messages.push({ channel: "instagram", externalId: accountId, from, name: "", text: text.slice(0, 4000) });
      }
    }
  }

  return messages;
}
