"use server";

import { firstIssue, guardAction, revalidateDomain } from "@/features/organizations/context";
import { cacheTags } from "@/lib/cache/tags";
import { stockHistorySchema, stockMovementSchema } from "./schemas";
import { listStockMovements, registerStockMovement } from "./service";
import type { StockEntry } from "./types";

/* As telas que leem o saldo: as duas do estoque, os produtos (estoque e custo médio na ficha) e as janelas de venda. */
const STOCK_PATHS = ["/estoque", "/estoque/movimentacoes", "/produtos", "/pedidos", "/notas-fiscais"];

export type StockMovementResult = { ok: true; id: string } | { ok: false; error: string; field?: string };

/** Entrada, saída ou ajuste: zod de novo aqui, e a regra na função do banco, que trava o produto. */
export async function registerStockMovementAction(input: unknown): Promise<StockMovementResult> {
  const guard = await guardAction("stock-move");
  if (!guard.ok) return { ok: false, error: guard.error };

  const parsed = stockMovementSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const { supabase, organizationId } = guard.context;
  const saved = await registerStockMovement(supabase, organizationId, parsed.data);
  if (!saved.ok) return { ok: false, error: saved.error };

  await revalidateDomain(organizationId, [cacheTags.stock], STOCK_PATHS);
  return { ok: true, id: saved.data.id };
}

/** Os últimos movimentos de um produto, buscados quando a janela do saldo abre. */
export async function loadStockHistoryAction(input: unknown): Promise<StockEntry[]> {
  const guard = await guardAction("stock-history");
  if (!guard.ok) return [];
  const parsed = stockHistorySchema.safeParse(input);
  if (!parsed.success) return [];
  return listStockMovements(guard.context.supabase, guard.context.organizationId, { itemId: parsed.data.itemId, limit: 30 });
}
