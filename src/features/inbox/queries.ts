import "server-only";
import type { ChannelKind } from "@/features/channels/meta";
import { requireOrganization } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { sampleQuickReplies, sampleStages } from "./sample-kit";
import { inboxTeam, inboxTemplates, listInboxConversations } from "./service";
import type { InboxSample } from "./types";

const paths: Record<ChannelKind, string> = { whatsapp: "/whatsapp", instagram: "/instagram", messenger: "/messenger" };

/**
 * A caixa de entrada de verdade do canal, quando a equipe já o conectou na Meta; nula enquanto não conectou, e a página
 * segue com a amostra. As respostas rápidas e as etapas ainda não têm tabela e continuam as da amostra.
 */
export async function getChannelInbox(channel: ChannelKind): Promise<InboxSample | null> {
  const { supabase, organizationId, user } = await requireOrganization(paths[channel]);
  const { data: connection } = await supabase.from("channel_connections").select("id").eq("organization_id", organizationId).eq("channel", channel).maybeSingle();
  if (!connection) return null;

  const [conversations, team, templates] = await Promise.all([
    listInboxConversations(supabase, organizationId, channel),
    inboxTeam(supabase, organizationId),
    channel === "whatsapp" ? inboxTemplates(createAdminClient(), organizationId) : Promise.resolve([]),
  ]);
  return {
    now: new Date().toISOString(),
    me: user.id,
    team,
    conversations,
    templates,
    quickReplies: sampleQuickReplies,
    stages: sampleStages,
  };
}
