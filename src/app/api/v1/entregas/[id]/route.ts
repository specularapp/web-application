/** Estorna uma entrega: o estoque volta e o pedido volta a ter o que entregar. */
import { idOnlySchema } from "@/features/sales/schemas";
import { cancelDelivery } from "@/features/sales/service";
import { authorizeDomain, fromMutation } from "@/lib/api/domain";
import { invalidPayload } from "@/lib/api/v1";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: Context) {
  const auth = await authorizeDomain(request, "sales-delivery-cancel");
  if ("response" in auth) return auth.response;
  const parsed = idOnlySchema.safeParse({ id: (await context.params).id });
  if (!parsed.success) return invalidPayload();
  const { supabase, organizationId } = auth.session;
  return fromMutation(await cancelDelivery(supabase, organizationId, parsed.data.id), organizationId, ["sales"]);
}
