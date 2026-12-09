import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { loadWhatsappModule } from "./service";
import type { WhatsappModuleData } from "./types";

/**
 * O que as telas de modelos, segmentos e transmissões leem de uma vez. Sem cache de propósito: a contagem de cada
 * segmento e o andamento das transmissões mudam a cada minuto, e a tela precisa mostrar o de agora. A conexão é lida
 * com a chave secreta, porque o token do WhatsApp nunca chega à pessoa.
 */
export async function loadWhatsappData(next: string, options: { counts?: boolean } = {}): Promise<WhatsappModuleData> {
  const { supabase, organizationId } = await requireOrganization(next);
  return loadWhatsappModule(supabase, createAdminClient(), organizationId, options);
}
