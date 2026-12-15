import "server-only";
import { after } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { dispatchAutomationEvent } from "@/features/automations/service";
import { recordMetaEvents } from "@/features/inbox/service";
import { parseInstagramActivity, type InstagramActivity } from "@/features/instagram/activity";
import { firstDelivery, mentionDetails } from "@/features/instagram/service";
import { env } from "@/lib/env";
import { payloadTooLargeResponse, readTextWithLimit } from "@/lib/security/payload";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/server";
import { handleDataDeletion, handleDeauthorize, parseSignedRequest, type SignedRequest } from "./compliance";
import { parseMetaEvents, readMetaPayload, validMetaSignature } from "./meta";
import { teamOfChannel } from "./service";

/*
 * As rotas do app próprio do Instagram (2026-12-13, a pedido: "vai ser um app separado, com endereços próprios. Não
 * altere nada do WhatsApp, que está em análise"). O webhook, a desautorização e a exclusão de dados do Instagram
 * ganham endereços deles e só aceitam o que foi assinado com o segredo do app do Instagram
 * (`META_INSTAGRAM_APP_SECRET`). O que acontece depois da conferência é o mesmo das rotas da Meta: as mensagens vão
 * para a caixa de entrada e disparam as automações; a conformidade apaga a conexão e as conversas. Só aqui chegam
 * também os comentários, os comentários de live e as menções, que disparam as automações deles.
 *
 * As rotas de sempre (`/api/webhooks/meta`, `/api/meta/desautorizar` e `/api/meta/exclusao-de-dados`) não foram
 * tocadas, e por isso o trecho que entrega as mensagens está repetido aqui em vez de ser dividido com elas. Quando
 * a análise do WhatsApp terminar, as duas podem passar a chamar a mesma função.
 */

