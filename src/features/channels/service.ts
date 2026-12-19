import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { dbMessage } from "@/lib/db/message";
import { hasMetaLogin } from "@/lib/env";
import type { Database } from "@/types/database";
import { openToken, sealToken } from "./crypto";
import {
  channelLabels,
  facebookGraph,
  graph,
  instagramGraph,
  listWhatsAppTemplates,
  reactInstagram,
  reactWhatsApp,
  sendInstagram,
  sendInstagramPayload,
  sendWhatsAppPayload,
  sendMessenger,
  sendWhatsApp,
  sendWhatsAppTemplate,
  verifyInstagram,
  verifyMessenger,
  verifyWhatsApp,
  type ChannelKind,
  type SendResult,
  type WhatsAppTemplate,
} from "./meta";
import { siteConfig } from "@/lib/metadata";
import { instagramRichMessage, pixCodeOf, pixQrUrl, richByChannel, richSummary, whatsappRichPayload, type RichMessage } from "./rich";
import { authorizeUrl, createState, discoverChannel, discoverWhatsAppSignup, refreshInstagramToken, requestWhatsAppHistory, type DiscoveredChannel, type OAuthState, type SignupHint } from "./oauth";
import type { ConnectChannelInput } from "./schemas";

/**
 * Os canais da equipe (2026-12-06; Messenger e login da Meta em 2026-12-07): o WhatsApp, o Instagram e o Messenger
 * conectados pela Meta, que a caixa de entrada e as automações usam para receber e mandar mensagens. Conectar confere
 * o token na própria Meta antes de guardar, seja o colado na tela, seja o que voltou do login; o token vai cifrado e a
 * tela nunca o lê de volta. Mandar e achar a equipe de uma mensagem que chegou rodam com a chave secreta, no servidor.
 */
export type ChannelsClient = SupabaseClient<Database>;

export type ChannelConnection = {
  channel: ChannelKind;
  externalId: string;
  displayName: string;
  connectedAt: string;
  authMethod: "manual" | "oauth";
  tokenExpiresAt: string | null;
  /** O número segue no app WhatsApp Business do celular junto com a Cloud API. */
  coexistence: boolean;
};

type ConnectionRow = { channel: ChannelKind; external_id: string; display_name: string; created_at: string; auth_method: string; token_expires_at: string | null; coexistence: boolean };

const toConnection = (row: ConnectionRow): ChannelConnection => ({
  channel: row.channel,
  externalId: row.external_id,
  displayName: row.display_name,
  connectedAt: row.created_at,
  authMethod: row.auth_method === "oauth" ? "oauth" : "manual",
  tokenExpiresAt: row.token_expires_at,
  coexistence: row.coexistence,
});

const CONNECTION_COLUMNS = "channel, external_id, display_name, created_at, auth_method, token_expires_at, coexistence";

export async function listChannels(client: ChannelsClient, organizationId: string): Promise<ChannelConnection[]> {
  const { data } = await client.from("channel_connections").select(CONNECTION_COLUMNS).eq("organization_id", organizationId);
  return (data ?? []).map(toConnection);
}

type Saved = { ok: true; connection: ChannelConnection } | { ok: false; error: string; field?: string };

/* Uma conexão por canal e equipe: a nova substitui a anterior, inclusive trocando de número, página ou conta. */
type ConnectionValues = { externalId: string; accountId: string | null; displayName: string; token: string; tokenExpiresAt: string | null; pin: string | null; authMethod: "manual" | "oauth" } & Partial<Pick<DiscoveredChannel, "metaUserId" | "businessId" | "platformType" | "coexistence" | "contactsSyncedAt">>;

