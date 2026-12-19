/**
 * O aviso de pagamento do Mercado Pago (2026-12-18): o `notification_url` de cada Pix e de cada link gerado aponta para
 * cá com a equipe. Chega só o id do pagamento, no corpo (`data.id`) ou no endereço (`data.id`, `id`); o pagamento é
 * relido na API com a chave da equipe antes de valer, então um aviso falso não muda nada. A resposta sai na hora.
 */
import { after } from "next/server";
import { applyMercadoPagoNotice } from "@/features/payments/reconcile";
import { readTextWithLimit } from "@/lib/security/payload";
import { createAdminClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const url = new URL(request.url);
  const organizationId = url.searchParams.get("equipe") ?? "";
  if (!UUID.test(organizationId)) return new Response("OK", { status: 200 });

  let body: Record<string, unknown> = {};
  try {
    const raw = await readTextWithLimit(request, 16 * 1024);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === "object") body = parsed as Record<string, unknown>;
  } catch {
    body = {};
  }
  const data = body.data && typeof body.data === "object" ? (body.data as Record<string, unknown>) : {};
  const topic = String(body.type ?? body.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "");
  const paymentId = String(data.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (topic.includes("payment") && /^[0-9]{3,30}$/.test(paymentId)) {
    after(() => applyMercadoPagoNotice(createAdminClient(), organizationId, paymentId).catch((error: unknown) => console.error("aviso do Mercado Pago falhou:", error)));
  }
  return new Response("OK", { status: 200 });
}

/* O Mercado Pago confere o endereço com um GET às vezes: responde que está no ar. */
export function GET() {
  return new Response("OK", { status: 200 });
}
