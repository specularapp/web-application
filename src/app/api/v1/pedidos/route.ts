/**
 * Os pedidos de venda para o aplicativo (2026-12-09). Mesma regra da web, pelo mesmo `service.ts`: aqui só muda a
 * casca, que autentica por Bearer. A gravação é a função do banco, que confere cliente, itens e limite de crédito.
 */
import { saveOrderSchema } from "@/features/sales/schemas";
import { listSalesOrders, saveOrder } from "@/features/sales/service";
import { authorizeDomain, fromMutation, readPayload } from "@/lib/api/domain";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "sales-read", "action", "vendas:ler");
  if ("response" in auth) return auth.response;
  return Response.json({ orders: await listSalesOrders(auth.session.supabase, auth.session.organizationId) });
}

/** Cria o pedido, ou edita quando o corpo traz o id (só enquanto nada dele foi entregue nem faturado). */
export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "sales-order-save");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, saveOrderSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId } = auth.session;
  return fromMutation(await saveOrder(supabase, organizationId, body.data), organizationId, ["sales"]);
}
