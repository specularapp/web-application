"use server";

import { firstIssue, guardAction, revalidateDomain } from "@/features/organizations/context";
import { cacheTags } from "@/lib/cache/tags";
import { headers } from "next/headers";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { isShareToken } from "@/lib/security/share-token";
import { createAdminClient } from "@/lib/supabase/server";
import { createClientProfileLink, submitClientProfile } from "./profile-service";
import { clientFlagSchema, clientFormSchema, clientIdsSchema, clientProfileSchema } from "./schemas";
import { deleteClients, getClient, saveClient, setClientFlag } from "./service";
import type { Client } from "./summary";

export type ClientSaveResult = { ok: true; id: string } | { ok: false; error: string; field?: string };
export type ClientDeleteResult = { ok: true; deleted: number } | { ok: false; error: string };
export type ClientFlagResult = { ok: true } | { ok: false; error: string };

/**
 * A ficha completa de um cliente, buscada quando a gaveta lateral abre. É buscada, e não mandada junto da
 * listagem, porque a ficha tem anotações, etiquetas, orçamentos e projetos, e vinte e quatro delas por
 * página encheriam a carga com o que a grade nem desenha.
 */
export async function loadClientAction(id: string): Promise<Client | null> {
  const guard = await guardAction("client-load");
  if (!guard.ok) return null;

  return getClient(guard.context.supabase, guard.context.organizationId, id);
}

/**
 * Salva a ficha, criando ou editando: é o mesmo formulário e a mesma regra. A entrada é validada aqui com
 * zod mesmo já validada na tela, porque é assim que toda entrada de usuário chega ao servidor; a RLS e os
 * `check` da tabela são a terceira barreira, e a única que vale também para o aplicativo.
 */
export async function saveClientAction(input: unknown): Promise<ClientSaveResult> {
  const guard = await guardAction("client-save");
  if (!guard.ok) return { ok: false, error: guard.error };

  const parsed = clientFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const { supabase, organizationId, user } = guard.context;
  const saved = await saveClient(supabase, organizationId, user.id, parsed.data);
  if (!saved.ok) return { ok: false, error: saved.error };

  await revalidateDomain(guard.context.organizationId, [cacheTags.clients], ["/clientes"]);
  return { ok: true, id: saved.data.id };
}

/** Exclui os clientes marcados, de uma vez. */
export async function deleteClientsAction(input: unknown): Promise<ClientDeleteResult> {
  const guard = await guardAction("client-delete");
  if (!guard.ok) return { ok: false, error: guard.error };

  const parsed = clientIdsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Escolha ao menos um cliente." };

  const removed = await deleteClients(guard.context.supabase, guard.context.organizationId, parsed.data);
  if (!removed.ok) return { ok: false, error: removed.error };

  await revalidateDomain(guard.context.organizationId, [cacheTags.clients], ["/clientes"]);
  return { ok: true, deleted: removed.data.deleted };
}

/**
 * Os dois interruptores do leque: ativo e favorito. Ação própria, e não o formulário inteiro, porque quem
 * abre o leque de um cartão não tem a ficha em mãos, e mandar o resto em branco apagaria o que não foi
 * editado.
 */
export async function setClientFlagAction(input: unknown): Promise<ClientFlagResult> {
  const guard = await guardAction("client-flag");
  if (!guard.ok) return { ok: false, error: guard.error };

  const parsed = clientFlagSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const { id, flag, value } = parsed.data;
  const saved = await setClientFlag(guard.context.supabase, guard.context.organizationId, id, flag, value);
  if (!saved.ok) return { ok: false, error: saved.error };

  await revalidateDomain(guard.context.organizationId, [cacheTags.clients], ["/clientes"]);
  return { ok: true };
}

export type ClientProfileLinkResult = { ok: true; url: string } | { ok: false; error: string };

/** O link da ficha para o cliente preencher os próprios dados. Quem pede é alguém da equipe, com a sessão dela. */
export async function createClientProfileLinkAction(input: unknown): Promise<ClientProfileLinkResult> {
  const guard = await guardAction("client-profile-link");
  if (!guard.ok) return { ok: false, error: guard.error };
  const id = typeof input === "object" && input !== null && "id" in input ? String(input.id) : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "Cliente inválido." };
  const result = await createClientProfileLink(guard.context.supabase, guard.context.organizationId, id);
  return result.ok ? { ok: true, url: result.data.url } : { ok: false, error: result.error };
}

/**
 * O envio da ficha pelo próprio cliente, sem sessão: o token do endereço é a credencial, o zod fecha os campos e há
 * teto de tentativas por endereço de origem. A gravação é a função do banco, com a chave do servidor.
 */
export async function submitClientProfileAction(token: string, input: unknown) {
  if (!isShareToken(token)) return { ok: false as const, error: "Este link não vale mais. Peça um novo a quem enviou." };
  const parsed = clientProfileSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, ...firstIssue(parsed.error) };
  const ip = clientIp(await headers());
  const limit = await checkRateLimit("publicForm", `client-profile:${token.slice(0, 12)}:${ip}`, crypto.randomUUID());
  if (!limit.allowed) return { ok: false as const, error: "Muitas tentativas. Aguarde alguns minutos." };
  const admin = createAdminClient();
  const result = await submitClientProfile(admin, token, parsed.data);
  if (!result.ok) return { ok: false as const, error: result.error };
  /* O cadastro mudou sem ninguém da equipe na tela: o cache de clientes da equipe dele cai para a ficha nova aparecer. */
  const { data: owner } = await admin.from("clients").select("organization_id").eq("id", result.data.id).maybeSingle();
  if (owner) await revalidateDomain(owner.organization_id, [cacheTags.clients], ["/clientes"], false);
  return { ok: true as const };
}
