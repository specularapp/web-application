import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getIssuer, listTeamMembers } from "@/features/organizations/service";
import { rulesOf } from "@/features/whatsapp/service";
import { clientMatchesRules } from "@/features/whatsapp/segments";
import { dbMessage } from "@/lib/db/message";
import { siteConfig } from "@/lib/metadata";
import { deliverBatch, type TrackedEmail } from "@/lib/resend/template";
import { isShareToken, shareCredentials, shareToken, shareTokenHash } from "@/lib/security/share-token";
import type { Database, Json } from "@/types/database";
import { allBlocks } from "./email-blocks";
import { EMAIL_HOURS } from "./email-catalog";
import type { EmailDocument } from "./email-document";
import { emailModels } from "./email-models";
import { plainText, renderEmail } from "./email-render";
import type { SaveCampaignInput, SaveEmailTemplateInput } from "./email-schemas";
import type { ContactList, EmailCampaign, EmailData, EmailLinkStat, EmailStats, EmailStatus, EmailTemplate, EmailTemplateCategory } from "./types";

/*
 * O e-mail marketing contra o banco e o Resend (2026-12-09). A campanha é da equipe enquanto é rascunho ou agendada;
 * no disparo os destinatários são congelados (o público do momento, sem quem se descadastrou) e a entrega sai em
 * lotes de cem pelo Resend, cada um com o próprio link de descadastro. O webhook do Resend traz entrega, abertura,
 * clique, devolução e denúncia, e o relatório lê os números dos destinatários.
 */

export type EmailDb = SupabaseClient<Database>;
export type EmailResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const FAILED = "Não foi possível concluir a operação. Tente de novo em instantes.";
/** Teto de destinatários por campanha: acima disso o disparo passaria do tempo de uma função. */
export const CAMPAIGN_LIMIT = 5000;
const BATCH = 100;
const ALL_CLIENTS: ContactList = { id: "todos", name: "Todos os clientes com e-mail", description: "Clientes ativos com e-mail no cadastro", count: 0, kind: "lista" };

const ensureRead = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

const unsubscribeUrl = (recipientId: string) => `${siteConfig.url}/descadastro/${shareToken("unsubscribe", recipientId, 1)}`;
/** O endereço do descadastro de um clique, que o provedor chama com POST pelo cabeçalho `List-Unsubscribe`. */
const oneClickUrl = (recipientId: string) => `${siteConfig.url}/api/v1/marketing/descadastro/${shareToken("unsubscribe", recipientId, 1)}`;
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/* ---------------------------------------------- público ---------------------------------------------- */

type AudienceClient = { id: string; name: string; company: string | null; email: string | null; kind: string; tags: string[]; city: string | null; active: boolean; favorite: boolean };
type Audience = { clients: AudienceClient[]; segments: { id: string; name: string; description: string; rules: Json }[]; unsubscribed: Set<string> };

async function loadAudience(client: EmailDb, organizationId: string): Promise<Audience> {
  const [clients, segments, unsubscribed] = await Promise.all([
    client.from("clients").select("id, name, company, email, kind, tags, city, active, favorite").eq("organization_id", organizationId).not("email", "is", null).limit(CAMPAIGN_LIMIT * 2),
    client.from("whatsapp_segments").select("id, name, description, rules").eq("organization_id", organizationId).order("name"),
    client.from("marketing_unsubscribes").select("email").eq("organization_id", organizationId).limit(20000),
  ]);
  ensureRead(clients.error);
  ensureRead(segments.error);
  ensureRead(unsubscribed.error);
  return { clients: clients.data ?? [], segments: segments.data ?? [], unsubscribed: new Set((unsubscribed.data ?? []).map((row) => row.email.toLowerCase())) };
}

/** Quem recebe: os clientes com e-mail das listas escolhidas, sem repetir endereço e sem quem pediu para sair. */
function recipientsOf(audience: Audience, ids: string[]) {
  const segments = audience.segments.filter((segment) => ids.includes(segment.id)).map((segment) => rulesOf(segment.rules));
  const everyone = ids.includes("todos");
  const found = new Map<string, AudienceClient & { email: string }>();
  for (const row of audience.clients) {
    const email = row.email?.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || audience.unsubscribed.has(email) || found.has(email)) continue;
    if ((everyone && row.active) || segments.some((rules) => clientMatchesRules(rules, row))) found.set(email, { ...row, email });
  }
  return [...found.values()];
}

