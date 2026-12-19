import "server-only";
import { generatePayment } from "@/features/payments/service";
import { readPixCode } from "@/lib/pix";
import { createReceivable, type NewReceivable } from "@/features/payments/reconcile";
import { fetchChannelMedia, fetchInstagramDirect } from "@/features/channels/service";
import { dispatchAutomationEvent } from "@/features/automations/service";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pixCodeOf, richByChannel, richSummary } from "@/features/channels/rich";
import { channelLabels, type ChannelKind, type MetaEvent, type InboundMessage, type WhatsAppTemplate } from "@/features/channels/meta";
import { contactProfileOf, reactThroughChannel, richThroughChannel, sendTemplateThroughChannel, sendThroughChannel, teamOfChannel, whatsappTemplatesOf } from "@/features/channels/service";
import { listTeamMembers } from "@/features/organizations/service";
import { dbMessage } from "@/lib/db/message";
import type { Database, Json } from "@/types/database";
import { APPEARANCE_KEY, appearanceOf, type InboxAppearance } from "./appearance";
import { fillTemplate } from "./inbox";
import type { EditInboxNoteInput, QuickReplyInput, ReactInboxMessageInput, SendInboxRichInput, SendInboxMessageInput, SendInboxTemplateInput, StartInboxConversationInput, UpdateInboxConversationInput } from "./schemas";
import type { DeliveryStatus, InboxConversation, InboxMessage, MessageAuthor, MessageKind, MessageReaction, MessageTemplate, QuickReply, TeamMember } from "./types";

/**
 * A caixa de entrada dos canais da Meta (2026-12-07): as conversas e as mensagens no banco, o que o webhook trouxe e o
 * que a equipe manda. A regra de quem escreve o quê é da RLS (`inbox/20261207150259_create_inbox_tables.sql`): a
 * pessoa grava a mensagem dela nascendo "enviando" e o servidor, com a chave secreta, fala com a Meta e anota a volta.
 * A web (actions) e o aplicativo (`api/v1/conversas`) passam pelas mesmas funções daqui.
 */
export type InboxClient = SupabaseClient<Database>;

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const CONVERSATION_COLUMNS =
  "id, channel, contact_external_id, contact_name, contact_phone, contact_username, contact_email, contact_company, contact_role, contact_city, contact_tags, contact_stage, status, assignee_id, developer_ids, sold_value, negotiation_value, unread, pinned, starred, waiting_since, window_expires_at, last_message_at, created_at, handoff_at, handoff_reason";
const MESSAGE_COLUMNS = "id, conversation_id, external_id, author, author_name, kind, body, status, error, attachment, template, reply_to_id, reactions, created_at";

type ConversationRow = Pick<
  Database["public"]["Tables"]["inbox_conversations"]["Row"],
  | "id"
  | "channel"
  | "contact_external_id"
  | "contact_name"
  | "contact_phone"
  | "contact_username"
  | "contact_email"
  | "contact_company"
  | "contact_role"
  | "contact_city"
  | "contact_tags"
  | "contact_stage"
  | "status"
  | "assignee_id"
  | "developer_ids"
  | "sold_value"
  | "negotiation_value"
  | "unread"
  | "pinned"
  | "starred"
  | "waiting_since"
  | "window_expires_at"
  | "last_message_at"
  | "created_at"
  | "handoff_at"
  | "handoff_reason"
>;
type MessageRow = Pick<
  Database["public"]["Tables"]["inbox_messages"]["Row"],
  "id" | "conversation_id" | "external_id" | "author" | "author_name" | "kind" | "body" | "status" | "error" | "attachment" | "template" | "reply_to_id" | "reactions" | "created_at"
>;

/* As reações guardadas no jsonb: só as de forma certa, para um dado torto não derrubar a conversa. */
function reactionsOf(value: Json | null | undefined): MessageReaction[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const item = entry && typeof entry === "object" && !Array.isArray(entry) ? (entry as Record<string, unknown>) : null;
    if (!item || (item.from !== "agent" && item.from !== "contact") || typeof item.emoji !== "string" || !item.emoji) return [];
    return [{ from: item.from, emoji: item.emoji, ...(typeof item.by === "string" && item.by ? { by: item.by } : {}) }];
  });
}

const MESSAGE_KINDS: MessageKind[] = ["text", "image", "audio", "document", "template", "note"];
const DELIVERY: DeliveryStatus[] = ["sending", "sent", "delivered", "read", "failed"];

const object = (value: Json | null): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

function toMessage(row: MessageRow, byId: Map<string, MessageRow>): InboxMessage {
  const author: MessageAuthor = row.author === "contact" || row.author === "system" ? row.author : "agent";
  const kind = MESSAGE_KINDS.includes(row.kind as MessageKind) ? (row.kind as MessageKind) : "text";
  const attachment = object(row.attachment);
  const template = object(row.template);
  const quoted = row.reply_to_id ? byId.get(row.reply_to_id) : undefined;
  return {
    id: row.id,
    author,
    ...(row.author_name ? { authorName: row.author_name } : {}),
    kind,
    text: row.body,
    at: row.created_at,
    ...(row.status && DELIVERY.includes(row.status as DeliveryStatus) ? { status: row.status as DeliveryStatus } : {}),
    /* A mídia que chegou pela Meta abre pela rota da caixa, que baixa com o token da conexão (2026-12-18, a pedido:
       "imagem não está renderizando"); o endereço de fora nunca vai para a tela. */
    ...(row.attachment ? { attachment: { name: String(attachment.name ?? "Anexo"), size: Number(attachment.size) || 0, ...(typeof attachment.media_id === "string" || typeof attachment.url === "string" ? { url: `/api/inbox/midia/${row.id}` } : {}) } } : {}),
    ...(reactionsOf(row.reactions).length > 0 ? { reactions: reactionsOf(row.reactions) } : {}),
    ...(quoted ? { replyTo: { id: quoted.id, text: quoted.body, author: quoted.author === "contact" ? "contact" : "agent", kind: MESSAGE_KINDS.includes(quoted.kind as MessageKind) ? (quoted.kind as MessageKind) : "text", ...(quoted.attachment ? { attachment: { name: String(object(quoted.attachment).name ?? "Anexo"), size: Number(object(quoted.attachment).size) || 0 } } : {}) } } : {}),
    ...(row.template
      ? {
          template: {
            header: typeof template.header === "string" ? template.header : undefined,
            footer: typeof template.footer === "string" ? template.footer : undefined,
            buttons: Array.isArray(template.buttons) ? template.buttons.filter((button): button is string => typeof button === "string") : undefined,
            rich: typeof template.rich === "string" ? template.rich : undefined,
            amount: typeof template.amount === "number" ? template.amount : undefined,
            code: typeof template.code === "string" ? template.code : undefined,
          },
        }
      : {}),
  };
}

