import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { listCredentials } from "./service";
import type { Credential } from "./summary";

/** As credenciais da equipe, para o editor de automação oferecer no passo que pede autenticação. */
export async function getCredentials(next = "/automacoes"): Promise<Credential[]> {
  const { supabase, organizationId } = await requireOrganization(next);
  return listCredentials(supabase, organizationId);
}
