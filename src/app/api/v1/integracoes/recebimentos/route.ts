/**
 * As contas de recebimento da equipe (2026-12-15), pela mesma regra da tela: GET lista as conectadas (sem a chave),
 * POST com `{ provider, secret }` conecta e POST com `{ gerar: { provider, kind, amount, title } }` gera o link ou o Pix.
 */
import { z } from "zod";
import { connectPaymentSchema, generatePaymentSchema } from "@/features/payments/schemas";
import { connectPaymentProvider, generatePayment, listPaymentConnections } from "@/features/payments/service";
import { authorizeDomain, fromMutation, fromResult, readPayload } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "payments-read");
  if ("response" in auth) return auth.response;
  return Response.json({ contas: await listPaymentConnections(auth.session.supabase, auth.session.organizationId) });
}

const bodySchema = z.union([z.object({ gerar: generatePaymentSchema }), connectPaymentSchema]);

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "payments-write");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, bodySchema);
  if ("response" in body) return body.response;

  const { supabase, organizationId, userId } = auth.session;
  if ("gerar" in body.data) {
    const { data: writes } = await supabase.rpc("can_write", { p_organization_id: organizationId });
    if (!writes) return Response.json({ error: "Seu acesso nesta equipe é só de leitura." }, { status: 403 });
    return fromResult(await generatePayment(createAdminClient(), organizationId, body.data.gerar));
  }
  return fromMutation(await connectPaymentProvider(supabase, createAdminClient(), organizationId, userId, body.data), organizationId, []);
}
