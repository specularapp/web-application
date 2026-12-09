/** Um envio do NPS: o link pessoal (GET) e cancelar o que ainda está na fila (DELETE). */
import { z } from "zod";
import { cancelSend, sendLink } from "@/features/nps/service";
import { authorizeDomain, fromResult } from "@/lib/api/domain";

type Context = { params: Promise<{ id: string }> };
const idOf = async (params: Context["params"]) => z.uuid().safeParse((await params).id);
const notFound = () => Response.json({ error: "Envio não encontrado" }, { status: 404 });

export async function GET(request: Request, { params }: Context) {
  const auth = await authorizeDomain(request, "nps-send-link");
  if ("response" in auth) return auth.response;
  const id = await idOf(params);
  if (!id.success) return notFound();
  return fromResult(await sendLink(auth.session.supabase, auth.session.organizationId, id.data));
}

export async function DELETE(request: Request, { params }: Context) {
  const auth = await authorizeDomain(request, "nps-send-cancel");
  if ("response" in auth) return auth.response;
  const id = await idOf(params);
  if (!id.success) return notFound();
  return fromResult(await cancelSend(auth.session.supabase, auth.session.organizationId, id.data));
}