function toConversation(row: ConversationRow, messages: InboxMessage[]): InboxConversation {
  const status = row.status === "aguardando" || row.status === "resolvida" ? row.status : "aberta";
  return {
    id: row.id,
    contact: {
      id: `${row.id}:contato`,
      name: row.contact_name || (row.contact_username ? `@${row.contact_username}` : row.contact_phone ? `+${row.contact_phone}` : `Contato do ${channelLabels[row.channel]}`),
      ...(row.contact_phone ? { phone: row.contact_phone } : {}),
      ...(row.contact_username ? { username: row.contact_username } : {}),
      ...(row.contact_email ? { email: row.contact_email } : {}),
      ...(row.contact_company ? { company: row.contact_company } : {}),
      ...(row.contact_role ? { role: row.contact_role } : {}),
      ...(row.contact_city ? { city: row.contact_city } : {}),
      tags: row.contact_tags,
      source: row.channel === "instagram" ? "instagram" : "organico",
      stage: row.contact_stage,
      createdAt: row.created_at,
    },
    status,
    assigneeId: row.assignee_id,
    developerIds: row.developer_ids ?? [],
    soldValue: row.sold_value,
    negotiationValue: row.negotiation_value,
    unread: row.unread,
    pinned: row.pinned,
    starred: row.starred,
    waitingSince: row.waiting_since,
    windowExpiresAt: row.window_expires_at,
    handoff: row.handoff_at ? { at: row.handoff_at, reason: row.handoff_reason } : null,
    messages,
  };
}

/* Quem responde à mão assume a conversa: a partir dali as automações não respondem mais por cima da pessoa. */
async function takeOver(client: InboxClient, conversationId: string, reason: string) {
  await client.from("inbox_conversations").update({ handoff_at: new Date().toISOString(), handoff_reason: reason }).eq("id", conversationId).is("handoff_at", null);
}

const CONVERSATION_LIMIT = 200;
const MESSAGE_LIMIT = 5000;

/** As conversas mais recentes do canal, com as mensagens de cada uma em ordem. */
export async function listInboxConversations(client: InboxClient, organizationId: string, channel: ChannelKind): Promise<InboxConversation[]> {
  const { data: rows, error } = await client
    .from("inbox_conversations")
    .select(CONVERSATION_COLUMNS)
    .eq("organization_id", organizationId)
    .eq("channel", channel)
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .limit(CONVERSATION_LIMIT);
  if (error || !rows || rows.length === 0) return [];

  const { data: messageRows } = await client
    .from("inbox_messages")
    .select(MESSAGE_COLUMNS)
    .eq("organization_id", organizationId)
    .is("deleted_at", null)
    .in(
      "conversation_id",
      rows.map((row) => row.id),
    )
    .order("created_at", { ascending: false })
    .limit(MESSAGE_LIMIT);
  /* As mais recentes primeiro, para o teto cortar as antigas; a conversa mostra em ordem. */
  const ordered = (messageRows ?? []).toReversed();
  const byId = new Map(ordered.map((row) => [row.id, row]));
  const grouped = new Map<string, InboxMessage[]>();
  for (const row of ordered) {
    const list = grouped.get(row.conversation_id) ?? [];
    list.push(toMessage(row, byId));
    grouped.set(row.conversation_id, list);
  }
  return rows.map((row) => toConversation(row, grouped.get(row.id) ?? []));
}

/** A equipe como a caixa de entrada mostra: quem pode ser responsável por uma conversa. */
export async function inboxTeam(client: InboxClient, organizationId: string): Promise<TeamMember[]> {
  const members = await listTeamMembers(client, organizationId);
  return members.map((member) => ({ id: member.userId, name: member.name || member.email || "Pessoa da equipe", role: member.headline || "Equipe", avatarUrl: member.avatarUrl }));
}

const templateId = (template: WhatsAppTemplate) => `${template.name}:${template.language}`;

const toTemplate = (template: WhatsAppTemplate): MessageTemplate => ({
  id: templateId(template),
  name: template.name,
  category: template.category === "MARKETING" ? "MARKETING" : "UTILITY",
  body: template.body,
  variables: Array.from({ length: template.variables }, (_, index) => `variável ${index + 1}`),
  ...(template.header ? { header: template.header } : {}),
  ...(template.footer ? { footer: template.footer } : {}),
  ...(template.buttons.length > 0 ? { buttons: template.buttons } : {}),
});

/** Os modelos aprovados do WhatsApp da equipe, no formato da caixa de entrada. */
export async function inboxTemplates(admin: InboxClient, organizationId: string): Promise<MessageTemplate[]> {
  return (await whatsappTemplatesOf(admin, organizationId)).map(toTemplate);
}

/* ---------- O que a equipe faz ---------- */

export type Author = { userId: string; name: string };

const recipientOf = (conversation: Pick<ConversationRow, "channel" | "contact_phone" | "contact_external_id">) =>
  conversation.channel === "whatsapp" ? (conversation.contact_phone ?? conversation.contact_external_id) : conversation.contact_external_id;

const windowOpen = (expiresAt: string | null) => expiresAt !== null && Date.parse(expiresAt) > Date.now();

async function readConversation(client: InboxClient, organizationId: string, id: string) {
  const { data } = await client.from("inbox_conversations").select(CONVERSATION_COLUMNS).eq("organization_id", organizationId).eq("id", id).maybeSingle();
  return data;
}

/* Grava a volta da Meta na mensagem que saiu: enviada com o id dela, ou não entregue com o motivo. */
async function settle(admin: InboxClient, messageId: string, sent: Awaited<ReturnType<typeof sendThroughChannel>>) {
  const values = sent.ok ? { status: "sent", external_id: sent.messageId, error: null } : { status: "failed", error: sent.error.slice(0, 300) };
  const { data } = await admin.from("inbox_messages").update(values).eq("id", messageId).select(MESSAGE_COLUMNS).single();
  return data;
}

