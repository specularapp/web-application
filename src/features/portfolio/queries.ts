import "server-only";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getPortfolioSettings, type PortfolioSettings } from "./service";

/** A página interna do portfólio: o endereço da pessoa e os projetos das equipes dela com o interruptor. */
export async function getPortfolioPage(): Promise<PortfolioSettings | null> {
  const user = await requireUser("/portfolio");
  return getPortfolioSettings(await createClient(), user.id);
}