function listsOf(audience: Audience): ContactList[] {
  return [
    { ...ALL_CLIENTS, count: recipientsOf(audience, ["todos"]).length },
    ...audience.segments.map((segment) => ({ id: segment.id, name: segment.name, description: segment.description || "Segmento da equipe", count: recipientsOf(audience, [segment.id]).length, kind: "segmento" as const })),
  ];
}

/* ---------------------------------------------- leitura ---------------------------------------------- */

type CampaignRow = Database["public"]["Tables"]["marketing_campaigns"]["Row"];

const statusOf = (status: string): EmailStatus => (status === "sending" || status === "sent" ? "sent" : status === "scheduled" ? "scheduled" : "draft");

function statsOf(row: CampaignRow, numbers: Database["public"]["Views"]["marketing_campaign_stats"]["Row"] | undefined, clicks: Map<string, number>, opens: string[]): EmailStats | null {
  if (row.status !== "sending" && row.status !== "sent") return null;
  const labels = new Map(allBlocks(row.doc as unknown as EmailDocument).flatMap((block) => (block.kind === "button" ? [[block.href, block.label] as const] : [])));
  const links: EmailLinkStat[] = [...clicks.entries()].map(([url, count]) => ({ label: labels.get(url) ?? url.replace(/^https?:\/\//, ""), url, clicks: count })).toSorted((a, b) => b.clicks - a.clicks);
  const limits = EMAIL_HOURS.map((label) => Number.parseInt(label, 10));
  const hourly = limits.map(() => 0);
  const start = Date.parse(row.sent_at ?? row.updated_at);
  for (const at of opens) {
    const hours = (Date.parse(at) - start) / 3_600_000;
    const index = limits.findIndex((limit) => hours <= limit);
    if (index >= 0) hourly[index] += 1;
  }
  return {
    recipients: numbers?.recipients ?? 0,
    delivered: numbers?.delivered ?? 0,
    opens: numbers?.opens ?? 0,
    clicks: numbers?.clicks ?? 0,
    bounces: numbers?.bounces ?? 0,
    unsubscribes: numbers?.unsubscribes ?? 0,
    spam: numbers?.spam ?? 0,
    links,
    hourly,
  };
}

export async function loadEmail(client: EmailDb, organizationId: string, userId: string): Promise<EmailData> {
  const [campaigns, templates, stats, members, issuer, audience] = await Promise.all([
    client.from("marketing_campaigns").select("*").eq("organization_id", organizationId).order("updated_at", { ascending: false }).limit(300),
    client.from("marketing_email_templates").select("*").eq("organization_id", organizationId).order("updated_at", { ascending: false }).limit(100),
    client.from("marketing_campaign_stats").select("*").eq("organization_id", organizationId),
    listTeamMembers(client, organizationId),
    getIssuer(client, organizationId),
    loadAudience(client, organizationId),
  ]);
  ensureRead(campaigns.error);
  ensureRead(templates.error);
  ensureRead(stats.error);

  const rows = campaigns.data ?? [];
  const sentIds = rows.filter((row) => row.status === "sending" || row.status === "sent").slice(0, 50).map((row) => row.id);
  const [clicks, opens] = sentIds.length
    ? await Promise.all([
        client.from("marketing_campaign_clicks").select("campaign_id, url").in("campaign_id", sentIds).limit(20000),
        client.from("marketing_campaign_recipients").select("campaign_id, opened_at").in("campaign_id", sentIds).not("opened_at", "is", null).limit(20000),
      ])
    : [{ data: [] as { campaign_id: string; url: string }[], error: null }, { data: [] as { campaign_id: string; opened_at: string | null }[], error: null }];

  const clicksBy = new Map<string, Map<string, number>>();
  for (const row of clicks.data ?? []) {
    const links = clicksBy.get(row.campaign_id) ?? new Map<string, number>();
    links.set(row.url, (links.get(row.url) ?? 0) + 1);
    clicksBy.set(row.campaign_id, links);
  }
  const opensBy = new Map<string, string[]>();
  for (const row of opens.data ?? []) if (row.opened_at) opensBy.set(row.campaign_id, [...(opensBy.get(row.campaign_id) ?? []), row.opened_at]);
  const numbers = new Map((stats.data ?? []).map((row) => [row.campaign_id, row]));
  const names = new Map(members.map((member) => [member.userId, member.name || member.email || "Pessoa da equipe"]));

  const sender = { name: issuer.name, email: issuer.email ?? members.find((member) => member.userId === userId)?.email ?? "" };
  const custom: EmailTemplate[] = (templates.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category as EmailTemplateCategory,
    accent: row.accent,
    subject: row.subject,
    preheader: row.preheader,
    doc: row.doc as unknown as EmailDocument,
    custom: true,
  }));

  return {
    campaigns: rows.map(
      (row): EmailCampaign => ({
        id: row.id,
        name: row.name,
        subject: row.subject,
        preheader: row.preheader,
        fromName: row.from_name,
        fromEmail: row.reply_to ?? "",
        audience: row.audience,
        status: statusOf(row.status),
        scheduledAt: row.scheduled_at,
        sentAt: row.sent_at,
        updatedAt: row.updated_at,
        createdBy: (row.created_by && names.get(row.created_by)) || "Equipe",
        templateId: row.template_id,
        doc: row.doc as unknown as EmailDocument,
        stats: statsOf(row, numbers.get(row.id), clicksBy.get(row.id) ?? new Map(), opensBy.get(row.id) ?? []),
      }),
    ),
    templates: [...custom, ...emailModels(sender)],
    lists: listsOf(audience),
    sender,
    author: names.get(userId) ?? "Você",
  };
}

/* ---------------------------------------------- campanhas ---------------------------------------------- */

const campaignValues = (input: SaveCampaignInput) => ({
  name: input.name,
  subject: input.subject,
  preheader: input.preheader,
  from_name: input.fromName,
  reply_to: input.fromEmail || null,
  audience: input.audience,
  template_id: input.templateId,
  doc: input.doc as unknown as NonNullable<Json>,
});

const LOCKED = "Esse e-mail já saiu e não pode mais ser mudado.";

export async function saveCampaign(client: EmailDb, organizationId: string, userId: string, input: SaveCampaignInput): Promise<EmailResult<{ id: string }>> {
  if (input.id) {
    const { data, error } = await client
      .from("marketing_campaigns")
      .update({ ...campaignValues(input), updated_by: userId })
      .eq("organization_id", organizationId)
      .eq("id", input.id)
      .in("status", ["draft", "scheduled"])
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: dbMessage(error, FAILED) };
    return data ? { ok: true, data: { id: data.id } } : { ok: false, error: LOCKED };
  }
  const { data, error } = await client
    .from("marketing_campaigns")
    .insert({ organization_id: organizationId, ...campaignValues(input), status: "draft", created_by: userId, updated_by: userId })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbMessage(error, FAILED) };
  return { ok: true, data: { id: data.id } };
}