async function saveConnection(client: ChannelsClient, organizationId: string, userId: string, channel: ChannelKind, values: ConnectionValues): Promise<Saved> {
  const row = {
    organization_id: organizationId,
    channel,
    external_id: values.externalId,
    account_id: values.accountId,
    display_name: values.displayName,
    token_cipher: sealToken(values.token),
    token_expires_at: values.tokenExpiresAt,
    ...(values.pin ? { pin_cipher: sealToken(values.pin) } : {}),
    auth_method: values.authMethod,
    connected_by: userId,
    /* O que identifica a conexão do lado da Meta (2026-12-09): a troca de conta limpa o que era da anterior. */
    meta_user_id: values.metaUserId ?? null,
    business_id: values.businessId ?? null,
    platform_type: values.platformType ?? null,
    coexistence: values.coexistence ?? false,
    contacts_synced_at: values.contactsSyncedAt ?? null,
    history_synced_at: null,
  };
  const { data: existing } = await client.from("channel_connections").select("id").eq("organization_id", organizationId).eq("channel", channel).maybeSingle();
  const { data, error } = existing
    ? await client.from("channel_connections").update(row).eq("id", existing.id).select(CONNECTION_COLUMNS).single()
    : await client.from("channel_connections").insert(row).select(CONNECTION_COLUMNS).single();
  if (error || !data) {
    if (error?.code === "23505") return { ok: false, error: "Esse número, página ou conta já está conectado em outra equipe.", field: "externalId" };
    return { ok: false, error: dbMessage(error, "Não deu para guardar a conexão. Tente de novo em instantes.") };
  }
  return { ok: true, connection: toConnection(data) };
}

/** Conecta com o id e o token colados na tela, conferidos na Meta antes de guardar. */
export async function connectChannel(client: ChannelsClient, organizationId: string, userId: string, input: ConnectChannelInput): Promise<Saved> {
  const checked = input.channel === "whatsapp" ? await verifyWhatsApp(input.externalId, input.token) : input.channel === "messenger" ? await verifyMessenger(input.externalId, input.token) : await verifyInstagram(input.externalId, input.token);
  if (!checked.ok) return { ok: false, error: checked.error, field: "token" };
  return saveConnection(client, organizationId, userId, input.channel, {
    externalId: input.externalId,
    accountId: input.channel === "whatsapp" ? (input.accountId ?? null) : null,
    displayName: checked.displayName,
    token: input.token,
    tokenExpiresAt: null,
    pin: null,
    authMethod: "manual",
  });
}

/** O endereço do login da Meta para conectar o canal, ou o motivo de não dar neste ambiente. */
export function startChannelOAuth(organizationId: string, userId: string, channel: ChannelKind): { ok: true; url: string } | { ok: false; error: string } {
  if (!hasMetaLogin(channel)) return { ok: false, error: `O login da Meta para o ${channelLabels[channel]} não está configurado neste ambiente.` };
  return { ok: true, url: authorizeUrl(channel, createState({ organizationId, userId, channel })) };
}

/**
 * A volta do login: troca o código, descobre o número, a página ou a conta e guarda. Roda com a chave secreta porque o
 * aplicativo volta por um navegador sem a sessão da tela; por isso confere aqui que quem pediu (assinado no `state`)
 * ainda é dono ou administrador da equipe.
 */
export async function completeChannelOAuth(admin: ChannelsClient, state: OAuthState, code: string): Promise<Saved> {
  const { data: member } = await admin.from("organization_members").select("role").eq("organization_id", state.organizationId).eq("user_id", state.userId).maybeSingle();
  if (!member || (member.role !== "owner" && member.role !== "admin")) return { ok: false, error: "Só o dono e os administradores conectam canais." };

  const discovered = await discoverChannel(state.channel, code);
  if (!discovered.ok) return discovered;
  const channel: DiscoveredChannel = discovered.channel;
  return saveConnection(admin, state.organizationId, state.userId, state.channel, { ...channel, authMethod: "oauth" });
}

/**
 * O cadastro incorporado do WhatsApp (2026-12-09): a tela manda o código do popup e as dicas do evento; aqui o servidor
 * confere quem pediu, faz a sequência da Meta e guarda. Na coexistência, o histórico do celular é pedido alguns
 * segundos depois dos contatos, depois da resposta, como a Meta orienta.
 */
export async function completeWhatsAppSignup(admin: ChannelsClient, organizationId: string, userId: string, code: string, hint: SignupHint): Promise<Saved> {
  if (!hasMetaLogin("whatsapp")) return { ok: false, error: "O cadastro do WhatsApp não está configurado neste ambiente." };
  const discovered = await discoverWhatsAppSignup(code, hint);
  if (!discovered.ok) return discovered;
  const channel = discovered.channel;
  const saved = await saveConnection(admin, organizationId, userId, "whatsapp", { ...channel, authMethod: "oauth" });
  if (saved.ok && channel.coexistence) {
    after(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      if (await requestWhatsAppHistory(channel.externalId, channel.token)) {
        await admin.from("channel_connections").update({ history_synced_at: new Date().toISOString() }).eq("organization_id", organizationId).eq("channel", "whatsapp").eq("external_id", channel.externalId);
      }
    });
  }
  return saved;
}

