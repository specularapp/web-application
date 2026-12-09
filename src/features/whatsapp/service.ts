import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { createWhatsAppTemplate, deleteWhatsAppTemplate, fetchWhatsAppTemplates, type WhatsAppTemplate } from "@/features/channels/meta";
import { whatsappBusinessAccess } from "@/features/channels/service";
import { sendTemplateToPhone, type Author } from "@/features/inbox/service";
import { dbMessage, type DbError } from "@/lib/db/message";
import type { Database, Json } from "@/types/database";
import type { CreateBroadcastInput, SaveSegmentInput, SaveTemplateInput } from "./schemas";
import {
  emptyRules,
  variableCount,
  variableValue,
  type BroadcastRecipient,
  type BroadcastVariable,
  type SegmentContact,
  type SegmentRules,
  type TemplateButton,
  type TemplateStatus,
  type WhatsappBroadcast,
  type WhatsappModuleData,
  type WhatsappTemplate,
} from "./types";

/*
 * O módulo do WhatsApp contra o banco e a Meta (2026-12-09). Modelos: rascunho aqui, revisão na Meta, decisão trazida
 * pela sincronização. Segmentos: regra guardada, avaliada na hora sobre os clientes e as conversas da equipe.
 * Transmissões: os destinatários congelados no disparo e os envios feitos depois da resposta (`after`), cada um pela
 * caixa de entrada, que é de onde vem a situação de entrega.
 */

export type WhatsappClient = SupabaseClient<Database>;
export type WhatsappResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const FAILED = "Não foi possível concluir a operação. Tente de novo em instantes.";
/** Teto de destinatários por transmissão: acima disso o envio passaria do tempo de uma função. */
export const BROADCAST_LIMIT = 1000;
/** Quantos envios correm ao mesmo tempo: rápido sem esbarrar no limite de mensagens por segundo da Meta. */
const CONCURRENCY = 6;

const fail = (error: DbError | null, fallback = FAILED): { ok: false; error: string } => ({ ok: false, error: dbMessage(error, fallback) });

function ensureRead(error: DbError | null) {
  if (error) throw new Error(dbMessage(error, "Não foi possível ler o WhatsApp agora. Tente de novo em instantes."));
}

type TemplateRow = Database["public"]["Tables"]["whatsapp_templates"]["Row"];

const buttonsOf = (value: Json): TemplateButton[] =>
  Array.isArray(value)
    ? value.flatMap((entry) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
        const type = entry.type === "URL" ? "URL" : "QUICK_REPLY";
        const text = typeof entry.text === "string" ? entry.text : "";
        if (!text) return [];
        return [{ type, text, ...(type === "URL" && typeof entry.url === "string" ? { url: entry.url } : {}) } as TemplateButton];
      })
    : [];

const toTemplate = (row: TemplateRow): WhatsappTemplate => ({
  id: row.id,
  name: row.name,
  language: row.language,
  category: row.category as WhatsappTemplate["category"],
  headerText: row.header_text,
  body: row.body,
  footer: row.footer,
  buttons: buttonsOf(row.buttons),
  examples: row.examples,
  status: row.status as TemplateStatus,
  rejectionReason: row.rejection_reason,
  syncedAt: row.synced_at,
  updatedAt: row.updated_at,
});

/** O modelo no formato que a caixa de entrada manda. */
const forSending = (template: WhatsappTemplate): WhatsAppTemplate => ({
  name: template.name,
  language: template.language,
  category: template.category,
  header: template.headerText ?? undefined,
  body: template.body,
  footer: template.footer ?? undefined,
  buttons: template.buttons.map((button) => button.text),
  variables: variableCount(template.body),
});

const rulesOf = (value: Json): SegmentRules => {
  const base = emptyRules();
  if (!value || typeof value !== "object" || Array.isArray(value)) return base;
  return { ...base, ...(value as Partial<SegmentRules>) };
};

/* ---------- Segmentos ---------- */

type Candidates = {
  clients: { id: string; name: string; company: string | null; phone: string | null; kind: string; tags: string[]; city: string | null; active: boolean; favorite: boolean }[];
  conversations: { phone: string; name: string; status: string; lastAt: string | null }[];
};

/** O DDI do Brasil quando o número veio só com DDD, como a caixa de entrada faz. */
const withCountry = (digits: string) => (digits.length <= 11 ? `55${digits}` : digits);

