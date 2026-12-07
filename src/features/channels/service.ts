import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dbMessage } from "@/lib/db/message";
import type { Database } from "@/types/database";
import { openToken, sealToken } from "./crypto";
import { sendInstagram, sendWhatsApp, verifyInstagram, verifyWhatsApp, type ChannelKind } from "./meta";
import type { ConnectChannelInput } from "./schemas";

/**
 * Os canais da equipe (2026-12-06): o WhatsApp e o Instagram conectados pela Meta, que as automações usam para
 * receber e mandar mensagens. Conectar confere o token na própria Meta antes de guardar; o token vai cifrado e a tela
 * nunca o lê de volta. Mandar e achar a equipe de uma mensagem que chegou rodam com a chave secreta, no servidor.
 */
export type ChannelsClient = SupabaseClient<Database>;

export type ChannelConnection = { channel: ChannelKind; externalId: string; displayName: string; connectedAt: string };

export async function listChannels(client: ChannelsClient, organizationId: string): Promise<ChannelConnection[]> {
  const { data } = await client.from("channel_connections").select("channel, external_id, display_name, created_at").eq("organization_id", organizationId);
  return (data ?? []).map((row) => ({ channel: row.channel, externalId: row.external_id, displayName: row.display_name, connectedAt: row.created_at }));
}

export async function connectChannel(
  client: ChannelsClient,
  organizationId: string,
  userId: string,
  input: ConnectChannelInput,
): Promise<{ ok: true; connection: ChannelConnection } | { ok: false; error: string; field?: string }> {
  const checked = input.channel === "whatsapp" ? await verifyWhatsApp(input.externalId, input.token) : await verifyInstagram(input.externalId, input.token);
  if (!checked.ok) return { ok: false, error: checked.error, field: "token" };

  const values = { organization_id: organizationId, channel: input.channel, external_id: input.externalId, display_name: checked.displayName, token_cipher: sealToken(input.token), connected_by: userId };
  const { data: existing } = await client.from("channel_connections").select("id").eq("organization_id", organizationId).eq("channel", input.channel).maybeSingle();
  const { error } = existing
    ? await client.from("channel_connections").update(values).eq("id", existing.id)
    : await client.from("channel_connections").insert(values);
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Esse número ou conta já está conectado em outra equipe.", field: "externalId" };
    return { ok: false, error: dbMessage(error, "Não deu para guardar a conexão. Tente de novo em instantes.") };
  }
  return { ok: true, connection: { channel: input.channel, externalId: input.externalId, displayName: checked.displayName, connectedAt: new Date().toISOString() } };
}

export async function disconnectChannel(client: ChannelsClient, organizationId: string, channel: ChannelKind) {
  const { error } = await client.from("channel_connections").delete().eq("organization_id", organizationId).eq("channel", channel);
  return error ? { ok: false as const, error: dbMessage(error, "Não deu para desconectar agora.") } : { ok: true as const };
}

/** A equipe de uma mensagem que chegou: pelo canal e pelo id externo que a Meta mandou. Chave secreta. */
export async function teamOfChannel(admin: ChannelsClient, channel: ChannelKind, externalId: string): Promise<string | null> {
  const { data } = await admin.from("channel_connections").select("organization_id").eq("channel", channel).eq("external_id", externalId).maybeSingle();
  return data?.organization_id ?? null;
}

/**
 * Manda uma mensagem pelo canal da equipe. Sem conexão (ou com a tabela ainda não criada neste ambiente), diz que o
 * canal não está conectado, e o motor marca o passo como pulado, sem fingir que mandou.
 */
export async function sendThroughChannel(
  admin: ChannelsClient,
  organizationId: string,
  channel: ChannelKind,
  to: string,
  text: string,
): Promise<{ ok: true } | { ok: false; error: string; unconnected?: boolean }> {
  const label = channel === "whatsapp" ? "WhatsApp" : "Instagram";
  const { data, error } = await admin.from("channel_connections").select("external_id, token_cipher").eq("organization_id", organizationId).eq("channel", channel).maybeSingle();
  if (error || !data) return { ok: false, unconnected: true, error: `O ${label} não está conectado. Conecte em Configurações, Canais.` };
  const token = openToken(data.token_cipher);
  if (!token) return { ok: false, error: `A conexão do ${label} precisa ser refeita: o token guardado não abre mais.` };
  return channel === "whatsapp" ? sendWhatsApp(data.external_id, token, to, text) : sendInstagram(data.external_id, token, to, text);
}