/* Tira a inscrição do app na Meta antes de apagar: sem isso, a conta continuaria mandando webhook para a casa. Melhor
   esforço: o token pode já não valer, e a conexão sai do mesmo jeito. */
async function unsubscribe(admin: ChannelsClient, organizationId: string, channel: ChannelKind) {
  const { data } = await admin.from("channel_connections").select("external_id, account_id, token_cipher, platform_type").eq("organization_id", organizationId).eq("channel", channel).maybeSingle();
  const token = data ? openToken(data.token_cipher) : null;
  if (!data || !token) return;
  const target = channel === "whatsapp" ? (data.account_id ? facebookGraph(`${data.account_id}/subscribed_apps`) : null) : channel === "messenger" || data.platform_type === "UNIFIED_LOGIN" ? facebookGraph(`${data.external_id}/subscribed_apps`) : null;
  if (!target) return;
  const result = await graph(target, { method: "DELETE", token });
  if (!result.ok) console.error(`inscrição do ${channelLabels[channel]} não saiu na Meta:`, result.error);
}

export async function disconnectChannel(client: ChannelsClient, admin: ChannelsClient, organizationId: string, channel: ChannelKind) {
  await unsubscribe(admin, organizationId, channel);
  const { error } = await client.from("channel_connections").delete().eq("organization_id", organizationId).eq("channel", channel);
  return error ? { ok: false as const, error: dbMessage(error, "Não deu para desconectar agora.") } : { ok: true as const };
}

/** A equipe de uma mensagem que chegou: pelo canal e pelo id externo que a Meta mandou. Chave secreta. */
export async function teamOfChannel(admin: ChannelsClient, channel: ChannelKind, externalId: string): Promise<string | null> {
  /* Sem o número no evento (histórico e ecos da coexistência), vale a conta do WhatsApp Business guardada. */
  if (channel === "whatsapp" && /^[0-9]{5,30}$/.test(externalId)) {
    const { data } = await admin.from("channel_connections").select("organization_id").eq("channel", channel).or(`external_id.eq.${externalId},account_id.eq.${externalId}`).limit(1).maybeSingle();
    return data?.organization_id ?? null;
  }
  const { data } = await admin.from("channel_connections").select("organization_id").eq("channel", channel).eq("external_id", externalId).maybeSingle();
  return data?.organization_id ?? null;
}

const DAY = 24 * 60 * 60 * 1000;

type OpenConnection = { ok: true; externalId: string; accountId: string | null; token: string; unified: boolean } | { ok: false; error: string; unconnected?: boolean };

/*
 * A conexão aberta para mandar. O token do Instagram vale 60 dias e a casa não tem relógio: cada envio renova o que
 * vence em menos de 30 dias (e já tem mais de um dia, como a Meta exige), e guarda o novo.
 */
async function openConnection(admin: ChannelsClient, organizationId: string, channel: ChannelKind): Promise<OpenConnection> {
  const label = channelLabels[channel];
  const { data, error } = await admin
    .from("channel_connections")
    .select("id, external_id, account_id, token_cipher, token_expires_at, updated_at, platform_type")
    .eq("organization_id", organizationId)
    .eq("channel", channel)
    .maybeSingle();
  if (error || !data) return { ok: false, unconnected: true, error: `O ${label} não está conectado. Conecte em Configurações, Canais.` };
  let token = openToken(data.token_cipher);
  if (!token) return { ok: false, error: `A conexão do ${label} precisa ser refeita: o token guardado não abre mais.` };
  if (data.token_expires_at && Date.parse(data.token_expires_at) < Date.now()) return { ok: false, error: `O token do ${label} venceu. Reconecte em Configurações, Canais.` };

  /* O Instagram do login unificado tem token de usuário do sistema, que não se renova por aqui. */
  const unified = data.platform_type === "UNIFIED_LOGIN";
  if (channel === "instagram" && !unified && data.token_expires_at && Date.parse(data.token_expires_at) - Date.now() < 30 * DAY && Date.now() - Date.parse(data.updated_at) > DAY) {
    const refreshed = await refreshInstagramToken(token);
    if (refreshed) {
      token = refreshed.token;
      await admin.from("channel_connections").update({ token_cipher: sealToken(refreshed.token), token_expires_at: refreshed.expiresAt }).eq("id", data.id);
    }
  }
  return { ok: true, externalId: data.external_id, accountId: data.account_id, token, unified };
}

export type ChannelSendResult = SendResult & { unconnected?: boolean };

