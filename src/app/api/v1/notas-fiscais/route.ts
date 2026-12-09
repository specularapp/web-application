/**
 * As notas fiscais de saída para o aplicativo (2026-12-09). Criar registra a nota e o título a receber juntos, e a
 * nota fica aguardando a conciliação fiscal.
 */
import { createInvoiceSchema } from "@/features/sales/schemas";
import { createInvoice, listSalesInvoices } from "@/features/sales/service";
import { authorizeDomain, fromMutation, readPayload } from "@/lib/api/domain";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "sales-read", "action", "vendas:ler");
  if ("response" in auth) return auth.response;
  return Response.json({ invoices: await listSalesInvoices(auth.session.supabase, auth.session.organizationId) });
}

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "sales-invoice");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, createInvoiceSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId } = auth.session;
  return fromMutation(await createInvoice(supabase, organizationId, body.data), organizationId, ["sales"]);
}