export type SentMessage = { message: InboxMessage; error: string | null };

/** Uma mensagem de texto (ou uma nota interna, que não sai do sistema) numa conversa. */
export async function sendInboxMessage(client: InboxClient, admin: InboxClient, organizationId: string, author: Author, input: SendInboxMessageInput): Promise<Result<SentMessage>> {
  const conversation = await readConversation(client, organizationId, input.conversationId);
  if (!conversation) return { ok: false, error: "Conversa não encontrada." };
  const label = channelLabels[conversation.channel];
  if (input.mode === "text" && !windowOpen(conversation.window_expires_at)) {
    return { ok: false, error: conversation.channel === "whatsapp" ? "A janela de 24 horas fechou: para falar com o contato, mande um modelo aprovado." : `O ${label} só deixa responder até 24 horas depois da última mensagem do contato.` };
  }

  let replyExternal: string | null = null;
  if (input.replyToId) {
    const { data: quoted } = await client.from("inbox_messages").select("external_id").eq("conversation_id", conversation.id).eq("id", input.replyToId).maybeSingle();
    replyExternal = quoted?.external_id ?? null;
  }

  const note = input.mode === "note";
  const { data: created, error } = await client
    .from("inbox_messages")
    .insert({
      organization_id: organizationId,
      conversation_id: conversation.id,
      author: "agent",
      author_id: author.userId,
      author_name: author.name.slice(0, 120),
      kind: note ? "note" : "text",
      body: input.text,
      status: note ? null : "sending",
      reply_to_id: input.replyToId ?? null,
    })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error || !created) return { ok: false, error: dbMessage(error, "Não deu para guardar a mensagem. Tente de novo em instantes.") };
  if (note) return { ok: true, data: { message: toMessage(created, new Map()), error: null } };

  const sent = await sendThroughChannel(admin, organizationId, conversation.channel, recipientOf(conversation), input.text, replyExternal);
  if (sent.ok) await takeOver(client, conversation.id, "Respondida pela equipe");
  const settled = (await settle(admin, created.id, sent)) ?? created;
  return { ok: true, data: { message: toMessage(settled, new Map()), error: sent.ok ? null : sent.error } };
}

/** Manda de novo uma mensagem que não saiu. */
export async function retryInboxMessage(client: InboxClient, admin: InboxClient, organizationId: string, messageId: string): Promise<Result<SentMessage>> {
  const { data: message } = await client.from("inbox_messages").select(`${MESSAGE_COLUMNS}, author_id`).eq("organization_id", organizationId).eq("id", messageId).maybeSingle();
  if (!message || message.author !== "agent" || message.status !== "failed" || message.kind !== "text") return { ok: false, error: "Só dá para reenviar uma mensagem de texto que não saiu." };
  if (message.template && typeof (message.template as Record<string, unknown>).rich === "string") return { ok: false, error: "Mande de novo pelo botão de anexar: essa mensagem não é só texto." };
  const conversation = await readConversation(client, organizationId, message.conversation_id);
  if (!conversation) return { ok: false, error: "Conversa não encontrada." };
  if (!windowOpen(conversation.window_expires_at)) return { ok: false, error: "A janela de 24 horas fechou: a mensagem não pode mais sair." };

  await admin.from("inbox_messages").update({ status: "sending", error: null }).eq("id", message.id);
  const sent = await sendThroughChannel(admin, organizationId, conversation.channel, recipientOf(conversation), message.body);
  const settled = (await settle(admin, message.id, sent)) ?? message;
  return { ok: true, data: { message: toMessage(settled, new Map()), error: sent.ok ? null : sent.error } };
}

/**
 * Uma mensagem além do texto numa conversa (2026-12-14): o Pix e o botão com link. Fica guardada com o texto e os botões que o balão mostra, e sai pela
 * Meta como o tipo de verdade. Dentro da janela de 24 horas, como o texto.
 */
