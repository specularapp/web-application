import "server-only";
import { listSavedPixKeys } from "@/features/finance/accounts-service";
import { listPaymentConnections } from "@/features/payments/service";
import { listConversationEvents } from "@/features/calendar/service";
import type { ChannelKind } from "@/features/channels/meta";
import { requireOrganization } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { contactStages, starterQuickReplies } from "./defaults";
import { inboxTeam, inboxTemplates, listInboxConversations, listQuickReplies, readInboxAppearance } from "./service";
import { listConversationQuotes } from "@/features/quotes/service";
import { appointmentMessage, quoteEntry } from "./appointments";
import type { InboxContact, InboxConversation, InboxMessage, InboxSample } from "./types";

const paths: Record<ChannelKind, string> = { whatsapp: "/whatsapp", instagram: "/instagram", messenger: "/messenger" };

type Reader = Awaited<ReturnType<typeof requireOrganization>>["supabase"];

/* O nome e a logo da equipe, como o contato vê quem manda: a prévia das mensagens usa. */
async function senderOf(supabase: Reader, organizationId: string) {
  const { data } = await supabase.from("organizations").select("name, logo_url").eq("id", organizationId).maybeSingle();
  return { name: data?.name || "Sua empresa", logoUrl: data?.logo_url ?? null };
}

/* Os compromissos e os orçamentos que nasceram de dentro de cada conversa entram no meio das mensagens dela, na
   ordem do relógio. */
function withRecords(conversations: InboxConversation[], entries: { conversationId: string | null; message: InboxMessage }[]) {
  if (entries.length === 0) return conversations;
  return conversations.map((conversation) => {
    const own = entries.filter((entry) => entry.conversationId === conversation.id).map((entry) => entry.message);
    return own.length === 0 ? conversation : { ...conversation, messages: [...conversation.messages, ...own].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)) };
  });
}

/**
 * A caixa de entrada de verdade do canal, quando a equipe já o conectou na Meta; nula enquanto não conectou, e a página
 * mostra a caixa vazia com o caminho para conectar. As respostas rápidas são da equipe; sem nenhuma salva, valem as de
 * partida, e as etapas do contato são as do produto.
 */
export async function getChannelInbox(channel: ChannelKind): Promise<InboxSample | null> {
  const { supabase, organizationId, user } = await requireOrganization(paths[channel]);
  const { data: connection } = await supabase.from("channel_connections").select("id").eq("organization_id", organizationId).eq("channel", channel).maybeSingle();
  if (!connection) return null;

  const [conversations, team, templates, quickReplies, sender, appearance, pixKeys, payments] = await Promise.all([
    listInboxConversations(supabase, organizationId, channel),
    inboxTeam(supabase, organizationId),
    channel === "whatsapp" ? inboxTemplates(createAdminClient(), organizationId) : Promise.resolve([]),
    listQuickReplies(supabase, organizationId),
    senderOf(supabase, organizationId),
    readInboxAppearance(supabase),
    listSavedPixKeys(supabase, organizationId),
    listPaymentConnections(supabase, organizationId),
  ]);
  const [appointments, quotes] = await Promise.all([listConversationEvents(supabase, organizationId), listConversationQuotes(supabase, organizationId)]);
  const records = [
    ...appointments.map((event) => ({ conversationId: event.conversationId, message: appointmentMessage(event) })),
    ...quotes.map((quote) => ({ conversationId: quote.conversationId, message: quoteEntry(quote) })),
  ];
  return {
    now: new Date().toISOString(),
    me: user.id,
    sender,
    appearance,
    pixKeys,
    paymentProviders: payments.map((entry) => entry.provider),
    team,
    conversations: withRecords(conversations, records),
    templates,
    quickReplies: quickReplies.length > 0 ? quickReplies : starterQuickReplies,
    stages: contactStages,
  };
}

/** As respostas rápidas que a equipe salvou, para a página que as gerencia. Vazia quando ainda valem as de partida. */
export async function getQuickReplies(next: string) {
  const { supabase, organizationId } = await requireOrganization(next);
  return listQuickReplies(supabase, organizationId);
}

const minutesAgo = (now: number, minutes: number) => new Date(now - minutes * 60_000).toISOString();