/**
 * Manda uma mensagem pelo canal da equipe e devolve o id que a Meta deu. Sem conexão (ou com a tabela ainda não
 * criada neste ambiente), diz que o canal não está conectado, e quem chamou decide o que fazer, sem fingir que mandou.
 */
export async function sendThroughChannel(admin: ChannelsClient, organizationId: string, channel: ChannelKind, to: string, text: string, replyTo?: string | null): Promise<ChannelSendResult> {
  const connection = await openConnection(admin, organizationId, channel);
  if (!connection.ok) return connection;
  if (channel === "whatsapp") return sendWhatsApp(connection.externalId, connection.token, to, text, replyTo);
  if (channel === "instagram") return sendInstagram(connection.externalId, connection.token, to, text, replyTo, connection.unified);
  return sendMessenger(connection.externalId, connection.token, to, text);
}

/** A reação da equipe a uma mensagem do contato, pelo canal da conversa; `emoji` nulo tira. O Messenger fica de fora. */
export async function reactThroughChannel(admin: ChannelsClient, organizationId: string, channel: ChannelKind, to: string, messageId: string, emoji: string | null): Promise<SendResult> {
  if (channel === "messenger") return { ok: false, error: "O Messenger não recebe reações por aqui." };
  const connection = await openConnection(admin, organizationId, channel);
  if (!connection.ok) return connection;
  if (channel === "whatsapp") return reactWhatsApp(connection.externalId, connection.token, to, messageId, emoji);
  return reactInstagram(connection.externalId, connection.token, to, messageId, emoji, connection.unified);
}

/**
 * Uma mensagem além do texto, pelo canal da conversa. No WhatsApp, o Pix sai como pedido com Pix (`order_details`); se a
 * conta não estiver habilitada para pagamentos e a Meta recusar, ele sai como texto com o código copia e cola, e o
 * resultado diz isso em `fallback`.
 */
export async function richThroughChannel(admin: ChannelsClient, organizationId: string, channel: ChannelKind, to: string, rich: RichMessage, reference: string): Promise<SendResult & { fallback?: boolean; qr?: { ok: boolean; error?: string } }> {
  if (!richByChannel[channel].includes(rich.type)) return { ok: false, error: `O ${channelLabels[channel]} não manda esse tipo de mensagem.` };
  const connection = await openConnection(admin, organizationId, channel);
  if (!connection.ok) return connection;

  let sent: SendResult & { fallback?: boolean };
  if (channel === "whatsapp") {
    /* O Pix gerado pela conta de recebimento não tem chave para o pedido do WhatsApp: sai direto como texto. */
    const keyless = rich.type === "pix" && !rich.key.trim();
    sent = keyless ? { ok: false, error: "" } : await sendWhatsAppPayload(connection.externalId, connection.token, to, whatsappRichPayload(rich, reference));
    if (!sent.ok && rich.type === "pix" && !sent.expired) {
      const summary = richSummary(rich, reference);
      const text = await sendWhatsApp(connection.externalId, connection.token, to, `${summary.text}\n\n${summary.footer ?? ""}`.trim());
      if (text.ok) sent = { ...text, fallback: !keyless };
      else if (keyless) sent = text;
    }
  } else {
    sent = await sendInstagramPayload(connection.externalId, connection.token, to, instagramRichMessage(rich, reference), connection.unified);
  }
  if (!sent.ok || rich.type !== "pix") return sent;

  /* O QR Code vai logo depois do Pix, como imagem (2026-12-14, a pedido: "precisa enviar o QR junto com o Pix"): a Meta
     busca o PNG na rota pública do Specular, desenhado do mesmo código copia e cola. */
  const qrUrl = pixQrUrl(siteConfig.url, pixCodeOf(rich, reference));
  const qr =
    channel === "whatsapp"
      ? await sendWhatsAppPayload(connection.externalId, connection.token, to, { type: "image", image: { link: qrUrl, caption: "QR Code do Pix: aponte a câmera do app do banco" } })
      : await sendInstagramPayload(connection.externalId, connection.token, to, { attachment: { type: "image", payload: { url: qrUrl } } }, connection.unified);
  return { ...sent, qr: qr.ok ? { ok: true } : { ok: false, error: qr.error } };
}