export async function sendInboxRich(client: InboxClient, admin: InboxClient, organizationId: string, author: Author, input: SendInboxRichInput): Promise<Result<SentMessage & { fallback: boolean; qrError: string | null; receivableError: string | null }>> {
  const conversation = await readConversation(client, organizationId, input.conversationId);
  if (!conversation) return { ok: false, error: "Conversa não encontrada." };
  if (!richByChannel[conversation.channel].includes(input.message.type)) return { ok: false, error: `O ${channelLabels[conversation.channel]} não manda esse tipo de mensagem.` };
  if (!windowOpen(conversation.window_expires_at)) {
    return { ok: false, error: conversation.channel === "whatsapp" ? "A janela de 24 horas fechou: para falar com o contato, mande um modelo aprovado." : `O ${channelLabels[conversation.channel]} só deixa responder até 24 horas depois da última mensagem do contato.` };
  }

  /* A cobrança gerada na conta de recebimento da equipe (2026-12-15): o Pix do Mercado Pago traz o código, e o link de
     pagamento traz o endereço do provedor. Falhou, nada sai para o contato. */
  let message = input.message;
  let payment: { provider: string; id: string; reference: string } | null = null;
  if (message.type === "pix" && message.provider) {
    const generated = await generatePayment(admin, organizationId, { provider: message.provider, kind: "pix", amount: message.amount, title: message.description || `Pix para ${conversation.contact_name || "o cliente"}`, payerEmail: message.payerEmail, payerName: conversation.contact_name || null });
    if (!generated.ok) return generated;
    /* O código do Mercado Pago traz a chave da conta: com ela, o Pix sai no cartão de pagamento do WhatsApp, e não como
       texto (2026-12-18, a pedido: "Pix não envia certo nativamente"). Sem chave no código, sai como texto. */
    const read = generated.data.code ? readPixCode(generated.data.code) : null;
    message = { ...message, code: generated.data.code ?? undefined, key: read?.key ?? "", keyType: read?.keyType ?? message.keyType, merchantName: read?.merchantName.slice(0, 25) ?? "", merchantCity: read?.merchantCity.slice(0, 15) ?? "" };
    payment = { provider: generated.data.provider, id: generated.data.externalId, reference: generated.data.reference };
  }
  if (message.type === "link" && message.payment) {
    const generated = await generatePayment(admin, organizationId, { provider: message.payment.provider, kind: "link", amount: message.payment.amount, title: message.text.slice(0, 120) });
    if (!generated.ok) return generated;
    if (!generated.data.url) return { ok: false, error: "O provedor não devolveu o link de pagamento." };
    message = { ...message, url: generated.data.url };
    payment = { provider: generated.data.provider, id: generated.data.externalId, reference: generated.data.reference };
  }

  /* O identificador do pedido no Pix e do BR Code: letras e números, único por mensagem. */
  const reference = `spc${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const summary = richSummary(message, reference);
  const { data: created, error } = await client
    .from("inbox_messages")
    .insert({
      organization_id: organizationId,
      conversation_id: conversation.id,
      author: "agent",
      author_id: author.userId,
      author_name: author.name.slice(0, 120),
      kind: "text",
      body: summary.text.slice(0, 4096),
      status: "sending",
      template: {
        footer: summary.footer ?? null,
        buttons: summary.buttons,
        rich: message.type,
        reference,
        /* O Pix guarda o valor e o código: a conversa desenha o cartão do Pix com eles. */
        ...(message.type === "pix" ? { amount: message.amount, code: pixCodeOf(message, reference) } : {}),
        ...(message.type === "link" && message.payment ? { amount: message.payment.amount } : {}),
        ...(payment ? { payment } : {}),
      },
    })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error || !created) return { ok: false, error: dbMessage(error, "Não deu para guardar a mensagem. Tente de novo em instantes.") };

  const sent = await richThroughChannel(admin, organizationId, conversation.channel, recipientOf(conversation), message, reference);
  if (sent.ok) await takeOver(client, conversation.id, "Respondida pela equipe");
  const settled = (await settle(admin, created.id, sent)) ?? created;
  const qrError = sent.ok && "qr" in sent && sent.qr && !sent.qr.ok ? (sent.qr.error ?? "A Meta não aceitou a imagem.") : null;

  /* Todo Pix e todo link com valor que saiu vira conta a receber e movimentação de recebimento (2026-12-18, a pedido:
     "quando é gerado um Pix na conversa, precisa criar por padrão um contas a receber"). */
  let receivableError: string | null = null;
  if (sent.ok && (message.type === "pix" || message.payment)) {
    const created = await createReceivable(client, admin, organizationId, author.userId, {
      provider: (payment?.provider as NewReceivable["provider"] | undefined) ?? "chave",
      kind: message.type,
      reference: payment?.reference ?? reference,
      externalId: payment?.id ?? null,
      amount: message.type === "pix" ? message.amount : (message.payment?.amount ?? 0),
      title: message.type === "pix" ? message.description || "Pix" : message.text,
      contactName: conversation.contact_name || "",
      channelName: channelLabels[conversation.channel],
      howToPay: message.type === "pix" ? pixCodeOf(message, reference) : message.url,
      conversationId: conversation.id,
    });
    if (!created.ok) receivableError = created.error;
  }
  return { ok: true, data: { message: toMessage(settled, new Map()), error: sent.ok ? null : sent.error, fallback: sent.ok && Boolean(sent.fallback), qrError, receivableError } };
}

/* A mensagem e a conversa dela, lidas pela sessão (a policy de leitura confere a equipe), mais se a pessoa escreve. */
async function messageInTeam(client: InboxClient, organizationId: string, messageId: string) {
  const [{ data: message }, { data: writes }] = await Promise.all([
    client.from("inbox_messages").select(`${MESSAGE_COLUMNS}, author_id, deleted_at`).eq("organization_id", organizationId).eq("id", messageId).maybeSingle(),
    client.rpc("can_write", { p_organization_id: organizationId }),
  ]);
  if (!message || message.deleted_at) return { ok: false as const, error: "Mensagem não encontrada." };
  if (!writes) return { ok: false as const, error: "Seu acesso nesta equipe é só de leitura." };
  return { ok: true as const, message };
}

/**
 * A equipe reage a uma mensagem do contato (2026-12-14): a reação sai pela Meta e só depois é gravada, para a conversa
 * nunca mostrar uma reação que o contato não viu. Uma reação da equipe por mensagem, como no WhatsApp: reagir de novo
 * troca, e o emoji vazio tira. Só mensagem do contato, que é o que o WhatsApp aceita.
 */
export async function reactToInboxMessage(client: InboxClient, admin: InboxClient, organizationId: string, author: Author, input: ReactInboxMessageInput): Promise<Result<{ reactions: MessageReaction[] }>> {
  const found = await messageInTeam(client, organizationId, input.messageId);
  if (!found.ok) return found;
  const { message } = found;
  if (message.author !== "contact") return { ok: false, error: "Só dá para reagir às mensagens do contato." };
  const conversation = await readConversation(client, organizationId, message.conversation_id);
  if (!conversation) return { ok: false, error: "Conversa não encontrada." };

  const current = reactionsOf(message.reactions);
  const mine = current.find((reaction) => reaction.from === "agent");
  const emoji = input.emoji || null;
  if ((mine?.emoji ?? null) === emoji) return { ok: true, data: { reactions: current } };

  if (message.external_id) {
    const sent = await reactThroughChannel(admin, organizationId, conversation.channel, recipientOf(conversation), message.external_id, emoji);
    if (!sent.ok) return { ok: false, error: emoji ? sent.error : `Não deu para tirar a reação. ${sent.error}` };
  }

  const reactions = [...current.filter((reaction) => reaction.from !== "agent"), ...(emoji ? [{ from: "agent" as const, emoji, by: author.name.slice(0, 120) }] : [])];
  const { error } = await admin.from("inbox_messages").update({ reactions: reactions.map((reaction) => ({ ...reaction, at: new Date().toISOString() })) }).eq("id", message.id);
  if (error) return { ok: false, error: dbMessage(error, "A reação saiu, mas não deu para guardar. Atualize a conversa.") };
  return { ok: true, data: { reactions } };
}

/**
 * Apagar uma mensagem no Specular: ela sai da conversa para a equipe toda e a linha fica marcada, para o histórico.
 * Nem o WhatsApp nem o Instagram apagam no aparelho do contato pela API, e a tela diz isso antes de apagar.
 */
export async function removeInboxMessage(client: InboxClient, admin: InboxClient, organizationId: string, author: Author, messageId: string): Promise<Result<undefined>> {
  const found = await messageInTeam(client, organizationId, messageId);
  if (!found.ok) return found;
  if (found.message.author === "system") return { ok: false, error: "Esse aviso da conversa não sai." };
  const { error } = await admin.from("inbox_messages").update({ deleted_at: new Date().toISOString(), deleted_by: author.userId }).eq("id", found.message.id).is("deleted_at", null);
  if (error) return { ok: false, error: dbMessage(error, "Não deu para apagar a mensagem. Tente de novo em instantes.") };
  return { ok: true, data: undefined };
}

/** Corrigir o texto de uma nota interna, que não sai do sistema. Só quem escreveu a nota corrige. */
export async function editInboxNote(client: InboxClient, admin: InboxClient, organizationId: string, author: Author, input: EditInboxNoteInput): Promise<Result<{ text: string }>> {
  const found = await messageInTeam(client, organizationId, input.messageId);
  if (!found.ok) return found;
  if (found.message.kind !== "note") return { ok: false, error: "Só a nota interna pode ser editada." };
  if (found.message.author_id !== author.userId) return { ok: false, error: "Só quem escreveu a nota pode editar." };
  const { error } = await admin.from("inbox_messages").update({ body: input.text }).eq("id", found.message.id);
  if (error) return { ok: false, error: dbMessage(error, "Não deu para salvar a nota. Tente de novo em instantes.") };
  return { ok: true, data: { text: input.text } };
}

/* O modelo pelo id `nome:idioma`, dos aprovados na conta: o corpo vem da Meta, nunca do que a tela mandou. */
async function findTemplate(admin: InboxClient, organizationId: string, id: string) {
  const templates = await whatsappTemplatesOf(admin, organizationId);
  return templates.find((template) => templateId(template) === id) ?? null;
}

async function sendTemplateIn(client: InboxClient, admin: InboxClient, organizationId: string, author: Author, conversation: ConversationRow, template: WhatsAppTemplate, values: string[]): Promise<Result<SentMessage>> {
  if (values.length !== template.variables) return { ok: false, error: `O modelo pede ${template.variables} ${template.variables === 1 ? "variável" : "variáveis"}.` };
  const { data: created, error } = await client
    .from("inbox_messages")
    .insert({
      organization_id: organizationId,
      conversation_id: conversation.id,
      author: "agent",
      author_id: author.userId,
      author_name: template.name.slice(0, 120),
      kind: "template",
      body: fillTemplate(template.body, values).slice(0, 4096),
      status: "sending",
      template: { header: template.header ?? null, footer: template.footer ?? null, buttons: template.buttons },
    })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error || !created) return { ok: false, error: dbMessage(error, "Não deu para guardar a mensagem. Tente de novo em instantes.") };
  const sent = await sendTemplateThroughChannel(admin, organizationId, recipientOf(conversation), { name: template.name, language: template.language, values });
  if (sent.ok) await takeOver(client, conversation.id, "Respondida pela equipe");
  const settled = (await settle(admin, created.id, sent)) ?? created;
  return { ok: true, data: { message: toMessage(settled, new Map()), error: sent.ok ? null : sent.error } };
}

/** Um modelo aprovado numa conversa do WhatsApp, com a janela aberta ou fechada. */
export async function sendInboxTemplate(client: InboxClient, admin: InboxClient, organizationId: string, author: Author, input: SendInboxTemplateInput): Promise<Result<SentMessage>> {
  const conversation = await readConversation(client, organizationId, input.conversationId);
  if (!conversation) return { ok: false, error: "Conversa não encontrada." };
  if (conversation.channel !== "whatsapp") return { ok: false, error: "Modelos aprovados são só do WhatsApp." };
  const template = await findTemplate(admin, organizationId, input.templateId);
  if (!template) return { ok: false, error: "Esse modelo não está aprovado na conta do WhatsApp." };
  return sendTemplateIn(client, admin, organizationId, author, conversation, template, input.values);
}

/** Abre uma conversa nova no WhatsApp, que só começa por modelo aprovado. Número que já tem conversa reaproveita ela. */
export async function startInboxConversation(client: InboxClient, admin: InboxClient, organizationId: string, author: Author, input: StartInboxConversationInput): Promise<Result<{ conversation: InboxConversation; error: string | null }>> {
  const phone = input.phone.length <= 11 ? `55${input.phone}` : input.phone;
  const template = await findTemplate(admin, organizationId, input.templateId);
  if (!template) return { ok: false, error: "Esse modelo não está aprovado na conta do WhatsApp." };

  const { data: existing } = await client.from("inbox_conversations").select(CONVERSATION_COLUMNS).eq("organization_id", organizationId).eq("channel", "whatsapp").or(`contact_phone.eq.${phone},contact_external_id.eq.${phone}`).maybeSingle();
  let conversation = existing;
  if (!conversation) {
    const { data, error } = await client
      .from("inbox_conversations")
      .insert({ organization_id: organizationId, channel: "whatsapp", contact_external_id: phone, contact_phone: phone, contact_name: input.name, assignee_id: author.userId })
      .select(CONVERSATION_COLUMNS)
      .single();
    if (error || !data) return { ok: false, error: dbMessage(error, "Não deu para abrir a conversa. Tente de novo em instantes.") };
    conversation = data;
  }

  const sent = await sendTemplateIn(client, admin, organizationId, author, conversation, template, input.values);
  if (!sent.ok) return sent;
  const fresh = (await readConversation(client, organizationId, conversation.id)) ?? conversation;
  return { ok: true, data: { conversation: toConversation(fresh, [sent.data.message]), error: sent.data.error } };
}

/**
 * Um modelo aprovado para um número, pelo servidor (2026-12-09, para as transmissões): abre a conversa do número ou
 * reaproveita a que existe, e a mensagem entra nela como qualquer modelo mandado pela caixa de entrada, com a situação
 * de entrega atualizada pelo webhook. O modelo chega pronto, para cada destinatário não custar uma ida à Meta.
 */
export async function sendTemplateToPhone(admin: InboxClient, organizationId: string, author: Author, contact: { phone: string; name: string }, template: WhatsAppTemplate, values: string[]): Promise<{ messageId: string | null; error: string | null }> {
  const phone = contact.phone;
  const { data: existing } = await admin.from("inbox_conversations").select(CONVERSATION_COLUMNS).eq("organization_id", organizationId).eq("channel", "whatsapp").or(`contact_phone.eq.${phone},contact_external_id.eq.${phone}`).limit(1).maybeSingle();
  let conversation = existing;
  if (!conversation) {
    const { data, error } = await admin
      .from("inbox_conversations")
      .insert({ organization_id: organizationId, channel: "whatsapp", contact_external_id: phone, contact_phone: phone, contact_name: contact.name.slice(0, 120), assignee_id: author.userId })
      .select(CONVERSATION_COLUMNS)
      .single();
    if (error || !data) return { messageId: null, error: dbMessage(error, "Não deu para abrir a conversa.") };
    conversation = data;
  }
  const sent = await sendTemplateIn(admin, admin, organizationId, author, conversation, template, values);
  if (!sent.ok) return { messageId: null, error: sent.error };
  return { messageId: sent.data.message.id, error: sent.data.error };
}

/** O que é da equipe na conversa: situação, responsável, fixar, favoritar e lida. */
export async function updateInboxConversation(client: InboxClient, organizationId: string, input: UpdateInboxConversationInput): Promise<Result<undefined>> {
  const values: Database["public"]["Tables"]["inbox_conversations"]["Update"] = {};
  if (input.status) values.status = input.status;
  if (input.assigneeId !== undefined) {
    values.assignee_id = input.assigneeId;
    if (input.assigneeId) values.waiting_since = null;
  }
  if (input.developerIds !== undefined) values.developer_ids = [...new Set(input.developerIds)];
  if (input.soldValue !== undefined) values.sold_value = input.soldValue;
  if (input.negotiationValue !== undefined) values.negotiation_value = input.negotiationValue;
  if (input.pinned !== undefined) values.pinned = input.pinned;
  if (input.starred !== undefined) values.starred = input.starred;
  if (input.unread !== undefined) values.unread = input.unread;
  if (input.stage) values.contact_stage = input.stage;
  if (input.tags) values.contact_tags = [...new Set(input.tags)];
  if (input.handoff !== undefined) {
    values.handoff_at = input.handoff ? new Date().toISOString() : null;
    values.handoff_reason = input.handoff ? "Assumida pela equipe" : null;
  }
  const { data, error } = await client.from("inbox_conversations").update(values).eq("organization_id", organizationId).eq("id", input.id).select("id").maybeSingle();
  if (error) return { ok: false, error: dbMessage(error, "Não deu para mudar a conversa agora.") };
  if (!data) return { ok: false, error: "Conversa não encontrada." };
  return { ok: true, data: undefined };
}

/* ---------- O que chega pelo webhook (chave secreta) ---------- */

const RANK: Record<string, number> = { sending: 0, sent: 1, delivered: 2, read: 3 };
const lowerThan = (status: "sent" | "delivered" | "read") => Object.keys(RANK).filter((key) => RANK[key] < RANK[status]);

/* Os ids entram num filtro `or` do PostgREST: só passa o que não tem vírgula, parêntese nem aspas. */
const SAFE_ID = /^[\w.:-]{1,128}$/;

async function conversationFor(admin: InboxClient, organizationId: string, event: InboundMessage) {
  if (!SAFE_ID.test(event.contactId) || (event.contactPhone && !SAFE_ID.test(event.contactPhone))) return null;
  const filter = event.contactPhone ? `contact_external_id.eq.${event.contactId},contact_phone.eq.${event.contactPhone}` : `contact_external_id.eq.${event.contactId}`;
  const { data: found } = await admin.from("inbox_conversations").select("id, contact_name, contact_username").eq("organization_id", organizationId).eq("channel", event.channel).or(filter).limit(1).maybeSingle();
  if (found) {
    if (event.contactName && !found.contact_name) await admin.from("inbox_conversations").update({ contact_name: event.contactName }).eq("id", found.id);
    return found.id;
  }

  const profile = event.channel === "whatsapp" ? { name: event.contactName, username: null } : await contactProfileOf(admin, organizationId, event.channel, event.contactId);
  const { data: created, error } = await admin
    .from("inbox_conversations")
    .insert({ organization_id: organizationId, channel: event.channel, contact_external_id: event.contactId, contact_phone: event.contactPhone, contact_name: event.contactName || profile.name, contact_username: profile.username })
    .select("id")
    .single();
  if (created) return created.id;
  /* Duas entregas da mesma primeira mensagem ao mesmo tempo: a outra criou a conversa. */
  if (error?.code === "23505") {
    const { data } = await admin.from("inbox_conversations").select("id").eq("organization_id", organizationId).eq("channel", event.channel).eq("contact_external_id", event.contactId).maybeSingle();
    return data?.id ?? null;
  }
  return null;
}

/** `handedOff`: a conversa está com uma pessoa, e as automações não devem responder. */
export type RecordedMessage = InboundMessage & { organizationId: string; handedOff?: boolean };

/**
 * Grava no banco o que o webhook da Meta trouxe e devolve as mensagens novas (com a equipe), para as automações. A
 * reentrega da mesma mensagem não duplica (o id da Meta é único na conversa) e não volta na lista; a situação de
 * entrega só avança (enviada, entregue, lida), e "não entregue" vale só para o que ainda não foi entregue.
 */
export async function recordMetaEvents(admin: InboxClient, events: MetaEvent[]): Promise<RecordedMessage[]> {
  const teams = new Map<string, string | null>();
  const teamOf = async (channel: ChannelKind, accountId: string) => {
    const key = `${channel}:${accountId}`;
    if (!teams.has(key)) teams.set(key, await teamOfChannel(admin, channel, accountId));
    return teams.get(key) ?? null;
  };

  /* Sem as tabelas neste ambiente (migração ainda não aplicada), nada é gravado, mas as automações seguem recebendo. */
  const { error: missing } = await admin.from("inbox_conversations").select("id").limit(1);

  const recorded: RecordedMessage[] = [];
  /* O histórico da coexistência é antigo: as conversas que ele tocou não ficam com centenas de não lidas. */
  const historyTouched = new Map<string, string>();
  for (const event of events) {
    if (event.type === "account_removed") {
      await removeConnectionsOf(admin, event.accountId);
      continue;
    }
    const organizationId = await teamOf(event.channel, event.accountId);
    if (!organizationId) continue;
    if (missing) {
      if (event.type === "message") recorded.push({ ...event, organizationId });
      continue;
    }

    if (event.type === "echo" || event.type === "history") {
      const fromTeam = event.type === "echo" || event.fromBusiness;
      const conversationId = await conversationFor(admin, organizationId, { type: "message", channel: event.channel, accountId: event.accountId, contactId: event.contactId, contactPhone: event.channel === "whatsapp" && /^[0-9]{8,15}$/.test(event.contactId) ? event.contactId : null, contactName: "", messageId: event.messageId, at: event.at, kind: event.kind, text: event.text, attachment: event.attachment, replyTo: null });
      if (!conversationId) continue;
      const { error } = await admin.from("inbox_messages").insert({
        organization_id: organizationId,
        conversation_id: conversationId,
        external_id: event.messageId,
        author: fromTeam ? "agent" : "contact",
        author_name: fromTeam ? (event.channel === "instagram" ? "Instagram" : "WhatsApp Business") : "",
        kind: event.kind,
        body: event.text,
        status: fromTeam ? "sent" : null,
        attachment: event.attachment ? { name: event.attachment.name, mime: event.attachment.mime, ...(event.attachment.mediaId ? { media_id: event.attachment.mediaId } : {}), ...(event.attachment.url ? { url: event.attachment.url } : {}) } : null,
        created_at: event.at,
      });
      if (error) {
        if (error.code !== "23505") console.error("mensagem da coexistência não gravou:", error.message);
        continue;
      }
      /* Quem respondeu pelo celular assumiu a conversa: a automação não responde por cima. */
      if (event.type === "echo") await takeOver(admin, conversationId, "Respondida pelo app do WhatsApp Business");
      else if ((historyTouched.get(conversationId) ?? "") < event.at) historyTouched.set(conversationId, event.at);
      continue;
    }

    if (event.type === "contact_sync") {
      if (!event.removed && event.name) {
        await admin.from("inbox_conversations").update({ contact_name: event.name }).eq("organization_id", organizationId).eq("channel", "whatsapp").eq("contact_external_id", event.contactId).eq("contact_name", "");
      }
      continue;
    }

    /* O contato reagiu ou tirou a reação: a mensagem é achada pelo id dela na Meta, dentro da equipe. */
    if (event.type === "reaction") {
      const { data: target } = await admin.from("inbox_messages").select("id, reactions").eq("organization_id", organizationId).eq("external_id", event.messageId).limit(1).maybeSingle();
      if (!target) continue;
      const kept = reactionsOf(target.reactions).filter((reaction) => reaction.from !== "contact");
      const reactions = [...kept, ...(event.emoji ? [{ from: "contact" as const, emoji: event.emoji }] : [])];
      await admin.from("inbox_messages").update({ reactions: reactions.map((reaction) => ({ ...reaction, at: new Date().toISOString() })) }).eq("id", target.id);
      continue;
    }

    if (event.type === "message") {
      const conversationId = await conversationFor(admin, organizationId, event);
      if (!conversationId) continue;
      let replyToId: string | null = null;
      if (event.replyTo) {
        const { data } = await admin.from("inbox_messages").select("id").eq("conversation_id", conversationId).eq("external_id", event.replyTo).maybeSingle();
        replyToId = data?.id ?? null;
      }
      const { error } = await admin.from("inbox_messages").insert({
        organization_id: organizationId,
        conversation_id: conversationId,
        external_id: event.messageId,
        author: "contact",
        author_name: event.contactName,
        kind: event.kind,
        body: event.text,
        attachment: event.attachment ? { name: event.attachment.name, mime: event.attachment.mime, ...(event.attachment.mediaId ? { media_id: event.attachment.mediaId } : {}), ...(event.attachment.url ? { url: event.attachment.url } : {}) } : null,
        reply_to_id: replyToId,
        created_at: event.at,
      });
      if (error) {
        if (error.code !== "23505") console.error("mensagem da Meta não gravou:", error.message);
        continue;
      }
      const { data: state } = await admin.from("inbox_conversations").select("handoff_at").eq("id", conversationId).maybeSingle();
      recorded.push({ ...event, organizationId, handedOff: Boolean(state?.handoff_at) });
      continue;
    }

    if (event.type !== "read_until" && event.type !== "status") continue;

    if (event.type === "status") {
      const query = admin.from("inbox_messages").update(event.status === "failed" ? { status: "failed", error: event.error ?? "A Meta não entregou a mensagem." } : { status: event.status }).eq("organization_id", organizationId).eq("external_id", event.messageId);
      await (event.status === "failed" ? query.in("status", ["sending", "sent"]) : query.in("status", lowerThan(event.status)));
      continue;
    }

    const { data: conversation } = await admin.from("inbox_conversations").select("id").eq("organization_id", organizationId).eq("channel", event.channel).eq("contact_external_id", event.contactId).maybeSingle();
    if (!conversation) continue;
    await admin
      .from("inbox_messages")
      .update({ status: "read" })
      .eq("conversation_id", conversation.id)
      .eq("author", "agent")
      .in("status", lowerThan("read"))
      .lte("created_at", event.until);
  }
  for (const [conversationId, newest] of historyTouched) {
    await admin.from("inbox_conversations").update({ unread: 0, waiting_since: null }).eq("id", conversationId).lte("last_message_at", newest);
  }
  return recorded;
}

/* A conta saiu do lado da Meta: pelo número ou pela conta do WhatsApp Business, ou pelo portfólio inteiro
   ("business:<id>") quando a integração foi desinstalada. O token já não vale; a conexão sai e a tela pede outra. */
async function removeConnectionsOf(admin: InboxClient, accountId: string) {
  if (accountId.startsWith("business:")) {
    const business = accountId.slice("business:".length);
    if (/^[0-9]{5,30}$/.test(business)) await admin.from("channel_connections").delete().eq("business_id", business);
    return;
  }
  if (/^[0-9]{5,30}$/.test(accountId)) await admin.from("channel_connections").delete().eq("channel", "whatsapp").or(`external_id.eq.${accountId},account_id.eq.${accountId}`);
}

/** Quem manda pela `api/v1`: o nome do perfil, como a action lê da sessão. */
export async function inboxAuthor(client: InboxClient, userId: string): Promise<Author> {
  const { data } = await client.from("profiles").select("full_name, email").eq("id", userId).maybeSingle();
  return { userId, name: data?.full_name || data?.email || "Equipe" };
}

/* ---------- Respostas rápidas ---------- */

export async function listQuickReplies(client: InboxClient, organizationId: string): Promise<QuickReply[]> {
  const { data, error } = await client.from("inbox_quick_replies").select("id, shortcut, title, text").eq("organization_id", organizationId).order("position").order("shortcut").limit(200);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function saveQuickReply(client: InboxClient, organizationId: string, userId: string, input: QuickReplyInput): Promise<Result<{ id: string }>> {
  const values = { shortcut: input.shortcut, title: input.title, text: input.text };
  const query = input.id
    ? client.from("inbox_quick_replies").update(values).eq("organization_id", organizationId).eq("id", input.id).select("id").maybeSingle()
    : client.from("inbox_quick_replies").insert({ organization_id: organizationId, ...values, created_by: userId }).select("id").maybeSingle();
  const { data, error } = await query;
  if (error) return { ok: false, error: error.code === "23505" ? "Já existe uma resposta com esse atalho." : dbMessage(error, "Não deu para salvar a resposta agora.") };
  if (!data) return { ok: false, error: "Resposta não encontrada." };
  return { ok: true, data: { id: data.id } };
}

export async function deleteQuickReply(client: InboxClient, organizationId: string, id: string): Promise<Result<undefined>> {
  const { error } = await client.from("inbox_quick_replies").delete().eq("organization_id", organizationId).eq("id", id);
  return error ? { ok: false, error: dbMessage(error, "Não deu para excluir a resposta agora.") } : { ok: true, data: undefined };
}

/** A aparência da conversa de quem está na tela, dos dados da conta (2026-12-14). */
export async function readInboxAppearance(client: InboxClient): Promise<InboxAppearance> {
  const { data } = await client.auth.getUser();
  return appearanceOf(data.user?.user_metadata?.[APPEARANCE_KEY]);
}

/** Grava a aparência da conversa nos dados da conta da própria pessoa; nada muda para a equipe nem para o contato. */
export async function saveInboxAppearance(client: InboxClient, appearance: InboxAppearance): Promise<Result<InboxAppearance>> {
  const { error } = await client.auth.updateUser({ data: { [APPEARANCE_KEY]: appearance } });
  if (error) return { ok: false, error: "Não deu para guardar a aparência agora. Tente de novo em instantes." };
  return { ok: true, data: appearance };
}

/**
 * A mídia de uma mensagem recebida (2026-12-18): a conversa abre a foto pela rota `api/inbox/midia/[id]`, que chama
 * aqui. A mensagem é lida pela sessão (a RLS confere a equipe); o arquivo vem da Meta com o token da conexão, que
 * nunca sai do servidor. No WhatsApp, o id da mídia vira um endereço temporário que só abre com o token; no Instagram,
 * o endereço já vem na mensagem.
 */
export async function readInboxMedia(client: InboxClient, admin: InboxClient, organizationId: string, messageId: string): Promise<{ ok: true; body: ArrayBuffer; type: string } | { ok: false; status: number }> {
  const { data: message } = await client.from("inbox_messages").select("conversation_id, attachment").eq("organization_id", organizationId).eq("id", messageId).maybeSingle();
  const attachment = message ? object(message.attachment) : {};
  const mediaId = typeof attachment.media_id === "string" ? attachment.media_id : null;
  const url = typeof attachment.url === "string" ? attachment.url : null;
  if (!message || (!mediaId && !url)) return { ok: false, status: 404 };

  const conversation = await readConversation(client, organizationId, message.conversation_id);
  if (!conversation) return { ok: false, status: 404 };

  const file = await fetchChannelMedia(admin, organizationId, conversation.channel, mediaId, url);
  return file.ok ? { ok: true, body: file.body, type: file.type || (typeof attachment.mime === "string" ? attachment.mime : "application/octet-stream") } : { ok: false, status: 502 };
}

/**
 * As DMs do Instagram pela API (2026-12-18, a pedido: "faça pela API"): a Meta não estava mandando o aviso das
 * mensagens diretas, então a caixa busca as conversas da conta com o token da conexão e grava pelo mesmo caminho do
 * webhook (o id da mensagem é único: nada se repete). O que o contato mandou nas últimas 24 horas entra como mensagem
 * nova, com não lida, janela e automação; o mais antigo e o que a própria conta mandou entram como histórico.
 */
export async function syncInstagramDirect(admin: InboxClient, organizationId: string): Promise<Result<{ imported: number }>> {
  const fetched = await fetchInstagramDirect(admin, organizationId);
  if (!fetched.ok) return fetched;
  const recent = Date.now() - 24 * 60 * 60_000;
  const events: MetaEvent[] = fetched.data.map((message) =>
    !message.fromBusiness && Date.parse(message.at) > recent
      ? { type: "message", channel: "instagram", accountId: message.accountId, contactId: message.contactId, contactPhone: null, contactName: "", messageId: message.messageId, at: message.at, kind: message.kind, text: message.text, attachment: message.attachment, replyTo: null }
      : { type: "history", channel: "instagram", accountId: message.accountId, contactId: message.contactId, fromBusiness: message.fromBusiness, messageId: message.messageId, at: message.at, kind: message.kind, text: message.text, attachment: message.attachment },
  );
  const fresh = await recordMetaEvents(admin, events);
  /* Só o que acabou de chegar dispara a automação, como no webhook: a busca não responde mensagem velha. */
  for (const message of fresh) {
    if (message.channel !== "instagram" || !message.text || message.handedOff || Date.now() - Date.parse(message.at) > 10 * 60_000) continue;
    await dispatchAutomationEvent(message.organizationId, "instagram_message", {
      mensagem: { texto: message.text, de: message.contactPhone ?? message.contactId, nome: message.contactName, canal: message.channel },
    }).catch((error: unknown) => console.error("automação de mensagem falhou:", error));
  }
  return { ok: true, data: { imported: fresh.length } };
}
