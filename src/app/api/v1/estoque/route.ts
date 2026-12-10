/**
 * Os saldos do estoque para o aplicativo (2026-12-10): cada produto que controla estoque, com o que há, o que os pedidos
 * abertos reservaram, o que sobra para vender e a situação. Mesma regra da web, pelo mesmo `service.ts`.
 */
import { listStockLevels } from "@/features/stock/service";
import { authorizeDomain } from "@/lib/api/domain";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "stock-read");
  if ("response" in auth) return auth.response;
  return Response.json({ levels: await listStockLevels(auth.session.supabase, auth.session.organizationId) });
}
