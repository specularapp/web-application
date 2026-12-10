import { cookies } from "next/headers";
import { StockMovementsScreen } from "@/features/stock/components/stock-screen";
import { parseStockItem, parseStockView } from "@/features/stock/list";
import { loadStockMovements } from "@/features/stock/queries";
import { stockViews } from "@/features/stock/view-cookie";
import { createMetadata } from "@/lib/metadata";
import { first } from "@/lib/utils/search-params";

export const metadata = createMetadata({
  title: "Movimentações de estoque",
  description: "Cada entrada, saída e ajuste do estoque, com o motivo, e as entregas, notas e devoluções que mexeram no saldo",
  path: "/estoque/movimentacoes",
});

export default async function StockMovementsPage({ searchParams }: PageProps<"/estoque/movimentacoes">) {
  const [data, cookieStore, params] = await Promise.all([loadStockMovements(), cookies(), searchParams]);
  return <StockMovementsScreen data={data} view={parseStockView("movimentos", cookieStore.get(stockViews.movimentos.cookie)?.value)} itemId={parseStockItem(first(params.produto))} />;
}