/**
 * Uma caixa de exemplo, só para o ambiente local e o de homologação (2026-12-14, a pedido: "coloca conversa mock no
 * meu sistema para eu visualizar e testar o agendamento"). Enquanto o canal não está conectado na Meta não existe
 * conversa de verdade, e sem conversa não dá para ver o campo, o agendar e o cartão. As conversas daqui moram só na
 * tela: nada é gravado nas tabelas da caixa, nenhuma conexão é criada e nada sai para a Meta. A pessoa e a equipe
 * são as de verdade, porque o compromisso agendado por aqui vai para a agenda dela. Quem chama confere o ambiente.
 */
export async function getDemoInbox(channel: ChannelKind): Promise<InboxSample> {
  const { supabase, organizationId, user } = await requireOrganization(paths[channel]);
  const [team, sender, appearance, pixKeys, payments] = await Promise.all([inboxTeam(supabase, organizationId), senderOf(supabase, organizationId), readInboxAppearance(supabase), listSavedPixKeys(supabase, organizationId), listPaymentConnections(supabase, organizationId)]);
  const now = Date.now();
  const me = team.find((member) => member.id === user.id)?.name ?? "Você";
  const instagram = channel === "instagram";

  const contact = (id: string, values: Pick<InboxContact, "name" | "company" | "role" | "stage"> & { phone: string; username: string }): InboxContact => ({
    id,
    name: values.name,
    ...(instagram ? { username: values.username } : { phone: values.phone }),
    company: values.company,
    role: values.role,
    city: "São Paulo",
    tags: ["Exemplo"],
    source: instagram ? "instagram" : "organico",
    stage: values.stage,
    createdAt: minutesAgo(now, 3 * 24 * 60),
  });
  const said = (id: string, minutes: number, text: string): InboxMessage => ({ id, author: "contact", kind: "text", text, at: minutesAgo(now, minutes) });
  const answered = (id: string, minutes: number, text: string): InboxMessage => ({ id, author: "agent", authorName: me, kind: "text", text, at: minutesAgo(now, minutes), status: "read" });

  const conversations: InboxConversation[] = [
    {
      id: "exemplo-1",
      contact: contact("exemplo-1:contato", { name: "Marina Duarte", company: "Estúdio Aurora", role: "Sócia", stage: "conversa", phone: "5511988887777", username: "marina.duarte" }),
      status: "aberta",
      assigneeId: user.id,
      developerIds: [],
        soldValue: null,
        negotiationValue: null,
      unread: 1,
      pinned: false,
      starred: false,
      waitingSince: minutesAgo(now, 12),
      windowExpiresAt: new Date(now + 23 * 60 * 60_000).toISOString(),
      handoff: null,
      messages: [
        said("exemplo-1:1", 52, "Oi! Vi o portfólio de vocês e gostei muito do trabalho."),
        answered("exemplo-1:2", 47, "Oi, Marina! Que bom saber disso. Me conta o que você está precisando."),
        said("exemplo-1:3", 12, "Queremos refazer o site do estúdio. Conseguimos marcar uma conversa rápida esta semana? Quinta à tarde é melhor para a gente."),
      ],
    },
    {
      id: "exemplo-2",
      contact: contact("exemplo-2:contato", { name: "Rafael Nogueira", company: "Nogueira Arquitetura", role: "Diretor", stage: "proposta", phone: "5511977776666", username: "rafael.nogueira" }),
      status: "aguardando",
      assigneeId: user.id,
      developerIds: [],
        soldValue: null,
        negotiationValue: null,
      unread: 0,
      pinned: false,
      starred: false,
      waitingSince: null,
      windowExpiresAt: new Date(now + 20 * 60 * 60_000).toISOString(),
      handoff: null,
      messages: [
        said("exemplo-2:1", 260, "Recebi a proposta, obrigado. Vou olhar com calma com o pessoal aqui."),
        answered("exemplo-2:2", 240, "Combinado, Rafael. Se quiser, marcamos uma ligação para tirar as dúvidas."),
      ],
    },
  ];

  return { now: new Date(now).toISOString(), me: user.id, sender, appearance, pixKeys, paymentProviders: payments.map((entry) => entry.provider), team, conversations, templates: [], quickReplies: starterQuickReplies, stages: contactStages };
}
