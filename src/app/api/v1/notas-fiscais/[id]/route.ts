/**
 * O que acontece com a nota depois de registrada: a conciliação fiscal (o número, a série e a chave que a prefeitura
 * ou a Sefaz devolveram), a rejeição e o cancelamento. A ação vai no corpo, em `acao`.
 */
import { reasonSchema, reconcileInvoiceSchema } from "@/features/sales/schemas";
import { cancelInvoice, reconcileInvoice, rejectInvoice } from "@/features/sales/service";
import { authorizeDomain, fromMutation } from "@/lib/api/domain";
import { invalidPayload, readJson } from "@/lib/api/v1";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const auth = await authorizeDomain(request, "sales-invoice-change");
  if ("response" in auth) return auth.response;
  const input = await readJson(request);
  const body = { ...(input && typeof input === "object" ? input : {}), id: (await context.params).id } as Record<string, unknown>;
  const { supabase, organizationId } = auth.session;

  if (body.acao === "conciliar") {
    const parsed = reconcileInvoiceSchema.safeParse(body);
    if (!parsed.success) return invalidPayload();
    return fromMutation(await reconcileInvoice(supabase, organizationId, parsed.data), organizationId, ["sales"]);
  }

  const parsed = reasonSchema.safeParse(body);
  if (!parsed.success) return invalidPayload();
  if (body.acao === "rejeitar") return fromMutation(await rejectInvoice(supabase, organizationId, parsed.data.id, parsed.data.reason), organizationId, ["sales"]);
  if (body.acao === "cancelar") return fromMutation(await cancelInvoice(supabase, organizationId, parsed.data.id, parsed.data.reason), organizationId, ["sales"]);
  return Response.json({ error: "Use acao conciliar, rejeitar ou cancelar." }, { status: 400 });
}