/** Um modelo aprovado pelo WhatsApp da equipe. */
export async function sendTemplateThroughChannel(admin: ChannelsClient, organizationId: string, to: string, template: { name: string; language: string; values: string[] }): Promise<ChannelSendResult> {
  const connection = await openConnection(admin, organizationId, "whatsapp");
  if (!connection.ok) return connection;
  return sendWhatsAppTemplate(connection.externalId, connection.token, to, template.name, template.language, template.values);
}

/** Os modelos aprovados do WhatsApp da equipe; vazio sem conexão ou sem a conta do WhatsApp Business guardada. */
export async function whatsappTemplatesOf(admin: ChannelsClient, organizationId: string): Promise<WhatsAppTemplate[]> {
  const connection = await openConnection(admin, organizationId, "whatsapp");
  if (!connection.ok || !connection.accountId) return [];
  return listWhatsAppTemplates(connection.accountId, connection.token);
}

type WabaAccess = { ok: true; wabaId: string; token: string } | { ok: false; error: string };

/** A conta do WhatsApp Business da equipe e o token, para os modelos (2026-12-09). */
export async function whatsappBusinessAccess(admin: ChannelsClient, organizationId: string): Promise<WabaAccess> {
  const connection = await openConnection(admin, organizationId, "whatsapp");
  if (!connection.ok) return { ok: false, error: connection.error };
  if (!connection.accountId) return { ok: false, error: "A conexão do WhatsApp não guardou a conta do WhatsApp Business. Reconecte em Configurações, Canais." };
  return { ok: true, wabaId: connection.accountId, token: connection.token };
}

export type InstagramAccess = { ok: true; accountId: string; token: string; unified: boolean } | { ok: false; error: string; unconnected?: boolean };

/** A conta do Instagram da equipe e o token, para os comentários, as lives e as menções (2026-12-13). */
export async function instagramAccess(admin: ChannelsClient, organizationId: string): Promise<InstagramAccess> {
  const connection = await openConnection(admin, organizationId, "instagram");
  if (!connection.ok) return connection;
  return { ok: true, accountId: connection.externalId, token: connection.token, unified: connection.unified };
}

/**
 * O nome e o @ de quem escreveu no Instagram ou no Messenger, que o webhook não manda. Melhor esforço: a Meta só
 * responde para quem já conversou com a conta, e sem resposta a conversa segue com o id.
 */
export async function contactProfileOf(admin: ChannelsClient, organizationId: string, channel: "instagram" | "messenger", contactId: string): Promise<{ name: string; username: string | null }> {
  const connection = await openConnection(admin, organizationId, channel);
  if (!connection.ok || !/^[0-9]{5,40}$/.test(contactId)) return { name: "", username: null };
  if (channel === "instagram") {
    const result = await graph((connection.unified ? facebookGraph : instagramGraph)(`${contactId}?fields=name,username`), { method: "GET", token: connection.token });
    if (!result.ok) return { name: "", username: null };
    const username = typeof result.data.username === "string" ? result.data.username.slice(0, 60) : null;
    return { name: (typeof result.data.name === "string" ? result.data.name : "").slice(0, 120), username };
  }
  const result = await graph(facebookGraph(`${contactId}?fields=first_name,last_name`), { method: "GET", token: connection.token });
  if (!result.ok) return { name: "", username: null };
  const name = [result.data.first_name, result.data.last_name].filter((part) => typeof part === "string" && part).join(" ");
  return { name: name.slice(0, 120), username: null };
}

/**
 * Baixa a mídia de uma mensagem pela conexão da equipe (2026-12-18). WhatsApp: `GET /{media-id}` devolve um endereço
 * que só abre com o token. Instagram: o endereço veio na mensagem e abre sem token, mas passa por aqui para a tela
 * não depender de domínio de fora. Teto de 20 MB.
 */
