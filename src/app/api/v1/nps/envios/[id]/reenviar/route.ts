/** Mandar de novo um envio que falhou ou ainda não foi respondido. */
import { z } from "zod";
import { resendSend } from "@/features/nps/service";
import { authorizeDomain, fromResult } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeDomain(request, "nps-send-resend");
  if ("response" in auth) return auth.response;
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return Response.json({ error: "Envio não encontrado" }, { status: 404 });
  return fromResult(await resendSend(auth.session.supabase, createAdminClient(), auth.session.organizationId, id.data));
}
