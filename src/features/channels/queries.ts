import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { env, hasMetaLogin } from "@/lib/env";
import type { ChannelKind } from "./meta";
import { listChannels, type ChannelConnection } from "./service";
import type { EmbeddedSignupConfig } from "./components/use-embedded-signup";

export type ChannelsSettings = {
  connections: ChannelConnection[];
  canManage: boolean;
  /** Os canais que este ambiente consegue conectar pelo login da Meta. Os endereços que o painel do app da Meta
      pede (webhook, retorno, exclusão) não vão para a tela da equipe: moram em `src/docs/setup.md`. */
  loginReady: Record<ChannelKind, boolean>;
  /** O cadastro incorporado do WhatsApp: o id do app e a configuração são públicos (vão para o SDK no navegador). */
  embeddedSignup: EmbeddedSignupConfig | null;
};

export async function getChannelsSettings(): Promise<ChannelsSettings> {
  const { supabase, organizationId, role } = await requireOrganization("/configuracoes/integracoes/canais");
  return {
    connections: await listChannels(supabase, organizationId),
    canManage: role === "owner" || role === "admin",
    loginReady: { whatsapp: hasMetaLogin("whatsapp"), instagram: hasMetaLogin("instagram"), messenger: hasMetaLogin("messenger") },
    embeddedSignup: embeddedSignupConfig(),
  };
}

function embeddedSignupConfig(): EmbeddedSignupConfig | null {
  if (!hasMetaLogin("whatsapp")) return null;
  const config = env.metaLogin();
  return config.META_APP_ID && config.META_WHATSAPP_CONFIG_ID ? { appId: config.META_APP_ID, configId: config.META_WHATSAPP_CONFIG_ID, version: config.META_GRAPH_VERSION } : null;
}
