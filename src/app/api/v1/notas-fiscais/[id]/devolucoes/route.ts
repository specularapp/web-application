/** A devolução sobre a nota: abate o que ela ainda deve e, se já foi paga, vira crédito do cliente. */
import { createCreditNoteSchema } from "@/features/sales/schemas";
import { createCreditNote } from "@/features/sales/service";
import { authorizeDomain, fromMutation } from "@/lib/api/domain";
import { invalidPayload, readJson } from "@/lib/api/v1";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const auth = await authorizeDomain(request, "sales-credit-note");
  if ("response" in auth) return auth.response;
  const input = await readJson(request);
  const parsed = createCreditNoteSchema.safeParse({ ...(input && typeof input === "object" ? input : {}), invoiceId: (await context.params).id });
  if (!parsed.success) return invalidPayload();
  const { supabase, organizationId } = auth.session;
  return fromMutation(await createCreditNote(supabase, organizationId, parsed.data), organizationId, ["sales"]);
}
