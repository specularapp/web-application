import { cookies } from "next/headers";
import { StockMovementsScreen } from "@/features/stock/components/stock-screen";
import { parseStockItem, parseStockView } from "@/features/stock/list";
import { loadStockMovements } from "@/features/stock/queries";
import { stockViews } from "@/features/stock/view-cookie";
import { createMetadata } from "@/lib/metadata";
import { first } from "@/lib/utils/search-params";

export const metadata = createMetadata({
  title: "Nova movimentação de estoque",
  description: "Entrada, saída ou ajuste de estoque, com o motivo",
  path: "/estoque/movimentacoes/nova",
  noIndex: true,
});

// O histórico com a janela de movimento já aberta: é o endereço que a busca usa para "Nova movimentação de estoque".
export default async function NewStockMovementPage({ searchParams }: PageProps<"/estoque/movimentacoes/nova">) {
  const [data, cookieStore, params] = await Promise.all([loadStockMovements(), cookies(), searchParams]);
  return <StockMovementsScreen data={data} view={parseStockView("movimentos", cookieStore.get(stockViews.movimentos.cookie)?.value)} itemId={parseStockItem(first(params.produto))} creating />;
}
