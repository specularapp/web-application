/** A entrega de um pedido: tira do estoque o que saiu e marca quanto de cada linha foi entregue. */
import { createDeliverySchema } from "@/features/sales/schemas";
import { createDelivery } from "@/features/sales/service";
import { authorizeDomain, fromMutation } from "@/lib/api/domain";
import { invalidPayload, readJson } from "@/lib/api/v1";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const auth = await authorizeDomain(request, "sales-delivery");
  if ("response" in auth) return auth.response;
  const input = await readJson(request);
  const parsed = createDeliverySchema.safeParse({ ...(input && typeof input === "object" ? input : {}), orderId: (await context.params).id });
  if (!parsed.success) return invalidPayload();
  const { supabase, organizationId } = auth.session;
  return fromMutation(await createDelivery(supabase, organizationId, parsed.data), organizationId, ["sales"]);
}