/** O que impede o disparo, o mesmo que a conferência do editor diz antes. */
function blocking(row: CampaignRow) {
  if (!row.subject.trim()) return "Escreva o assunto antes de enviar.";
  if (row.audience.length === 0) return "Escolha quem recebe antes de enviar.";
  return null;
}

export async function scheduleCampaign(client: EmailDb, organizationId: string, userId: string, id: string, at: string): Promise<EmailResult> {
  if (Date.parse(at) < Date.now() + 60_000) return { ok: false, error: "Escolha um horário a partir de daqui a um minuto." };
  const { data: row } = await client.from("marketing_campaigns").select("*").eq("organization_id", organizationId).eq("id", id).maybeSingle();
  if (!row) return { ok: false, error: "Esse e-mail não existe mais." };
  const problem = blocking(row);
  if (problem) return { ok: false, error: problem };
  const { data, error } = await client
    .from("marketing_campaigns")
    .update({ status: "scheduled", scheduled_at: at, updated_by: userId })
    .eq("id", id)
    .in("status", ["draft", "scheduled"])
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: dbMessage(error, FAILED) };
  return data ? { ok: true, data: undefined } : { ok: false, error: LOCKED };
}

export async function cancelSchedules(client: EmailDb, organizationId: string, userId: string, ids: string[]): Promise<EmailResult<{ count: number }>> {
  const { data, error } = await client
    .from("marketing_campaigns")
    .update({ status: "draft", scheduled_at: null, updated_by: userId })
    .eq("organization_id", organizationId)
    .in("id", ids)
    .eq("status", "scheduled")
    .select("id");
  if (error) return { ok: false, error: dbMessage(error, FAILED) };
  return { ok: true, data: { count: data?.length ?? 0 } };
}

