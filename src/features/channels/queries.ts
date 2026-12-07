import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { hasMeta, hasMetaLogin } from "@/lib/env";
import { siteConfig } from "@/lib/metadata";
import type { ChannelKind } from "./meta";
import { oauthRedirectUri } from "./oauth";
import { listChannels, type ChannelConnection } from "./service";

export type ChannelsSettings = {
  connections: ChannelConnection[];
  canManage: boolean;
  webhookUrl: string;
  oauthRedirectUrl: string;
  metaReady: boolean;
  /** Os canais que este ambiente consegue conectar pelo login da Meta. */
  loginReady: Record<ChannelKind, boolean>;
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
  };
}
