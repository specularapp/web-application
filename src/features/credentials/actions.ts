"use server";

import { firstIssue, guardAction } from "@/features/organizations/context";
import { credentialIdSchema, saveCredentialSchema } from "./schemas";
import { deleteCredential, listCredentials, saveCredential } from "./service";
import type { Credential } from "./summary";

export type ActionError = { ok: false; error: string; field?: string };

/** A lista das credenciais da equipe, sem os segredos. */
export async function listCredentialsAction(): Promise<Credential[]> {
  const guard = await guardAction("credential-list");
  if (!guard.ok) return [];
  return listCredentials(guard.context.supabase, guard.context.organizationId);
}

/** Cria ou edita uma credencial: o segredo chega aqui, é cifrado no servidor e não volta. */
export async function saveCredentialAction(input: unknown): Promise<{ ok: true; credential: Credential } | ActionError> {
  const guard = await guardAction("credential-save");
  if (!guard.ok) return { ok: false, error: guard.error };

  const parsed = saveCredentialSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  return saveCredential(guard.context.supabase, guard.context.organizationId, guard.context.user.id, parsed.data);
}

export async function deleteCredentialAction(input: unknown): Promise<{ ok: true } | ActionError> {
  const guard = await guardAction("credential-delete");
  if (!guard.ok) return { ok: false, error: guard.error };

  const parsed = credentialIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  return deleteCredential(guard.context.supabase, guard.context.organizationId, parsed.data.id);
}