export async function duplicateCampaigns(client: EmailDb, organizationId: string, userId: string, ids: string[]): Promise<EmailResult<{ ids: string[] }>> {
  const { data: rows, error } = await client.from("marketing_campaigns").select("*").eq("organization_id", organizationId).in("id", ids);
  if (error) return { ok: false, error: dbMessage(error, FAILED) };
  if (!rows?.length) return { ok: false, error: "Esses e-mails não existem mais." };
  const { data, error: insertError } = await client
    .from("marketing_campaigns")
    .insert(
      rows.map((row) => ({
        organization_id: organizationId,
        name: `${row.name.slice(0, 110)} (cópia)`,
        subject: row.subject,
        preheader: row.preheader,
        from_name: row.from_name,
        reply_to: row.reply_to,
        audience: row.audience,
        template_id: row.template_id,
        doc: row.doc as NonNullable<Json>,
        status: "draft",
        created_by: userId,
        updated_by: userId,
      })),
    )
    .select("id");
  if (insertError) return { ok: false, error: dbMessage(insertError, FAILED) };
  return { ok: true, data: { ids: (data ?? []).map((row) => row.id) } };
}

/** Rascunhos, agendados e os que falharam saem; o que foi enviado fica no histórico, com o relatório. */
export async function deleteCampaigns(client: EmailDb, organizationId: string, ids: string[]): Promise<EmailResult<{ count: number }>> {
  const { data, error } = await client.from("marketing_campaigns").delete().eq("organization_id", organizationId).in("id", ids).in("status", ["draft", "scheduled", "failed"]).select("id");
  if (error) return { ok: false, error: dbMessage(error, FAILED) };
  if (!data?.length) return { ok: false, error: "E-mails enviados ficam no histórico com o relatório e não podem ser excluídos." };
  return { ok: true, data: { count: data.length } };
}

