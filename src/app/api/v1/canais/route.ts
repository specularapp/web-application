/**
 * Os canais da Meta da equipe para o aplicativo (2026-12-07): a lista e a conexão com o token colado. Mesma regra da
 * tela, pelo mesmo serviço; quem pode conectar (dono e administradores) é a RLS que decide.
 */
import { connectChannelSchema } from "@/features/channels/schemas";
import { connectChannel, listChannels } from "@/features/channels/service";
import { authorizeDomain, fromMutation, readPayload } from "@/lib/api/domain";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "channel-list");
  if ("response" in auth) return auth.response;
  return Response.json({ connections: await listChannels(auth.session.supabase, auth.session.organizationId) });
}

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "channel-connect");
  if ("response" in auth) return auth.response;

  const body = await readPayload(request, connectChannelSchema);
  if ("response" in body) return body.response;

  const { supabase, organizationId, userId } = auth.session;
  const result = await connectChannel(supabase, organizationId, userId, body.data);
  return fromMutation(result.ok ? { ok: true, data: result.connection } : result, organizationId, []);
}
