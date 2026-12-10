import { after } from "next/server";
import { dispatchAutomationEvent } from "@/features/automations/service";
import { parseMetaEvents, readMetaPayload, validMetaSignature } from "@/features/channels/meta";
import { recordMetaEvents } from "@/features/inbox/service";
import { env, hasMeta } from "@/lib/env";
import { payloadTooLargeResponse, readTextWithLimit } from "@/lib/security/payload";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/server";
import { timingSafeEqual } from "node:crypto";

const sameToken = (received: string | null, expected: string) => {
  const a = Buffer.from(received ?? "");
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

/**
 * O webhook da Meta para WhatsApp, Instagram e Messenger (2026-12-06; caixa de entrada e Messenger em 2026-12-07). O
 * GET é a verificação do painel da Meta: devolve o `hub.challenge` quando o token de verificação confere. O POST traz
 * mensagens, entregas e leituras: a assinatura `X-Hub-Signature-256` é conferida antes de ler qualquer coisa (com o
 * segredo do app da Meta e, quando existe, o do app do Instagram), a resposta sai na hora (a Meta reenvia o que
 * demora) e, depois dela, tudo vai para a caixa de entrada da equipe dona do número, da conta ou da página, e cada
 * mensagem nova de WhatsApp ou Instagram dispara as automações ativas.
 */
export async function GET(request: Request) {
  if (!hasMeta()) return new Response("Meta não configurada", { status: 503 });
  const params = new URL(request.url).searchParams;
  if (params.get("hub.mode") === "subscribe" && sameToken(params.get("hub.verify_token"), env.meta().META_VERIFY_TOKEN)) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Não autorizado", { status: 403 });
}

export async function POST(request: Request) {
  if (!hasMeta()) return new Response("Meta não configurada", { status: 503 });

  let raw: string;
  try {
    raw = await readTextWithLimit(request);
  } catch {
    return payloadTooLargeResponse();
  }
  /* A assinatura vem antes do teto de chamadas (2026-12-09): o teto barra só quem chama sem assinar, e um pico
     legítimo da Meta nunca leva 429 e reentrega em dobro. */
  const secrets = [env.meta().META_APP_SECRET, env.metaLogin().META_INSTAGRAM_APP_SECRET].filter((secret): secret is string => Boolean(secret));
  if (!validMetaSignature(raw, request.headers.get("x-hub-signature-256"), secrets)) {
    const limit = await checkRateLimit("metaWebhook", clientIp(request.headers), crypto.randomUUID());
    return new Response(limit.allowed ? "Assinatura inválida" : "Chamadas demais", { status: limit.allowed ? 401 : 429 });
  }

  let payload: unknown;
  try {
    payload = readMetaPayload(raw);
  } catch {
    return new Response("JSON inválido", { status: 400 });
  }

  const events = parseMetaEvents(payload);
  if (events.length > 0) {
    after(async () => {
      const admin = createAdminClient();
      const fresh = await recordMetaEvents(admin, events).catch((error: unknown) => {
        console.error("caixa de entrada da Meta falhou:", error);
        return [];
      });
      for (const message of fresh) {
        /* Conversa com uma pessoa da equipe: a automação não responde por cima dela. */
        if (message.channel === "messenger" || !message.text || message.handedOff) continue;
        await dispatchAutomationEvent(message.organizationId, message.channel === "whatsapp" ? "whatsapp_message" : "instagram_message", {
          mensagem: { texto: message.text, de: message.contactPhone ?? message.contactId, nome: message.contactName, canal: message.channel },
        }).catch((error: unknown) => console.error("automação de mensagem falhou:", error));
      }
    });
  }

  return new Response("OK", { status: 200 });
}
