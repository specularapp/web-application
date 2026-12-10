import { cookies } from "next/headers";
import { StockScreen } from "@/features/stock/components/stock-screen";
import { parseStockView } from "@/features/stock/list";
import { loadStockLevels } from "@/features/stock/queries";
import { stockViews } from "@/features/stock/view-cookie";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Estoque",
  description: "O saldo de cada produto, o que os pedidos reservaram, o que sobra para vender e o aviso de estoque baixo",
  path: "/estoque",
});

export default async function StockPage() {
  const [data, cookieStore] = await Promise.all([loadStockLevels(), cookies()]);
  return <StockScreen data={data} view={parseStockView("saldos", cookieStore.get(stockViews.saldos.cookie)?.value)} />;
}
