/** Uma tratativa: mudar a situação (`status`, com `recovered` ao resolver) ou o responsável (`ownerId`). */
import { z } from "zod";
import { treatmentOwnerSchema, treatmentStatusSchema } from "@/features/nps/schemas";
import { setTreatmentOwner, setTreatmentStatus } from "@/features/nps/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";

const patchSchema = z.union([treatmentStatusSchema.omit({ id: true }), treatmentOwnerSchema.omit({ id: true })]);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeDomain(request, "nps-treatment");
  if ("response" in auth) return auth.response;
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return Response.json({ error: "Tratativa não encontrada" }, { status: 404 });
  const body = await readPayload(request, patchSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId, userId } = auth.session;
  if ("status" in body.data) return fromResult(await setTreatmentStatus(supabase, organizationId, userId, id.data, body.data.status, body.data.recovered));
  return fromResult(await setTreatmentOwner(supabase, organizationId, userId, id.data, body.data.ownerId));
}
