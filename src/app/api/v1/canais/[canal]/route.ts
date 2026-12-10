/** Desconectar um canal da Meta pelo aplicativo (2026-12-07). */
import { channelOnlySchema } from "@/features/channels/schemas";
import { disconnectChannel } from "@/features/channels/service";
import { authorizeDomain, fromMutation } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function DELETE(request: Request, { params }: { params: Promise<{ canal: string }> }) {
  const auth = await authorizeDomain(request, "channel-disconnect");
  if ("response" in auth) return auth.response;

  const parsed = channelOnlySchema.safeParse({ channel: (await params).canal });
  if (!parsed.success) return Response.json({ error: "Canal inválido" }, { status: 400 });

  const { supabase, organizationId } = auth.session;
  const result = await disconnectChannel(supabase, createAdminClient(), organizationId, parsed.data.channel);
  return fromMutation(result.ok ? { ok: true, data: { ok: true } } : result, organizationId, []);
}
