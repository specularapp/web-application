import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dbMessage } from "@/lib/db/message";
import { shareCredentials, shareTokenHash } from "@/lib/security/share-token";
import type { Database } from "@/types/database";
import { clientProfileUrl, type PublicClientProfile } from "./profile";
import type { ClientProfileInput } from "./schemas";

type ClientsDb = SupabaseClient<Database>;
type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * O link da ficha de um cliente. O token não é guardado: sai do segredo do servidor mais o id e a versão da linha,
 * e o banco fica só com o resumo. Pedir o link de novo devolve o mesmo, então o que já foi enviado continua valendo.
 */
export async function createClientProfileLink(client: ClientsDb, organizationId: string, clientId: string): Promise<ServiceResult<{ url: string }>> {
  const { data: row } = await client.from("clients").select("id, profile_token_version").eq("organization_id", organizationId).eq("id", clientId).maybeSingle();
  if (!row) return { ok: false, error: "Esse cliente não está mais na base." };

  const { token, hash } = shareCredentials("client-profile", row.id, row.profile_token_version);
  const { error } = await client.from("clients").update({ profile_token_hash: hash, profile_requested_at: new Date().toISOString() }).eq("organization_id", organizationId).eq("id", row.id);
  if (error) return { ok: false, error: dbMessage(error, "Não foi possível gerar o link da ficha.") };

  return { ok: true, data: { url: clientProfileUrl(token) } };
}

/** O que a página pública da ficha mostra, pelo token. A leitura é a função do banco, com a chave do servidor. */
export async function getClientProfileByToken(admin: ClientsDb, token: string): Promise<PublicClientProfile | null> {
  const { data } = await admin.rpc("client_profile_by_token", { p_token_hash: shareTokenHash(token) });
  return data ? (data as unknown as PublicClientProfile) : null;
}

/** Grava o que o cliente preencheu. A regra (não apagar o que veio vazio, cadastro ativo) está na função do banco. */
export async function submitClientProfile(admin: ClientsDb, token: string, input: ClientProfileInput): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await admin.rpc("submit_client_profile", {
    p_token_hash: shareTokenHash(token),
    p_name: input.name,
    p_company: input.company,
    p_role: input.role,
    p_email: input.email,
    p_phone: input.phone,
    p_website: input.website,
    p_city: input.city,
    p_document: input.document,
  });
  if (error || !data) return { ok: false, error: dbMessage(error, "Não foi possível enviar a ficha. Tente de novo em instantes.") };
  return { ok: true, data: { id: data } };
}
