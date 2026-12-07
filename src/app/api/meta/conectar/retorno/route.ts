import { NextResponse } from "next/server";
import { consumeState } from "@/features/channels/oauth";
import { oauthReturnSchema } from "@/features/channels/schemas";
import { completeChannelOAuth } from "@/features/channels/service";
import { revalidateDomain } from "@/features/organizations/context";
import { siteConfig } from "@/lib/metadata";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/server";

/**
 * A volta do login da Meta (2026-12-07): o endereço cadastrado como URI de redirecionamento do OAuth no app da Meta e no
 * app do Instagram. Pública, porque o navegador chega aqui vindo da Meta (e, no aplicativo, sem a sessão da tela): quem
 * autoriza é o `state` assinado, de dez minutos e uso único. A troca do código e a descoberta do canal são do serviço;
 * daqui só sai o redirecionamento para a tela de canais com o resultado.
 */
const back = (params: Record<string, string>) => NextResponse.redirect(`${siteConfig.url}/configuracoes/integracoes/canais?${new URLSearchParams(params).toString()}`, 303);

export async function GET(request: Request) {
  const limit = await checkRateLimit("metaOAuth", clientIp(request.headers), crypto.randomUUID());
  if (!limit.allowed) return back({ meta: "erro", motivo: "Muitas tentativas seguidas. Aguarde um minuto e conecte de novo." });

  const parsed = oauthReturnSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return back({ meta: "erro", motivo: "A Meta voltou sem o código do login." });
  if ("error" in parsed.data) return back({ meta: "erro", motivo: "O login da Meta foi cancelado ou negado." });

  const state = await consumeState(parsed.data.state);
  if (!state) return back({ meta: "erro", motivo: "O pedido de conexão venceu ou já foi usado. Comece de novo." });

  const result = await completeChannelOAuth(createAdminClient(), state, parsed.data.code);
  if (!result.ok) return back({ meta: "erro", canal: state.channel, motivo: result.error.slice(0, 240) });

  await revalidateDomain(state.organizationId, [], ["/configuracoes/integracoes/canais"], false);
  return back({ meta: "conectado", canal: state.channel });
}
