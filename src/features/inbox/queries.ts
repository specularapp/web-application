import "server-only";
import type { ChannelKind } from "@/features/channels/meta";
import { requireOrganization } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { contactStages, starterQuickReplies } from "./defaults";
import { inboxTeam, inboxTemplates, listInboxConversations, listQuickReplies } from "./service";
import type { InboxSample } from "./types";

const paths: Record<ChannelKind, string> = { whatsapp: "/whatsapp", instagram: "/instagram", messenger: "/messenger" };

/**
 * A caixa de entrada de verdade do canal, quando a equipe já o conectou na Meta; nula enquanto não conectou, e a página
 * mostra a caixa vazia com o caminho para conectar. As respostas rápidas são da equipe; sem nenhuma salva, valem as de
 * partida, e as etapas do contato são as do produto.
 */
export async function getChannelInbox(channel: ChannelKind): Promise<InboxSample | null> {
  const { supabase, organizationId, user } = await requireOrganization(paths[channel]);
  const { data: connection } = await supabase.from("channel_connections").select("id").eq("organization_id", organizationId).eq("channel", channel).maybeSingle();
  if (!connection) return null;

  const [conversations, team, templates, quickReplies] = await Promise.all([
    listInboxConversations(supabase, organizationId, channel),
    inboxTeam(supabase, organizationId),
    channel === "whatsapp" ? inboxTemplates(createAdminClient(), organizationId) : Promise.resolve([]),
    listQuickReplies(supabase, organizationId),
  ]);
  return {
    now: new Date().toISOString(),
    me: user.id,
    team,
    conversations,
    templates,
    quickReplies: quickReplies.length > 0 ? quickReplies : starterQuickReplies,
    stages: contactStages,
  };
}
