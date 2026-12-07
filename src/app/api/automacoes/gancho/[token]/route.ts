import { after } from "next/server";
import { runWebhookAutomation } from "@/features/automations/service";
import { payloadTooLargeResponse, readTextWithLimit } from "@/lib/security/payload";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";

/**
 * O endereço de webhook de uma automação (2026-12-06): outro sistema chama com POST e um corpo em JSON, e a automação
 * cujo gatilho é "Webhook recebido" com este código roda com o corpo em `{{entrada}}`. A resposta sai na hora (202)
 * e o fluxo roda depois dela, para quem chama não esperar e-mails e requisições. O código tem 32 caracteres
 * aleatórios e é gerado pelo servidor; o teto de chamadas é por código.
 */
const TOKEN = /^[A-Za-z0-9_-]{32}$/;

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!TOKEN.test(token)) return Response.json({ error: "Endereço inválido." }, { status: 404 });

  const limit = await checkRateLimit("automationWebhook", `${token}:${clientIp(request.headers)}`, crypto.randomUUID());
  if (!limit.allowed) return Response.json({ error: "Chamadas demais. Tente de novo em instantes." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });

  let raw: string;
  try {
    raw = await readTextWithLimit(request);
  } catch {
    return payloadTooLargeResponse();
  }

  let body: Record<string, unknown> = {};
  if (raw.trim()) {
    try {
      const parsed: unknown = JSON.parse(raw);
      body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : { itens: parsed };
    } catch {
      return Response.json({ error: "O corpo precisa ser JSON." }, { status: 400 });
    }
  }

  after(async () => {
    const result = await runWebhookAutomation(token, body);
    if (!result.ok && result.status !== 404) console.warn(`webhook de automação recusado: ${result.error}`);
  });

  return Response.json({ received: true }, { status: 202 });
}
