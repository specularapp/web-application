/**
 * O início do login da Meta pelo aplicativo (2026-12-07): devolve o endereço para abrir no navegador. A volta cai em
 * `/api/meta/conectar/retorno`, que confere o `state` assinado e que quem pediu ainda é dono ou administrador.
 */
import { channelOnlySchema } from "@/features/channels/schemas";
import { startChannelOAuth } from "@/features/channels/service";
import { authorizeDomain } from "@/lib/api/domain";

export async function POST(request: Request, { params }: { params: Promise<{ canal: string }> }) {
  const auth = await authorizeDomain(request, "channel-oauth");
  if ("response" in auth) return auth.response;

  const parsed = channelOnlySchema.safeParse({ channel: (await params).canal });
  if (!parsed.success) return Response.json({ error: "Canal inválido" }, { status: 400 });

  const { supabase, organizationId, userId } = auth.session;
  const { data: member } = await supabase.from("organization_members").select("role").eq("organization_id", organizationId).eq("user_id", userId).maybeSingle();
  if (member?.role !== "owner" && member?.role !== "admin") return Response.json({ error: "Só o dono e os administradores conectam canais." }, { status: 403 });

  const result = startChannelOAuth(organizationId, userId, parsed.data.channel);
  return result.ok ? Response.json({ url: result.url }) : Response.json({ error: result.error }, { status: 503 });
}
