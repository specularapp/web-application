import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { company } from "@/lib/company";
import { env } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * O que a Meta exige de todo app que acessa dados de usuários (2026-12-09): o aviso de **desautorização**, quando a
 * pessoa remove o app nas configurações do Facebook ou do Instagram, e o pedido de **exclusão de dados**, que precisa
 * responder um endereço de acompanhamento e um código de confirmação. Os dois chegam como `signed_request`, assinado
 * com o segredo do app, e são conferidos aqui antes de qualquer coisa.
 */

type Admin = SupabaseClient<Database>;

export type MetaApp = "facebook" | "instagram";

export type SignedRequest = { app: MetaApp; userId: string; issuedAt: number | null };

const base64url = (value: string) => Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/"), "base64");

/**
 * `assinatura.carga`, as duas partes em base64url: a assinatura é o HMAC SHA-256 da carga (ainda codificada) com o
 * segredo do app. Aceita o segredo do app da Meta e o do app do Instagram, e diz qual dos dois assinou.
 */
export function parseSignedRequest(signed: string | null | undefined): SignedRequest | null {
  if (!signed || signed.length > 4000 || !signed.includes(".")) return null;
  const [signature, payload] = signed.split(".", 2);
  if (!signature || !payload) return null;
  const received = base64url(signature);
  const secrets: Array<[MetaApp, string | undefined]> = [
    ["facebook", env.metaLogin().META_APP_SECRET ?? env.meta().META_APP_SECRET],
    ["instagram", env.metaLogin().META_INSTAGRAM_APP_SECRET],
  ];
  const app = secrets.find(([, secret]) => {
    if (!secret) return false;
    const expected = createHmac("sha256", secret).update(payload).digest();
    return expected.length === received.length && timingSafeEqual(expected, received);
  })?.[0];
  if (!app) return null;

  try {
    const data = JSON.parse(base64url(payload).toString("utf8")) as { algorithm?: string; user_id?: string | number; issued_at?: number };
    if (data.algorithm && data.algorithm.toUpperCase() !== "HMAC-SHA256") return null;
    const userId = data.user_id === undefined ? "" : String(data.user_id);
    if (!/^[0-9]{1,40}$/.test(userId)) return null;
    return { app, userId, issuedAt: typeof data.issued_at === "number" ? data.issued_at : null };
  } catch {
    return null;
  }
}

/** As conexões que a pessoa da Meta autorizou: pelo id de quem autorizou e, no Instagram, também pela própria conta. */
async function connectionsOf(admin: Admin, request: SignedRequest) {
  const query = admin.from("channel_connections").select("id, organization_id, channel");
  const { data } =
    request.app === "instagram"
      ? await query.eq("channel", "instagram").or(`meta_user_id.eq.${request.userId},external_id.eq.${request.userId}`)
      : await query.eq("meta_user_id", request.userId);
  return data ?? [];
}

/**
 * Desautorização: a pessoa tirou o acesso do app. Apagamos a conexão (e com ela o token), e o canal para de receber e
 * de enviar na hora. As conversas ficam com a equipe, que pode reconectar.
 */
export async function handleDeauthorize(admin: Admin, request: SignedRequest) {
  const connections = await connectionsOf(admin, request);
  if (connections.length === 0) return 0;
  await admin.from("channel_connections").delete().in("id", connections.map((connection) => connection.id));
  return connections.length;
}

const codeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const confirmationCode = () => Array.from({ length: 12 }, () => codeAlphabet[randomInt(codeAlphabet.length)]).join("");

export const deletionStatusUrl = (code: string) => `${company.site}/exclusao-de-dados/status?codigo=${code}`;

/**
 * Exclusão de dados pedida pela Meta: registra o pedido com um código, apaga as conexões e as conversas recebidas
 * pelos canais que a pessoa autorizou e devolve o que a Meta espera, `{ url, confirmation_code }`.
 */
export async function handleDataDeletion(admin: Admin, request: SignedRequest) {
  const code = confirmationCode();
  const { data: row } = await admin
    .from("meta_deletion_requests")
    .insert({ confirmation_code: code, app: request.app, meta_user_id: request.userId })
    .select("id")
    .single();

  const connections = await connectionsOf(admin, request);
  for (const connection of connections) {
    await admin.from("inbox_conversations").delete().eq("organization_id", connection.organization_id).eq("channel", connection.channel);
  }
  if (connections.length > 0) await admin.from("channel_connections").delete().in("id", connections.map((connection) => connection.id));

  if (row) {
    await admin
      .from("meta_deletion_requests")
      .update({ status: "completed", connections_removed: connections.length, completed_at: new Date().toISOString() })
      .eq("id", row.id);
  }
  return { url: deletionStatusUrl(code), confirmation_code: code };
}

/** `found`: havia acesso guardado daquela conta da Meta (e ele saiu); falso quando não havia nada a apagar. */
export type DeletionStatus = { code: string; status: "received" | "completed"; createdAt: string; completedAt: string | null; found: boolean };

/** A situação de um pedido pelo código, para a página pública de acompanhamento. Só a situação e as datas. */
export async function getDeletionStatus(admin: Admin, code: string): Promise<DeletionStatus | null> {
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{12}$/.test(clean)) return null;
  const { data } = await admin
    .from("meta_deletion_requests")
    .select("confirmation_code, status, created_at, completed_at, connections_removed")
    .eq("confirmation_code", clean)
    .maybeSingle();
  if (!data) return null;
  return { code: data.confirmation_code, status: data.status === "completed" ? "completed" : "received", createdAt: data.created_at, completedAt: data.completed_at, found: data.connections_removed > 0 };
}