const sameToken = (received: string | null, expected: string) => {
  const a = Buffer.from(received ?? "");
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

/** A verificação do painel da Meta: devolve o `hub.challenge` quando o token de verificação do Instagram confere. */
export async function instagramWebhookVerify(request: Request) {
  const token = env.metaLogin().META_INSTAGRAM_VERIFY_TOKEN;
  if (!token) return new Response("Instagram não configurado", { status: 503 });
  const params = new URL(request.url).searchParams;
  if (params.get("hub.mode") === "subscribe" && sameToken(params.get("hub.verify_token"), token)) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Não autorizado", { status: 403 });
}

/**
 * A chegada do webhook do Instagram: a assinatura `X-Hub-Signature-256` é conferida com o segredo do app do Instagram
 * antes de ler qualquer coisa, a resposta sai na hora (a Meta reenvia o que demora) e, depois dela, cada mensagem vai
 * para a caixa de entrada da equipe dona da conta e dispara as automações ativas.
 */
export async function instagramWebhookReceive(request: Request) {
  const secret = env.metaLogin().META_INSTAGRAM_APP_SECRET;
  if (!secret) return new Response("Instagram não configurado", { status: 503 });

  let raw: string;
  try {
    raw = await readTextWithLimit(request);
  } catch {
    return payloadTooLargeResponse();
  }
  /* A assinatura vem antes do teto de chamadas: o teto barra só quem chama sem assinar. */
  if (!validMetaSignature(raw, request.headers.get("x-hub-signature-256"), [secret])) {
    const limit = await checkRateLimit("metaWebhook", clientIp(request.headers), crypto.randomUUID());
    return new Response(limit.allowed ? "Assinatura inválida" : "Chamadas demais", { status: limit.allowed ? 401 : 429 });
  }

  let payload: unknown;
  try {
    payload = readMetaPayload(raw);
  } catch {
    return new Response("JSON inválido", { status: 400 });
  }

  /* Este endereço é só do Instagram: o que não for dele é recebido e ignorado. */
  const events = parseMetaEvents(payload).filter((event) => !("channel" in event) || event.channel === "instagram");
  const activity = parseInstagramActivity(payload);
  const summary = { ...webhookSummary(payload, events), activity: activity.length };
  if (events.length > 0 || activity.length > 0) {
    after(async () => {
      const admin = createAdminClient();
      await reportUnknownAccounts(admin, summary);
      await deliverActivity(admin, activity).catch((error: unknown) => console.error("comentários do Instagram falharam:", error));
      if (events.length === 0) return;
      const fresh = await recordMetaEvents(admin, events).catch((error: unknown) => {
        console.error("caixa de entrada do Instagram falhou:", error);
        return [];
      });
      for (const message of fresh) {
        /* Conversa com uma pessoa da equipe: a automação não responde por cima dela. */
        if (message.channel !== "instagram" || !message.text || message.handedOff) continue;
        await dispatchAutomationEvent(message.organizationId, "instagram_message", {
          mensagem: { texto: message.text, de: message.contactPhone ?? message.contactId, nome: message.contactName, canal: message.channel },
        }).catch((error: unknown) => console.error("automação de mensagem falhou:", error));
      }
    });
  }

  /* O resumo de cada entrega, sem o texto de ninguém: só o tipo, as contas e o que foi entendido. É por ele que se acha
     no log da Vercel por que uma mensagem não entrou na caixa (2026-12-14, na homologação do Instagram). */
  console.info("webhook do Instagram:", JSON.stringify(summary));
  return new Response("OK", { status: 200 });
}

type WebhookSummary = { object: string; accounts: string[]; fields: string[]; events: string[]; activity: number };

/* O que chegou, em poucas palavras: o objeto, as contas (`entry.id`), os campos e os eventos entendidos. */
function webhookSummary(payload: unknown, events: { type: string }[]): WebhookSummary {
  const body = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const entries = Array.isArray(body.entry) ? (body.entry as Record<string, unknown>[]) : [];
  const fields = new Set<string>();
  for (const entry of entries) {
    for (const item of Array.isArray(entry.messaging) ? (entry.messaging as Record<string, unknown>[]) : []) {
      for (const key of Object.keys(item)) if (!["sender", "recipient", "timestamp"].includes(key)) fields.add(`messaging.${key}`);
    }
    for (const change of Array.isArray(entry.changes) ? (entry.changes as Record<string, unknown>[]) : []) fields.add(`changes.${String(change.field)}`);
  }
  return {
    object: String(body.object ?? ""),
    accounts: [...new Set(entries.map((entry) => String(entry.id ?? "")))].slice(0, 5),
    fields: [...fields].slice(0, 10),
    events: events.map((event) => event.type).slice(0, 10),
    activity: 0,
  };
}

/* A conta do evento sem conexão no Specular: o evento é descartado, e o log diz qual conta veio, para comparar com a
   conectada (o "0" é o teste do painel da Meta). */
async function reportUnknownAccounts(admin: ReturnType<typeof createAdminClient>, summary: WebhookSummary) {
  for (const account of summary.accounts) {
    if (!account || (await teamOfChannel(admin, "instagram", account))) continue;
    console.warn(`webhook do Instagram: a conta ${account} não está conectada em nenhuma equipe; o evento foi ignorado.`);
  }
}

/**
 * Os comentários, os comentários de live e as menções: cada um dispara as automações ativas da equipe dona da conta,
 * com o texto em `{{mensagem.texto}}` (é por ele que o gatilho filtra a palavra) e o comentário em `{{comentario}}`.
 * O que a própria conta escreve fica de fora, senão a resposta da automação dispararia a automação de novo, e cada
 * entrega só vale uma vez, porque a Meta reenvia o que demora.
 */
async function deliverActivity(admin: ReturnType<typeof createAdminClient>, activity: InstagramActivity[]) {
  for (const event of activity) {
    if (event.type === "comment" && (!event.fromId || event.fromId === event.accountId)) continue;
    const organizationId = await teamOfChannel(admin, "instagram", event.accountId);
    if (!organizationId) continue;

    if (event.type === "comment") {
      if (!(await firstDelivery("comentario", event.commentId))) continue;
      await dispatchAutomationEvent(organizationId, event.live ? "instagram_live_comment" : "instagram_comment", {
        mensagem: { texto: event.text, de: event.fromId, nome: event.username, canal: "instagram_comentario" },
        comentario: { id: event.commentId, texto: event.text, usuario: event.username, midia: event.mediaId, ao_vivo: event.live, em: event.at },
      }).catch((error: unknown) => console.error("automação de comentário falhou:", error));
      continue;
    }

    if (!(await firstDelivery("mencao", event.commentId ?? event.mediaId))) continue;
    const details = await mentionDetails(admin, organizationId, event.mediaId, event.commentId);
    await dispatchAutomationEvent(organizationId, "instagram_mention", {
      mensagem: { texto: details.text, de: "", nome: details.username, canal: "instagram_comentario" },
      comentario: { id: event.commentId ?? "", texto: details.text, usuario: details.username, midia: event.mediaId, ao_vivo: false, em: event.at },
    }).catch((error: unknown) => console.error("automação de menção falhou:", error));
  }
}

const signedRequestSchema = z.string().min(10).max(4000);

/** Lê o `signed_request` e só aceita o que o app do Instagram assinou. Devolve a resposta de erro pronta quando não serve. */
async function readInstagramSignedRequest(request: Request): Promise<{ ok: true; signed: SignedRequest } | { ok: false; response: Response }> {
  if (!env.metaLogin().META_INSTAGRAM_APP_SECRET) return { ok: false, response: new Response("Instagram não configurado", { status: 503 }) };
  const limit = await checkRateLimit("metaWebhook", clientIp(request.headers), crypto.randomUUID());
  if (!limit.allowed) return { ok: false, response: new Response("Chamadas demais", { status: 429 }) };

  let raw: string;
  try {
    raw = await readTextWithLimit(request, 16 * 1024);
  } catch {
    return { ok: false, response: payloadTooLargeResponse() };
  }
  const field = signedRequestSchema.safeParse(new URLSearchParams(raw).get("signed_request"));
  const signed = field.success ? parseSignedRequest(field.data) : null;
  if (!signed || signed.app !== "instagram") return { ok: false, response: new Response("Pedido inválido", { status: 400 }) };
  return { ok: true, signed };
}

/** O aviso de desautorização do app do Instagram: a pessoa removeu o app e a conexão sai na hora. */
export async function instagramDeauthorizeRoute(request: Request) {
  const read = await readInstagramSignedRequest(request);
  if (!read.ok) return read.response;
  const removed = await handleDeauthorize(createAdminClient(), read.signed);
  return Response.json({ ok: true, removed });
}

/** O pedido de exclusão de dados do app do Instagram: a Meta espera `{ url, confirmation_code }` em JSON. */
export async function instagramDataDeletionRoute(request: Request) {
  const read = await readInstagramSignedRequest(request);
  if (!read.ok) return read.response;
  return Response.json(await handleDataDeletion(createAdminClient(), read.signed));
}
