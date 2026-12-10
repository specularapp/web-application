import "server-only";
import { cacheKey, cacheTtl, cached } from "@/lib/cache";
import { cacheTags } from "@/lib/cache/tags";
import { houseDay } from "@/lib/utils/day";
import { requireOrganization } from "@/features/organizations/context";
import { listStockLevels, listStockMovements, listStockSuppliers } from "./service";
import type { StockLevelsData, StockMovementsData } from "./types";

/*
 * O que as duas telas do estoque leem de uma vez. O cache é o do estoque, derrubado por toda escrita do estoque, do
 * catálogo e da venda, que também mexem no saldo e na reserva.
 */

const levelsOf = (organizationId: string, load: () => ReturnType<typeof listStockLevels>) =>
  cached(cacheKey(organizationId, "stock:levels"), { organizationId, tags: [cacheTags.stock], ttl: cacheTtl.list }, load);

const suppliersOf = (organizationId: string, load: () => ReturnType<typeof listStockSuppliers>) =>
  cached(cacheKey(organizationId, "stock:suppliers"), { organizationId, tags: [cacheTags.stock, cacheTags.clients], ttl: cacheTtl.list }, load);

export async function loadStockLevels(): Promise<StockLevelsData> {
  const { supabase, organizationId } = await requireOrganization("/estoque");
  const [levels, suppliers] = await Promise.all([
    levelsOf(organizationId, () => listStockLevels(supabase, organizationId)),
    suppliersOf(organizationId, () => listStockSuppliers(supabase, organizationId)),
  ]);
  return { levels, suppliers };
}

export async function loadStockMovements(): Promise<StockMovementsData> {
  const { supabase, organizationId } = await requireOrganization("/estoque/movimentacoes");
  const [entries, levels, suppliers] = await Promise.all([
    cached(cacheKey(organizationId, "stock:movements"), { organizationId, tags: [cacheTags.stock], ttl: cacheTtl.list }, () => listStockMovements(supabase, organizationId)),
    levelsOf(organizationId, () => listStockLevels(supabase, organizationId)),
    suppliersOf(organizationId, () => listStockSuppliers(supabase, organizationId)),
  ]);
  return { entries, levels, suppliers, today: houseDay() };
}
