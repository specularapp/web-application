/**
 * O histórico do estoque e as operações à mão para o aplicativo (2026-12-10). `GET` lista os movimentos (com `?produto=`,
 * só os de um produto); `POST` registra uma entrada, saída ou ajuste pela mesma função do banco que a web usa.
 */
import { parseStockItem } from "@/features/stock/list";
import { stockMovementSchema } from "@/features/stock/schemas";
import { listStockMovements, registerStockMovement } from "@/features/stock/service";
import { authorizeDomain, fromMutation, readPayload } from "@/lib/api/domain";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "stock-read");
  if ("response" in auth) return auth.response;
  const itemId = parseStockItem(new URL(request.url).searchParams.get("produto") ?? undefined) ?? undefined;
  return Response.json({ movements: await listStockMovements(auth.session.supabase, auth.session.organizationId, { itemId }) });
}

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "stock-move");
  if ("response" in auth) return auth.response;
  const body = await readPayload(request, stockMovementSchema);
  if ("response" in body) return body.response;
  const { supabase, organizationId } = auth.session;
  return fromMutation(await registerStockMovement(supabase, organizationId, body.data), organizationId, ["stock"]);
}