export async function saveEmailTemplate(client: EmailDb, organizationId: string, userId: string, input: SaveEmailTemplateInput): Promise<EmailResult<{ id: string }>> {
  const { data, error } = await client
    .from("marketing_email_templates")
    .insert({
      organization_id: organizationId,
      name: input.name,
      description: input.description,
      category: "simples",
      accent: input.accent,
      subject: input.subject,
      preheader: input.preheader,
      doc: input.doc as unknown as NonNullable<Json>,
      created_by: userId,
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbMessage(error, FAILED) };
  return { ok: true, data: { id: data.id } };
}

export async function deleteEmailTemplate(client: EmailDb, organizationId: string, id: string): Promise<EmailResult> {
  const { error } = await client.from("marketing_email_templates").delete().eq("organization_id", organizationId).eq("id", id);
  return error ? { ok: false, error: dbMessage(error, FAILED) } : { ok: true, data: undefined };
}

/* ---------------------------------------------- disparo ---------------------------------------------- */

/** Congela quem recebe: grava os destinatários, cada um com o resumo do próprio link de descadastro. */
async function freezeRecipients(admin: EmailDb, row: CampaignRow): Promise<EmailResult<{ count: number }>> {
  const recipients = recipientsOf(await loadAudience(admin, row.organization_id), row.audience);
  if (recipients.length === 0) return { ok: false, error: "Ninguém com e-mail nesse público. Confira as listas escolhidas." };
  if (recipients.length > CAMPAIGN_LIMIT) return { ok: false, error: `Esse público passa de ${CAMPAIGN_LIMIT.toLocaleString("pt-BR")} pessoas. Divida em mais de um envio.` };

  for (let start = 0; start < recipients.length; start += 500) {
    const { error } = await admin.from("marketing_campaign_recipients").insert(
      recipients.slice(start, start + 500).map((recipient) => {
        const id = crypto.randomUUID();
        return {
          id,
          organization_id: row.organization_id,
          campaign_id: row.id,
          client_id: recipient.id,
          email: recipient.email,
          name: recipient.name.slice(0, 160),
          company: (recipient.company ?? "").slice(0, 160),
          unsubscribe_hash: shareCredentials("unsubscribe", id, 1).hash,
        };
      }),
    );
    if (error && error.code !== "23505") return { ok: false, error: dbMessage(error, FAILED) };
  }
  return { ok: true, data: { count: recipients.length } };
}

/** Manda os pendentes de uma campanha em lotes de cem e fecha a campanha quando não sobra ninguém. */
export async function deliverCampaign(admin: EmailDb, campaignId: string) {
  const { data: row } = await admin.from("marketing_campaigns").select("*").eq("id", campaignId).maybeSingle();
  if (!row || row.status !== "sending") return;
  const doc = row.doc as unknown as EmailDocument;
  const text = plainText(doc);

  for (;;) {
    const { data: pending } = await admin.from("marketing_campaign_recipients").select("*").eq("campaign_id", campaignId).eq("status", "pending").limit(BATCH);
    if (!pending?.length) break;
    const emails: TrackedEmail[] = pending.map((recipient) => {
      const unsubscribe = unsubscribeUrl(recipient.id);
      const values = { primeiro_nome: firstName(recipient.name), nome: recipient.name, email: recipient.email, empresa: recipient.company };
      return {
        to: recipient.email,
        subject: row.subject.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) => (key in values ? values[key as keyof typeof values] : match)),
        html: renderEmail(doc, { subject: row.subject, preheader: row.preheader, values, unsubscribeUrl: unsubscribe }),
        text: `${text}\n\nPara não receber mais: ${unsubscribe}`,
        fromName: row.from_name,
        replyTo: row.reply_to,
        headers: { "List-Unsubscribe": `<${oneClickUrl(recipient.id)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      };
    });
    const sent = await deliverBatch(emails);
    const at = new Date().toISOString();
    const updates = pending.map((recipient, index) =>
      sent.ok && sent.ids[index]
        ? { ...recipient, status: "sent", resend_id: sent.ids[index], sent_at: at, error: "" }
        : { ...recipient, status: "failed", error: (sent.ok ? "O Resend não devolveu o envio." : sent.error).slice(0, 300) },
    );
    const { error } = await admin.from("marketing_campaign_recipients").upsert(updates, { onConflict: "id" });
    if (error) {
      console.error("destinatários da campanha não gravaram:", error.message);
      break;
    }
    if (!sent.ok && /rate|limit/i.test(sent.error)) await sleep(2000);
    await sleep(600);
  }

  const { count } = await admin.from("marketing_campaign_recipients").select("id", { count: "exact", head: true }).eq("campaign_id", campaignId).eq("status", "pending");
  if (!count) {
    const { count: delivered } = await admin.from("marketing_campaign_recipients").select("id", { count: "exact", head: true }).eq("campaign_id", campaignId).neq("status", "failed");
    await admin
      .from("marketing_campaigns")
      .update(delivered ? { status: "sent", sent_at: row.sent_at ?? new Date().toISOString() } : { status: "failed", error: "Nenhum e-mail saiu. Confira a configuração do Resend." })
      .eq("id", campaignId);
  }
}

/** Disparo à mão: a pessoa prova que pode escrever (pela RLS), o servidor congela o público e a entrega vem depois. */
export async function startCampaign(client: EmailDb, admin: EmailDb, organizationId: string, userId: string, id: string): Promise<EmailResult<{ recipients: number }>> {
  const { data: row } = await client.from("marketing_campaigns").select("*").eq("organization_id", organizationId).eq("id", id).maybeSingle();
  if (!row) return { ok: false, error: "Esse e-mail não existe mais." };
  if (row.status !== "draft" && row.status !== "scheduled") return { ok: false, error: LOCKED };
  const problem = blocking(row);
  if (problem) return { ok: false, error: problem };

  const { data: allowed } = await client.from("marketing_campaigns").update({ updated_by: userId }).eq("id", id).in("status", ["draft", "scheduled"]).select("id").maybeSingle();
  if (!allowed) return { ok: false, error: LOCKED };
  const { data: claimed } = await admin.from("marketing_campaigns").update({ status: "sending", sent_at: new Date().toISOString(), scheduled_at: null }).eq("id", id).in("status", ["draft", "scheduled"]).select("*").maybeSingle();
  if (!claimed) return { ok: false, error: LOCKED };

  const frozen = await freezeRecipients(admin, claimed);
  if (!frozen.ok) {
    await admin.from("marketing_campaigns").update({ status: "draft", sent_at: null }).eq("id", id);
    return frozen;
  }
  return { ok: true, data: { recipients: frozen.data.count } };
}

/** Os agendados cuja hora chegou, de todas as equipes ou de uma: reserva, congela o público e entrega. */
export async function processDueCampaigns(admin: EmailDb, organizationId?: string) {
  let due = admin.from("marketing_campaigns").select("id").eq("status", "scheduled").lte("scheduled_at", new Date().toISOString()).limit(5);
  if (organizationId) due = due.eq("organization_id", organizationId);
  const { data: rows } = await due;
  for (const { id } of rows ?? []) {
    const { data: claimed } = await admin.from("marketing_campaigns").update({ status: "sending", sent_at: new Date().toISOString() }).eq("id", id).eq("status", "scheduled").select("*").maybeSingle();
    if (!claimed) continue;
    const frozen = await freezeRecipients(admin, claimed);
    if (!frozen.ok) {
      await admin.from("marketing_campaigns").update({ status: "failed", error: frozen.error.slice(0, 300) }).eq("id", id);
      continue;
    }
    await deliverCampaign(admin, id);
  }

  let stuck = admin.from("marketing_campaigns").select("id").eq("status", "sending").lte("sent_at", new Date(Date.now() - 10 * 60_000).toISOString()).limit(5);
  if (organizationId) stuck = stuck.eq("organization_id", organizationId);
  const { data: resumes } = await stuck;
  for (const { id } of resumes ?? []) await deliverCampaign(admin, id);
}

/* ---------------------------------------------- descadastro e webhook ---------------------------------------------- */

export async function unsubscribe(admin: EmailDb, token: string): Promise<EmailResult<{ email: string; team: string }>> {
  if (!isShareToken(token)) return { ok: false, error: "Link de descadastro inválido." };
  const { data, error } = await admin.rpc("unsubscribe_marketing_email", { p_token_hash: shareTokenHash(token) });
  if (error || !data || typeof data !== "object" || Array.isArray(data)) return { ok: false, error: "Link de descadastro inválido." };
  const result = data as { organization_id?: string; email?: string };
  const issuer = result.organization_id ? await getIssuer(admin, result.organization_id) : null;
  return { ok: true, data: { email: result.email ?? "", team: issuer?.name ?? "a equipe" } };
}

export async function unsubscribeTarget(admin: EmailDb, token: string): Promise<{ email: string; team: string } | null> {
  if (!isShareToken(token)) return null;
  const { data } = await admin.from("marketing_campaign_recipients").select("email, organization_id, unsubscribed_at").eq("unsubscribe_hash", shareTokenHash(token)).maybeSingle();
  if (!data) return null;
  const issuer = await getIssuer(admin, data.organization_id);
  return { email: data.email, team: issuer?.name ?? "a equipe" };
}

type ResendEvent = { type: string; created_at?: string; data?: { email_id?: string; created_at?: string; click?: { link?: string } } };

/** O que o Resend conta de cada entrega, aplicado ao destinatário da campanha ou ao envio do NPS. */
export async function recordResendEvent(admin: EmailDb, event: ResendEvent) {
  const id = event.data?.email_id;
  if (!id) return;
  const at = event.created_at ?? new Date().toISOString();

  const { data: recipient } = await admin.from("marketing_campaign_recipients").select("id, organization_id, campaign_id, opened_at, clicked_at").eq("resend_id", id).maybeSingle();
  if (recipient) {
    const patch: Database["public"]["Tables"]["marketing_campaign_recipients"]["Update"] =
      event.type === "email.delivered"
        ? { status: "delivered", delivered_at: at }
        : event.type === "email.opened"
          ? { opened_at: recipient.opened_at ?? at }
          : event.type === "email.clicked"
            ? { clicked_at: recipient.clicked_at ?? at, opened_at: recipient.opened_at ?? at }
            : event.type === "email.bounced"
              ? { status: "bounced", bounced_at: at }
              : event.type === "email.complained"
                ? { complained_at: at }
                : {};
    if (Object.keys(patch).length) await admin.from("marketing_campaign_recipients").update(patch).eq("id", recipient.id);
    const link = event.data?.click?.link;
    if (event.type === "email.clicked" && link) {
      await admin.from("marketing_campaign_clicks").insert({ organization_id: recipient.organization_id, campaign_id: recipient.campaign_id, recipient_id: recipient.id, url: link.slice(0, 2048), at });
    }
    if (event.type === "email.complained") {
      const { data: row } = await admin.from("marketing_campaign_recipients").select("email").eq("id", recipient.id).maybeSingle();
      if (row) await admin.from("marketing_unsubscribes").upsert({ organization_id: recipient.organization_id, email: row.email.toLowerCase(), campaign_id: recipient.campaign_id }, { onConflict: "organization_id,email", ignoreDuplicates: true });
    }
    return;
  }

  const next = event.type === "email.delivered" ? "delivered" : event.type === "email.opened" || event.type === "email.clicked" ? "read" : event.type === "email.bounced" ? "failed" : null;
  if (!next) return;
  const from = next === "delivered" ? ["sent"] : next === "read" ? ["sent", "delivered"] : ["sent", "delivered"];
  await admin
    .from("nps_sends")
    .update(next === "failed" ? { status: "failed", error: "O e-mail voltou: o endereço não recebe mensagens." } : { status: next })
    .eq("delivery_id", id)
    .in("status", from);
}
