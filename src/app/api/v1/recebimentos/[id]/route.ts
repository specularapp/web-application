/** O estorno do recebimento: as parcelas voltam a dever, a movimentação é cancelada e o crédito é desfeito. */
import { cancelReceiptSchema } from "@/features/finance/schemas";
import { cancelReceipt } from "@/features/finance/receipts-service";
import { authorizeDomain, fromMutation } from "@/lib/api/domain";
import { invalidPayload, readJson } from "@/lib/api/v1";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: Context) {
  const auth = await authorizeDomain(request, "finance-receipt-cancel");
  if ("response" in auth) return auth.response;
  const input = await readJson(request);
  const parsed = cancelReceiptSchema.safeParse({ ...(input && typeof input === "object" ? input : {}), id: (await context.params).id });
  if (!parsed.success) return invalidPayload();
  const { supabase, organizationId } = auth.session;
  return fromMutation(await cancelReceipt(supabase, organizationId, parsed.data.id, parsed.data.reason), organizationId, ["finance", "sales"]);
}
