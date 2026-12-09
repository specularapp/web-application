/** Uma regra de disparo: ligar ou desligar (`active`) e excluir, o que cancela os envios dela na fila. */
import { z } from "zod";
import { deleteRule, setRuleActive } from "@/features/nps/service";
import { authorizeDomain, fromResult, readPayload } from "@/lib/api/domain";

type Context = { params: Promise<{ id: string }> };
const idOf = async (params: Context["params"]) => z.uuid().safeParse((await params).id);
const notFound = () => Response.json({ error: "Regra não encontrada" }, { status: 404 });

export async function PATCH(request: Request, { params }: Context) {
  const auth = await authorizeDomain(request, "nps-rule-toggle");
  if ("response" in auth) return auth.response;
  const id = await idOf(params);
  if (!id.success) return notFound();
  const body = await readPayload(request, z.object({ active: z.boolean() }));
  if ("response" in body) return body.response;
  return fromResult(await setRuleActive(auth.session.supabase, auth.session.organizationId, id.data, body.data.active));
}

export async function DELETE(request: Request, { params }: Context) {
  const auth = await authorizeDomain(request, "nps-rule-delete");
  if ("response" in auth) return auth.response;
  const id = await idOf(params);
  if (!id.success) return notFound();
  return fromResult(await deleteRule(auth.session.supabase, auth.session.organizationId, id.data));
}
