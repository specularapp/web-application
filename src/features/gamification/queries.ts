import "server-only";
import { getOrganizationContext } from "@/features/organizations/context";
import { recordAccess } from "./service";

/**
 * Abrir o painel é a entrada do dia, então é aqui que ela é registrada: a contagem nasce da leitura da própria
 * tela, e não de uma chamada que a tela poderia repetir. Os pontos e o desafio saíram do painel em 2026-12-10,
 * mas a sequência e os pontos seguem na conta, e continuam contando por aqui.
 */
export async function recordDailyAccess() {
  const context = await getOrganizationContext();
  if (context) await recordAccess(context.supabase).catch(() => undefined);
}
