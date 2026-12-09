/**
 * O descadastro de um clique (RFC 8058): o provedor de e-mail manda POST para o endereço do cabeçalho
 * `List-Unsubscribe` e a pessoa sai da lista sem abrir página. O aplicativo usa o mesmo endereço.
 */
import { unsubscribe } from "@/features/marketing/email-service";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { isShareToken } from "@/lib/security/share-token";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isShareToken(token)) return Response.json({ error: "Link inválido" }, { status: 404 });
  const limit = await checkRateLimit("publicForm", `unsubscribe-api:${token.slice(0, 12)}:${clientIp(request.headers)}`, crypto.randomUUID());
  if (!limit.allowed) return Response.json({ error: "Muitas tentativas" }, { status: 429 });
  const result = await unsubscribe(createAdminClient(), token);
  return result.ok ? Response.json({ ok: true }) : Response.json({ error: result.error }, { status: 400 });
}