async function loadCandidates(client: WhatsappClient, organizationId: string): Promise<Candidates> {
  const [clients, conversations] = await Promise.all([
    client.from("clients").select("id, name, company, phone, kind, tags, city, active, favorite").eq("organization_id", organizationId).not("phone", "is", null).limit(5000),
    client.from("inbox_conversations").select("contact_phone, contact_external_id, contact_name, status, last_message_at").eq("organization_id", organizationId).eq("channel", "whatsapp").limit(5000),
  ]);
  ensureRead(clients.error);
  ensureRead(conversations.error);
  return {
    clients: clients.data ?? [],
    conversations: (conversations.data ?? []).flatMap((row) => {
      const phone = (row.contact_phone ?? row.contact_external_id).replace(/\D/g, "");
      return /^[0-9]{10,15}$/.test(phone) ? [{ phone, name: row.contact_name, status: row.status, lastAt: row.last_message_at }] : [];
    }),
  };
}

/** Quem a regra escolhe, sem repetir número: o cliente da base vem primeiro, porque traz empresa e ficha. */
function matchRules(rules: SegmentRules, candidates: Candidates): SegmentContact[] {
  const found = new Map<string, SegmentContact>();
  const city = rules.city.trim().toLocaleLowerCase("pt-BR");

  if (rules.source !== "conversations") {
    for (const row of candidates.clients) {
      if (!row.phone) continue;
      if (rules.kinds.length > 0 && !rules.kinds.includes(row.kind as SegmentRules["kinds"][number])) continue;
      if (rules.tags.length > 0 && !rules.tags.some((tag) => row.tags.includes(tag))) continue;
      if (city && !(row.city ?? "").toLocaleLowerCase("pt-BR").includes(city)) continue;
      if (rules.activeOnly && !row.active) continue;
      if (rules.favoritesOnly && !row.favorite) continue;
      const phone = withCountry(row.phone);
      if (!found.has(phone)) found.set(phone, { phone, name: row.name, company: row.company, clientId: row.id });
    }
  }

  if (rules.source !== "clients") {
    const since = rules.lastContactDays ? Date.now() - rules.lastContactDays * 86_400_000 : null;
    for (const row of candidates.conversations) {
      if (rules.statuses.length > 0 && !rules.statuses.includes(row.status as SegmentRules["statuses"][number])) continue;
      if (since !== null && (!row.lastAt || Date.parse(row.lastAt) < since)) continue;
      const phone = withCountry(row.phone);
      if (!found.has(phone)) found.set(phone, { phone, name: row.name || phone, company: null, clientId: null });
    }
  }

  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export async function previewSegment(client: WhatsappClient, organizationId: string, rules: SegmentRules): Promise<{ count: number; sample: SegmentContact[] }> {
  const contacts = matchRules(rules, await loadCandidates(client, organizationId));
  return { count: contacts.length, sample: contacts.slice(0, 12) };
}

export async function saveSegment(client: WhatsappClient, organizationId: string, userId: string, input: SaveSegmentInput): Promise<WhatsappResult<{ id: string }>> {
  const values = { name: input.name, description: input.description, rules: input.rules as unknown as NonNullable<Json> };
  const result = input.id
    ? await client.from("whatsapp_segments").update(values).eq("organization_id", organizationId).eq("id", input.id).select("id").maybeSingle()
    : await client.from("whatsapp_segments").insert({ ...values, organization_id: organizationId, created_by: userId }).select("id").single();
  if (result.error?.code === "23505") return { ok: false, error: "Já existe um segmento com esse nome." };
  return result.error || !result.data ? fail(result.error) : { ok: true, data: { id: result.data.id } };
}

export async function deleteSegment(client: WhatsappClient, organizationId: string, id: string): Promise<WhatsappResult> {
  const { error } = await client.from("whatsapp_segments").delete().eq("organization_id", organizationId).eq("id", id);
  return error ? fail(error) : { ok: true, data: undefined };
}

/* ---------- Modelos ---------- */

const remoteStatus = (status: string): TemplateStatus =>
  status === "APPROVED" ? "approved" : status === "REJECTED" ? "rejected" : status === "PAUSED" ? "paused" : status === "DISABLED" ? "disabled" : "pending";

/**
 * Salva o modelo e, quando pedido, manda para a Meta revisar. Só rascunho e rejeitado se editam: o que está em análise
 * ou aprovado é o que a Meta tem, e mudar aqui descolaria os dois.
 */
export async function saveTemplate(client: WhatsappClient, admin: WhatsappClient, organizationId: string, userId: string, input: SaveTemplateInput): Promise<WhatsappResult<{ id: string; status: TemplateStatus }>> {
  if (input.id) {
    const { data: current } = await client.from("whatsapp_templates").select("status").eq("organization_id", organizationId).eq("id", input.id).maybeSingle();
    if (!current) return { ok: false, error: "Esse modelo não existe mais." };
    if (current.status !== "draft" && current.status !== "rejected") return { ok: false, error: "Esse modelo já está na Meta. Para mudar, crie um modelo novo." };
  }

  const fields = {
    name: input.name,
    language: input.language,
    category: input.category,
    header_text: input.headerText || null,
    body: input.body,
    footer: input.footer || null,
    buttons: input.buttons as unknown as NonNullable<Json>,
    examples: input.examples.slice(0, variableCount(input.body)),
  };

  const saved = input.id
    ? await client.from("whatsapp_templates").update({ ...fields, status: "draft", rejection_reason: null }).eq("organization_id", organizationId).eq("id", input.id).select("id").maybeSingle()
    : await client.from("whatsapp_templates").insert({ ...fields, organization_id: organizationId, created_by: userId }).select("id").single();
  if (saved.error?.code === "23505") return { ok: false, error: "Já existe um modelo com esse nome nessa língua." };
  if (saved.error || !saved.data) return fail(saved.error);
  const id = saved.data.id;
  if (!input.submit) return { ok: true, data: { id, status: "draft" } };

  const access = await whatsappBusinessAccess(admin, organizationId);
  if (!access.ok) return { ok: false, error: `O modelo ficou salvo como rascunho. ${access.error}` };
  const created = await createWhatsAppTemplate(access.wabaId, access.token, {
    name: input.name,
    language: input.language,
    category: input.category,
    headerText: input.headerText || null,
    body: input.body,
    footer: input.footer || null,
    buttons: input.buttons,
    examples: fields.examples,
  });
  if (!created.ok) return { ok: false, error: `O modelo ficou salvo como rascunho. ${created.error}` };

  const status = remoteStatus(created.status);
  await client.from("whatsapp_templates").update({ status, meta_id: created.id || null, synced_at: new Date().toISOString() }).eq("id", id);
  return { ok: true, data: { id, status } };
}

/** Traz da Meta a decisão de cada modelo, e os modelos feitos direto lá entram como os daqui. */
export async function syncTemplates(client: WhatsappClient, admin: WhatsappClient, organizationId: string): Promise<WhatsappResult<{ updated: number }>> {
  const access = await whatsappBusinessAccess(admin, organizationId);
  if (!access.ok) return { ok: false, error: access.error };
  const remote = await fetchWhatsAppTemplates(access.wabaId, access.token);
  if (!remote.ok) return { ok: false, error: remote.error };

  const now = new Date().toISOString();
  const rows = remote.templates
    .filter((template) => /^[a-z0-9_]{1,512}$/.test(template.name) && template.body && ["MARKETING", "UTILITY", "AUTHENTICATION"].includes(template.category))
    .map((template) => ({
      organization_id: organizationId,
      name: template.name,
      language: template.language,
      category: template.category,
      header_text: template.headerText,
      body: template.body.slice(0, 1024),
      footer: template.footer,
      buttons: template.buttons as unknown as NonNullable<Json>,
      status: remoteStatus(template.status),
      meta_id: template.id || null,
      rejection_reason: template.rejectionReason?.slice(0, 300) ?? null,
      synced_at: now,
    }));
  if (rows.length === 0) return { ok: true, data: { updated: 0 } };

  const { error } = await client.from("whatsapp_templates").upsert(rows, { onConflict: "organization_id,name,language" });
  return error ? fail(error) : { ok: true, data: { updated: rows.length } };
}

export async function deleteTemplate(client: WhatsappClient, admin: WhatsappClient, organizationId: string, id: string): Promise<WhatsappResult> {
  const { data: template } = await client.from("whatsapp_templates").select("name, meta_id").eq("organization_id", organizationId).eq("id", id).maybeSingle();
  if (!template) return { ok: false, error: "Esse modelo não existe mais." };
  if (template.meta_id) {
    const access = await whatsappBusinessAccess(admin, organizationId);
    if (!access.ok) return { ok: false, error: access.error };
    const removed = await deleteWhatsAppTemplate(access.wabaId, access.token, template.name);
    if (!removed.ok) return { ok: false, error: removed.error };
  }
  const { error } = await client.from("whatsapp_templates").delete().eq("organization_id", organizationId).eq("id", id);
  return error ? fail(error) : { ok: true, data: undefined };
}

/* ---------- Leitura do módulo ---------- */

/**
 * O que as telas do módulo leem. `counts` conta quantos contatos cada segmento escolhe agora, o que pede ler os clientes
 * e as conversas: a tela de modelos não mostra contagem e passa sem essa leitura.
 */
export async function loadWhatsappModule(client: WhatsappClient, admin: WhatsappClient, organizationId: string, { counts = true }: { counts?: boolean } = {}): Promise<WhatsappModuleData> {
  const [access, templates, segments, broadcasts, stats, candidates, organization, connection] = await Promise.all([
    whatsappBusinessAccess(admin, organizationId),
    client.from("whatsapp_templates").select("*").eq("organization_id", organizationId).order("updated_at", { ascending: false }),
    client.from("whatsapp_segments").select("id, name, description, rules, updated_at").eq("organization_id", organizationId).order("name"),
    client.from("whatsapp_broadcasts").select("id, reference, name, template_id, segment_id, variables, template_name, template_body, segment_name, status, started_at, finished_at, created_by").eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(200),
    client.from("whatsapp_broadcast_stats").select("*").eq("organization_id", organizationId),
    counts ? loadCandidates(client, organizationId) : Promise.resolve<Candidates>({ clients: [], conversations: [] }),
    client.from("organizations").select("name, logo_url").eq("id", organizationId).maybeSingle(),
    client.from("channel_connections").select("display_name").eq("organization_id", organizationId).eq("channel", "whatsapp").maybeSingle(),
  ]);
  ensureRead(templates.error);
  ensureRead(segments.error);
  ensureRead(broadcasts.error);
  ensureRead(stats.error);

  const creators = [...new Set((broadcasts.data ?? []).map((row) => row.created_by).filter((id): id is string => Boolean(id)))];
  const { data: people } = creators.length > 0 ? await client.from("profiles").select("id, full_name, email").in("id", creators) : { data: [] };
  const nameOf = new Map((people ?? []).map((person) => [person.id, person.full_name || person.email || "Equipe"]));
  const statsOf = new Map((stats.data ?? []).map((row) => [row.broadcast_id, row]));

  return {
    connected: access.ok,
    sender: { name: connection.data?.display_name || organization.data?.name || "Sua empresa", logoUrl: organization.data?.logo_url ?? null },
    connectionError: access.ok ? null : access.error,
    templates: (templates.data ?? []).map(toTemplate),
    segments: (segments.data ?? []).map((row) => {
      const rules = rulesOf(row.rules);
      return { id: row.id, name: row.name, description: row.description, rules, updatedAt: row.updated_at, count: counts ? matchRules(rules, candidates).length : 0 };
    }),
    broadcasts: (broadcasts.data ?? []).map((row): WhatsappBroadcast => {
      const stat = statsOf.get(row.id);
      return {
        id: row.id,
        number: row.reference,
        name: row.name,
        templateId: row.template_id,
        segmentId: row.segment_id,
        variables: Array.isArray(row.variables) ? (row.variables as unknown as BroadcastVariable[]) : [],
        templateName: row.template_name,
        templateBody: row.template_body,
        segmentName: row.segment_name,
        status: row.status as WhatsappBroadcast["status"],
        startedAt: row.started_at,
        finishedAt: row.finished_at,
        createdBy: (row.created_by && nameOf.get(row.created_by)) || "Equipe",
        stats: { total: stat?.total ?? 0, pending: stat?.pending ?? 0, sent: stat?.sent ?? 0, delivered: stat?.delivered ?? 0, read: stat?.read ?? 0, failed: stat?.failed ?? 0 },
      };
    }),
  };
}

export async function listBroadcastRecipients(client: WhatsappClient, organizationId: string, broadcastId: string): Promise<BroadcastRecipient[]> {
  const { data, error } = await client
    .from("whatsapp_broadcast_recipients")
    .select("id, phone, name, status, error, sent_at, inbox_messages(status, error)")
    .eq("organization_id", organizationId)
    .eq("broadcast_id", broadcastId)
    .order("name")
    .limit(BROADCAST_LIMIT);
  ensureRead(error);
  return (data ?? []).map((row) => {
    const message = row.inbox_messages;
    const status: BroadcastRecipient["status"] =
      row.status === "failed" || message?.status === "failed" ? "failed" : message?.status === "read" ? "read" : message?.status === "delivered" ? "delivered" : row.status === "sent" ? "sent" : "pending";
    return { id: row.id, phone: row.phone, name: row.name, status, error: row.error ?? message?.error ?? null, sentAt: row.sent_at };
  });
}

/* ---------- Transmissões ---------- */

/**
 * Cria a transmissão com os destinatários congelados e responde na hora; os envios correm depois da resposta, num lote
 * de alguns por vez. Cada envio abre ou reaproveita a conversa do contato e entra nela como mensagem de modelo.
 */
export async function createBroadcast(client: WhatsappClient, admin: WhatsappClient, organizationId: string, author: Author, input: CreateBroadcastInput): Promise<WhatsappResult<{ id: string; total: number }>> {
  const [{ data: templateRow }, { data: segmentRow }] = await Promise.all([
    client.from("whatsapp_templates").select("*").eq("organization_id", organizationId).eq("id", input.templateId).maybeSingle(),
    client.from("whatsapp_segments").select("id, name, rules").eq("organization_id", organizationId).eq("id", input.segmentId).maybeSingle(),
  ]);
  if (!templateRow) return { ok: false, error: "Esse modelo não existe mais." };
  if (!segmentRow) return { ok: false, error: "Esse segmento não existe mais." };
  const template = toTemplate(templateRow);
  if (template.status !== "approved") return { ok: false, error: "Só modelo aprovado pela Meta pode ser transmitido. Sincronize os modelos para trazer a aprovação." };
  if (input.variables.length !== variableCount(template.body)) return { ok: false, error: `O modelo pede ${variableCount(template.body)} variáveis.` };
  if (input.variables.some((variable) => variable.source === "fixed" && !variable.value)) return { ok: false, error: "Preencha o texto fixo das variáveis." };

  const access = await whatsappBusinessAccess(admin, organizationId);
  if (!access.ok) return { ok: false, error: access.error };

  const contacts = matchRules(rulesOf(segmentRow.rules), await loadCandidates(client, organizationId));
  if (contacts.length === 0) return { ok: false, error: "O segmento não tem ninguém com telefone agora." };
  if (contacts.length > BROADCAST_LIMIT) return { ok: false, error: `O segmento tem ${contacts.length} contatos; o teto por transmissão é ${BROADCAST_LIMIT}. Divida em segmentos menores.` };

  const { data: broadcast, error } = await client
    .from("whatsapp_broadcasts")
    .insert({
      organization_id: organizationId,
      name: input.name,
      template_id: template.id,
      template_name: template.name,
      template_language: template.language,
      template_body: template.body,
      segment_id: segmentRow.id,
      segment_name: segmentRow.name,
      variables: input.variables as unknown as NonNullable<Json>,
      total: contacts.length,
      created_by: author.userId,
    })
    .select("id")
    .single();
  if (error || !broadcast) return fail(error);

  const { error: recipientsError } = await admin.from("whatsapp_broadcast_recipients").insert(
    contacts.map((contact) => ({ organization_id: organizationId, broadcast_id: broadcast.id, phone: contact.phone, name: contact.name.slice(0, 120), client_id: contact.clientId })),
  );
  if (recipientsError) {
    await admin.from("whatsapp_broadcasts").update({ status: "failed", finished_at: new Date().toISOString() }).eq("id", broadcast.id);
    return fail(recipientsError, "Não deu para guardar os destinatários.");
  }

  after(() => runBroadcast(admin, organizationId, broadcast.id, author, template, input.variables, contacts));
  return { ok: true, data: { id: broadcast.id, total: contacts.length } };
}

async function runBroadcast(admin: WhatsappClient, organizationId: string, broadcastId: string, author: Author, template: WhatsappTemplate, variables: BroadcastVariable[], contacts: SegmentContact[]) {
  const sending = forSending(template);
  let failures = 0;
  const queue = [...contacts];

  const worker = async () => {
    for (let contact = queue.shift(); contact; contact = queue.shift()) {
      const values = variables.map((variable) => variableValue(variable, contact!).slice(0, 200));
      const result = await sendTemplateToPhone(admin, organizationId, author, { phone: contact.phone, name: contact.name }, sending, values);
      const failed = !result.messageId || Boolean(result.error);
      if (failed) failures += 1;
      await admin
        .from("whatsapp_broadcast_recipients")
        .update({ status: failed ? "failed" : "sent", message_id: result.messageId, error: result.error?.slice(0, 300) ?? null, sent_at: new Date().toISOString() })
        .eq("broadcast_id", broadcastId)
        .eq("phone", contact.phone);
    }
  };

  try {
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, contacts.length) }, worker));
  } finally {
    await admin
      .from("whatsapp_broadcasts")
      .update({ status: failures === contacts.length ? "failed" : "done", finished_at: new Date().toISOString() })
      .eq("id", broadcastId);
  }
}
