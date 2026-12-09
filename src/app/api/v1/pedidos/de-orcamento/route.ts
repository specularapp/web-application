/** O "copiar para" do orçamento aprovado: gera o pedido com as mesmas linhas e o mesmo desconto. */
import { quoteToOrderSchema } from "@/features/sales/schemas";
import { createOrderFromQuote } from "@/features/sales/service";
import { authorizeDomain, fromMutation, readPayload } from "@/lib/api/domain";

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "sales-order-quote");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, quoteToOrderSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId } = auth.session;
  return fromMutation(await createOrderFromQuote(supabase, organizationId, body.data.quoteId), organizationId, ["sales"]);
}
