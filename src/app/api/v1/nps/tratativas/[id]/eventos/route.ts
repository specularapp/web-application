/** Registrar um contato ou uma nota na linha do tempo da tratativa. */
import { z } from "zod";
import { treatmentEventSchema } from "@/features/nps/schemas";
import { addTreatmentEvent } from "@/features/nps/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeDomain(request, "nps-treatment-event");
  if ("response" in auth) return auth.response;
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return Response.json({ error: "Tratativa não encontrada" }, { status: 404 });
  const body = await readPayload(request, treatmentEventSchema.omit({ id: true }));
  if ("response" in body) return body.response;
  const { supabase, organizationId, userId } = auth.session;
  return fromResult(await addTreatmentEvent(supabase, organizationId, userId, id.data, body.data.kind, body.data.text));
}
