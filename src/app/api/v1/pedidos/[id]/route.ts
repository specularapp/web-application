/** Os passos do pedido que não criam documento: iniciar ou pausar a produção, fechar, reabrir e cancelar. */
import { orderStepSchema } from "@/features/sales/schemas";
import { changeOrder } from "@/features/sales/service";
import { authorizeDomain, fromMutation } from "@/lib/api/domain";
import { invalidPayload, readJson } from "@/lib/api/v1";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const auth = await authorizeDomain(request, "sales-order-step");
  if ("response" in auth) return auth.response;
  const input = await readJson(request);
  const parsed = orderStepSchema.safeParse({ ...(input && typeof input === "object" ? input : {}), id: (await context.params).id });
  if (!parsed.success) return invalidPayload();
  const { supabase, organizationId } = auth.session;
  return fromMutation(await changeOrder(supabase, organizationId, parsed.data), organizationId, ["sales"]);
}
