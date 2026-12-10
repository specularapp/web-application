import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { env, hasMeta, hasMetaLogin } from "@/lib/env";
import { company } from "@/lib/company";
import { siteConfig } from "@/lib/metadata";
import type { ChannelKind } from "./meta";
import { oauthRedirectUri } from "./oauth";
import { listChannels, type ChannelConnection } from "./service";
import type { EmbeddedSignupConfig } from "./components/use-embedded-signup";

export type ChannelsSettings = {
  connections: ChannelConnection[];
  canManage: boolean;
  webhookUrl: string;
  oauthRedirectUrl: string;
  metaReady: boolean;
  /** Os canais que este ambiente consegue conectar pelo login da Meta. */
  loginReady: Record<ChannelKind, boolean>;
  /** Os endereços que o painel do app da Meta pede, para copiar. */
  metaUrls: { deauthorize: string; deletion: string; deletionInfo: string; privacy: string; terms: string };
  /** O cadastro incorporado do WhatsApp: o id do app e a configuração são públicos (vão para o SDK no navegador). */
  embeddedSignup: EmbeddedSignupConfig | null;
};

export async function getChannelsSettings(): Promise<ChannelsSettings> {
  const { supabase, organizationId, role } = await requireOrganization("/configuracoes/integracoes/canais");
  return {
    connections: await listChannels(supabase, organizationId),
    canManage: role === "owner" || role === "admin",
    webhookUrl: `${siteConfig.url}/api/webhooks/meta`,
    oauthRedirectUrl: oauthRedirectUri(),
    metaReady: hasMeta(),
    loginReady: { whatsapp: hasMetaLogin("whatsapp"), instagram: hasMetaLogin("instagram"), messenger: hasMetaLogin("messenger") },
    metaUrls: {
      deauthorize: `${siteConfig.url}/api/meta/desautorizar`,
      deletion: `${siteConfig.url}/api/meta/exclusao-de-dados`,
      deletionInfo: `${company.site}/exclusao-de-dados`,
      privacy: `${company.site}/privacidade`,
      terms: `${company.site}/termos`,
    },
    embeddedSignup: embeddedSignupConfig(),
  };
}

function embeddedSignupConfig(): EmbeddedSignupConfig | null {
  if (!hasMetaLogin("whatsapp")) return null;
  const config = env.metaLogin();
  return config.META_APP_ID && config.META_WHATSAPP_CONFIG_ID ? { appId: config.META_APP_ID, configId: config.META_WHATSAPP_CONFIG_ID, version: config.META_GRAPH_VERSION } : null;
}
