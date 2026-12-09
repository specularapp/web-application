/**
 * O recebimento por cliente para o aplicativo (2026-12-09): a lista, a conta corrente de quem deve e o registro de um
 * recebimento repartido entre as parcelas do cliente.
 */
import { createReceiptSchema } from "@/features/finance/schemas";
import { createReceipt, listClientStatements, listReceipts } from "@/features/finance/receipts-service";
import { authorizeDomain, fromMutation, readPayload } from "@/lib/api/domain";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "finance-read", "action", "financeiro:ler");
  if ("response" in auth) return auth.response;
  const { supabase, organizationId } = auth.session;
  const [receipts, statements] = await Promise.all([listReceipts(supabase, organizationId), listClientStatements(supabase, organizationId)]);
  return Response.json({ receipts, statements });
}

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "finance-receipt");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, createReceiptSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId } = auth.session;
  return fromMutation(await createReceipt(supabase, organizationId, body.data), organizationId, ["finance", "sales"]);
}
