import "server-only";
import { z } from "zod";
import { hasMeta } from "@/lib/env";
import { payloadTooLargeResponse, readTextWithLimit } from "@/lib/security/payload";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/server";
import { handleDataDeletion, handleDeauthorize, parseSignedRequest, type SignedRequest } from "./compliance";

const signedRequestSchema = z.string().min(10).max(4000);

/** Lê e confere o `signed_request` que a Meta manda em formulário. Devolve a resposta de erro pronta quando não serve. */
async function readSignedRequest(request: Request): Promise<{ ok: true; signed: SignedRequest } | { ok: false; response: Response }> {
  if (!hasMeta()) return { ok: false, response: new Response("Meta não configurada", { status: 503 }) };
  const limit = await checkRateLimit("metaWebhook", clientIp(request.headers), crypto.randomUUID());
  if (!limit.allowed) return { ok: false, response: new Response("Chamadas demais", { status: 429 }) };

  let raw: string;
  try {
    raw = await readTextWithLimit(request, 16 * 1024);
  } catch {
    return { ok: false, response: payloadTooLargeResponse() };
  }
  const field = signedRequestSchema.safeParse(new URLSearchParams(raw).get("signed_request"));
  const signed = field.success ? parseSignedRequest(field.data) : null;
  if (!signed) return { ok: false, response: new Response("Pedido inválido", { status: 400 }) };
  return { ok: true, signed };
}

/** O aviso de desautorização: a pessoa removeu o app no Facebook ou no Instagram. */
export async function deauthorizeRoute(request: Request) {
  const read = await readSignedRequest(request);
  if (!read.ok) return read.response;
  const removed = await handleDeauthorize(createAdminClient(), read.signed);
  return Response.json({ ok: true, removed });
}

/** O pedido de exclusão de dados: a Meta espera `{ url, confirmation_code }` em JSON. */
export async function dataDeletionRoute(request: Request) {
  const read = await readSignedRequest(request);
  if (!read.ok) return read.response;
  return Response.json(await handleDataDeletion(createAdminClient(), read.signed));
}
