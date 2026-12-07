import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { hasMeta } from "@/lib/env";
import { siteConfig } from "@/lib/metadata";
import { listChannels, type ChannelConnection } from "./service";

export type ChannelsSettings = { connections: ChannelConnection[]; canManage: boolean; webhookUrl: string; metaReady: boolean };

export async function getChannelsSettings(): Promise<ChannelsSettings> {
  const { supabase, organizationId, role } = await requireOrganization("/configuracoes/integracoes/canais");
  return {
    connections: await listChannels(supabase, organizationId),
    canManage: role === "owner" || role === "admin",
    webhookUrl: `${siteConfig.url}/api/webhooks/meta`,
    metaReady: hasMeta(),
  };
}
