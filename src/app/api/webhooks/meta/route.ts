import { after } from "next/server";
import { dispatchAutomationEvent } from "@/features/automations/service";
import { parseMetaWebhook, validMetaSignature } from "@/features/channels/meta";
import { teamOfChannel } from "@/features/channels/service";
import { env, hasMeta } from "@/lib/env";
import { payloadTooLargeResponse, readTextWithLimit } from "@/lib/security/payload";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/server";

/**
 * O webhook da Meta para WhatsApp e Instagram (2026-12-06). O GET é a verificação do painel da Meta: devolve o
 * `hub.challenge` quando o token de verificação confere. O POST traz as mensagens: a assinatura `X-Hub-Signature-256`
 * é conferida com o segredo do app antes de ler qualquer coisa, a resposta sai na hora (a Meta reenvia o que demora)
 * e, depois dela, cada mensagem de texto acha a equipe pelo número ou pela conta e dispara as automações ativas.
 */
export async function GET(request: Request) {
  if (!hasMeta()) return new Response("Meta não configurada", { status: 503 });
  const params = new URL(request.url).searchParams;
  if (params.get("hub.mode") === "subscribe" && params.get("hub.verify_token") === env.meta().META_VERIFY_TOKEN) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Não autorizado", { status: 403 });
}

export async function POST(request: Request) {
  if (!hasMeta()) return new Response("Meta não configurada", { status: 503 });

  const limit = await checkRateLimit("metaWebhook", clientIp(request.headers), crypto.randomUUID());
  if (!limit.allowed) return new Response("Chamadas demais", { status: 429 });

  let raw: string;
  try {
    raw = await readTextWithLimit(request);
  } catch {
    return payloadTooLargeResponse();
  }
  if (!validMetaSignature(raw, request.headers.get("x-hub-signature-256"), env.meta().META_APP_SECRET)) return new Response("Assinatura inválida", { status: 401 });

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("JSON inválido", { status: 400 });
  }

  const messages = parseMetaWebhook(payload);
  if (messages.length > 0) {
    after(async () => {
      const admin = createAdminClient();
      for (const message of messages) {
        const organizationId = await teamOfChannel(admin, message.channel, message.externalId);
        if (!organizationId) continue;
        await dispatchAutomationEvent(organizationId, message.channel === "whatsapp" ? "whatsapp_message" : "instagram_message", {
          mensagem: { texto: message.text, de: message.from, nome: message.name, canal: message.channel },
        }).catch((error: unknown) => console.error("automação de mensagem falhou:", error));
      }
    });
  }

  return new Response("OK", { status: 200 });
}