export async function fetchChannelMedia(admin: ChannelsClient, organizationId: string, channel: ChannelKind, mediaId: string | null, url: string | null): Promise<{ ok: true; body: ArrayBuffer; type: string } | { ok: false }> {
  try {
    let source = url;
    let headers: Record<string, string> = {};
    if (mediaId) {
      const connection = await openConnection(admin, organizationId, channel);
      if (!connection.ok) return { ok: false };
      const info = await graph(facebookGraph(mediaId), { method: "GET", token: connection.token });
      if (!info.ok) return { ok: false };
      source = typeof info.data.url === "string" ? info.data.url : null;
      headers = { Authorization: `Bearer ${connection.token}` };
    }
    if (!source || !/^https:\/\//.test(source)) return { ok: false };
    const response = await fetch(source, { headers, signal: AbortSignal.timeout(15_000), cache: "no-store" });
    if (!response.ok) return { ok: false };
    const size = Number(response.headers.get("content-length") ?? 0);
    if (size > 20 * 1024 * 1024) return { ok: false };
    return { ok: true, body: await response.arrayBuffer(), type: response.headers.get("content-type") ?? "" };
  } catch {
    return { ok: false };
  }
}

/** Uma mensagem direta do Instagram lida pela API, no formato que a caixa grava. */
export type InstagramDirectMessage = { accountId: string; contactId: string; fromBusiness: boolean; messageId: string; at: string; kind: "text" | "image" | "audio" | "document"; text: string; attachment: { name: string; mime: string | null; url?: string | null } | null };

const DIRECT_FIELDS = "id,updated_time,participants,messages.limit(25){id,created_time,from,to,message,attachments}";

/**
 * As conversas diretas do Instagram pela API (2026-12-18): o login unificado lê em `graph.facebook.com/{conta}`, e o
 * login do Instagram em `graph.instagram.com/me`; o caminho que responder vale. Cada busca grava no log a inscrição da
 * conta no app (`subscribed_apps`) e o que veio, para saber se a Meta deveria estar mandando o aviso das DMs.
 */
export async function fetchInstagramDirect(admin: ChannelsClient, organizationId: string): Promise<{ ok: true; data: InstagramDirectMessage[] } | { ok: false; error: string }> {
  const connection = await openConnection(admin, organizationId, "instagram");
  if (!connection.ok) return { ok: false, error: connection.error };
  const account = connection.externalId;
  const base = connection.unified ? facebookGraph : instagramGraph;

  const subscribed = await graph(base(connection.unified ? `${account}/subscribed_apps` : "me/subscribed_apps"), { method: "GET", token: connection.token });
  const paths = connection.unified
    ? [facebookGraph(`${account}/conversations?platform=instagram&fields=${DIRECT_FIELDS}&limit=25`), instagramGraph(`${account}/conversations?platform=instagram&fields=${DIRECT_FIELDS}&limit=25`)]
    : [instagramGraph(`me/conversations?platform=instagram&fields=${DIRECT_FIELDS}&limit=25`)];

  let listed: Awaited<ReturnType<typeof graph>> | null = null;
  let used = "";
  for (const path of paths) {
    listed = await graph(path, { method: "GET", token: connection.token });
    used = path.split("?")[0];
    if (listed.ok) break;
  }
  const record = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
  const list = (value: unknown) => (Array.isArray(value) ? value.map(record) : []);
  const conversations = listed?.ok ? list(listed.data.data) : [];

  const messages: InstagramDirectMessage[] = [];
  for (const conversation of conversations) {
    const people = list(record(conversation.participants).data).map((person) => String(person.id ?? ""));
    const contact = people.find((id) => id && id !== account) ?? "";
    for (const message of list(record(conversation.messages).data)) {
      const from = String(record(message.from).id ?? "");
      const id = String(message.id ?? "");
      if (!id || !from) continue;
      const fromBusiness = from === account || (contact !== "" && from !== contact);
      const contactId = fromBusiness ? String(list(record(message.to).data)[0]?.id ?? contact) : from;
      if (!contactId) continue;
      const files = list(record(message.attachments).data);
      const file = files[0];
      const image = file ? String(record(file.image_data).url ?? "") : "";
      const body = String(message.message ?? "");
      if (!body && !file) continue;
      messages.push({
        accountId: account,
        contactId,
        fromBusiness,
        messageId: id,
        at: new Date(String(message.created_time ?? Date.now())).toISOString(),
        kind: !body && image ? "image" : !body && file ? "document" : "text",
        text: body.slice(0, 4096),
        attachment: !body && file ? { name: image ? "Imagem" : String(file.name ?? "Anexo"), mime: String(file.mime_type ?? "") || null, url: image || String(file.file_url ?? "") || null } : null,
      });
    }
  }

  console.info(
    "instagram pela API:",
    JSON.stringify({
      conta: account,
      login: connection.unified ? "unificado" : "instagram",
      inscricao: subscribed.ok ? subscribed.data : subscribed.error,
      caminho: used,
      conversas: conversations.length,
      mensagens: messages.length,
      erro: listed && !listed.ok ? listed.error : null,
    }),
  );
  if (listed && !listed.ok) return { ok: false, error: `A Meta não deixou ler as conversas: ${listed.error}` };
  return { ok: true, data: messages };
}
