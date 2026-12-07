import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dbMessage } from "@/lib/db/message";
import type { Database } from "@/types/database";
import { openSecret, sealSecret } from "./crypto";
import type { SaveCredentialInput } from "./schemas";
import type { Credential, CredentialKind } from "./summary";

/**
 * As credenciais da equipe (2026-12-06): guardar, listar, apagar e, no servidor, abrir o segredo para montar a
 * autenticação de uma chamada. O segredo vai cifrado e a tela nunca o lê de volta; a lista leva só uma dica.
 */
export type CredentialsClient = SupabaseClient<Database>;

type Secret = { token?: string; user?: string; password?: string; name?: string; value?: string };

const mask = (text: string) => (text.length <= 4 ? "••••" : `••••${text.slice(-4)}`);

function secretOf(input: SaveCredentialInput): Secret {
  switch (input.kind) {
    case "bearer":
      return { token: input.token.trim() };
    case "basic":
      return { user: input.user.trim(), password: input.password };
    case "header":
      return { name: input.headerName, value: input.value.trim() };
    case "query":
      return { name: input.paramName, value: input.value.trim() };
  }
}

/* O segredo está completo: sem ele, a credencial nova não salva, e a editada mantém o guardado. */
function complete(kind: CredentialKind, secret: Secret) {
  if (kind === "bearer") return Boolean(secret.token);
  if (kind === "basic") return Boolean(secret.user);
  return Boolean(secret.name && secret.value);
}

function hintOf(kind: CredentialKind, secret: Secret) {
  if (kind === "bearer") return `Bearer ${mask(secret.token ?? "")}`;
  if (kind === "basic") return `${secret.user ?? ""} · senha guardada`;
  if (kind === "header") return `${secret.name ?? ""}: ${mask(secret.value ?? "")}`;
  return `?${secret.name ?? ""}=${mask(secret.value ?? "")}`;
}

const toCredential = (row: { id: string; name: string; kind: CredentialKind; hint: string; updated_at: string }): Credential => ({ id: row.id, name: row.name, kind: row.kind, hint: row.hint, updatedAt: row.updated_at });

/** A lista para a tela. Sem a tabela neste ambiente (migração ainda não aplicada), devolve vazio em vez de quebrar. */
export async function listCredentials(client: CredentialsClient, organizationId: string): Promise<Credential[]> {
  const { data, error } = await client.from("credentials").select("id, name, kind, hint, updated_at").eq("organization_id", organizationId).order("name");
  if (error) return [];
  return (data ?? []).map(toCredential);
}

export async function saveCredential(client: CredentialsClient, organizationId: string, userId: string, input: SaveCredentialInput): Promise<{ ok: true; credential: Credential } | { ok: false; error: string; field?: string }> {
  const secret = secretOf(input);
  const filled = complete(input.kind, secret);
  if (!input.id && !filled) return { ok: false, error: "Preencha o segredo da credencial.", field: input.kind === "bearer" ? "token" : input.kind === "basic" ? "user" : "value" };

  const sealed = filled ? { hint: hintOf(input.kind, secret), secret_cipher: sealSecret(JSON.stringify(secret)) } : null;
  const query = input.id
    ? client
        .from("credentials")
        .update({ name: input.name, kind: input.kind, ...(sealed ?? {}) })
        .eq("organization_id", organizationId)
        .eq("id", input.id)
    : client.from("credentials").insert({ organization_id: organizationId, name: input.name, kind: input.kind, hint: sealed?.hint ?? "", secret_cipher: sealed?.secret_cipher ?? "", created_by: userId });
  const { data, error } = await query.select("id, name, kind, hint, updated_at").single();
  if (error || !data) {
    if (error?.code === "23505") return { ok: false, error: "Já existe uma credencial com esse nome.", field: "name" };
    if (error?.code === "42P01") return { ok: false, error: "As credenciais ainda não estão disponíveis neste ambiente: falta aplicar a migração no banco." };
    return { ok: false, error: dbMessage(error, "Não deu para guardar a credencial. Tente de novo em instantes.") };
  }
  return { ok: true, credential: toCredential(data) };
}

export async function deleteCredential(client: CredentialsClient, organizationId: string, id: string) {
  const { error } = await client.from("credentials").delete().eq("organization_id", organizationId).eq("id", id);
  return error ? { ok: false as const, error: dbMessage(error, "Não deu para apagar a credencial agora.") } : { ok: true as const };
}

export type ResolvedAuth = { ok: true; headers: Record<string, string>; query: Record<string, string> } | { ok: false; error: string };

/**
 * A autenticação de uma chamada, montada com o segredo aberto no servidor (chave secreta, preso à equipe): o
 * cabeçalho Authorization, o cabeçalho próprio ou o parâmetro na URL. Credencial de outra equipe não é achada, e a de
 * outro tipo que não o método do passo é recusada.
 */
export async function resolveCredential(admin: CredentialsClient, organizationId: string, id: string, kind?: string): Promise<ResolvedAuth> {
  const { data } = await admin.from("credentials").select("kind, secret_cipher").eq("organization_id", organizationId).eq("id", id).maybeSingle();
  if (!data) return { ok: false, error: "A credencial escolhida não existe mais. Escolha outra no passo." };
  if (kind && data.kind !== kind) return { ok: false, error: "A credencial escolhida é de outro tipo de autenticação. Escolha uma do tipo do passo." };
  const opened = openSecret(data.secret_cipher);
  if (!opened) return { ok: false, error: "Não deu para abrir a credencial. Salve o segredo dela de novo." };
  const secret = JSON.parse(opened) as Secret;
  switch (data.kind) {
    case "bearer":
      return { ok: true, headers: { Authorization: `Bearer ${secret.token ?? ""}` }, query: {} };
    case "basic":
      return { ok: true, headers: { Authorization: `Basic ${Buffer.from(`${secret.user ?? ""}:${secret.password ?? ""}`).toString("base64")}` }, query: {} };
    case "header":
      return { ok: true, headers: { [secret.name ?? "X-API-Key"]: secret.value ?? "" }, query: {} };
    case "query":
      return { ok: true, headers: {}, query: { [secret.name ?? "api_key"]: secret.value ?? "" } };
  }
}
