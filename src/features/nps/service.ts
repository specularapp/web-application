import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendThroughChannel } from "@/features/channels/service";
import { getIssuer, listTeamMembers } from "@/features/organizations/service";
import { dbMessage } from "@/lib/db/message";
import { siteConfig } from "@/lib/metadata";
import { composeHouseEmail, deliverTracked, escapeHtml, strong } from "@/lib/resend/template";
import { isShareToken, shareCredentials, shareToken, shareTokenHash } from "@/lib/security/share-token";
import type { Database, Json } from "@/types/database";
import { fillSurveyText, groupOf, themesOf } from "./labels";
import type { CreateSendInput, SaveRuleInput, SaveSurveyInput, SubmitResponseInput } from "./schemas";
import type {
  Answer,
  DispatchRule,
  NpsChannel,
  NpsClient,
  NpsData,
  NpsGroup,
  NpsMember,
  NpsResponse,
  NpsSend,
  NpsService,
  Question,
  SendStatus,
  Survey,
  SurveyThanks,
  Treatment,
  TreatmentEvent,
  TreatmentStatus,
} from "./types";

/*
 * O NPS contra o banco (2026-12-09). As telas recebem `NpsData` como recebiam da amostra; aqui é que ela sai das
 * tabelas. Os envios das regras nascem no banco, pelos gatilhos dos eventos; o servidor só entrega o que venceu
 * (`processDueNpsSends`), com o link pessoal derivado do id e da versão do envio, como os outros links públicos.
 */

export type NpsDb = SupabaseClient<Database>;
export type NpsResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const FAILED = "Não foi possível concluir a operação. Tente de novo em instantes.";
const SERVICES: NpsService[] = ["site", "app", "branding", "ecommerce", "support"];
const GROUPS: NpsGroup[] = ["promoter", "passive", "detractor"];
const SYSTEM = "Sistema";

const ensureRead = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

const surveyUrl = (id: string, version: number) => `${siteConfig.url}/pesquisa/${shareToken("nps-survey", id, version)}`;
export const sendUrl = (id: string, version: number) => `${siteConfig.url}/pesquisa/${shareToken("nps-send", id, version)}`;

const asService = (value: string | null | undefined): NpsService => (SERVICES.includes(value as NpsService) ? (value as NpsService) : "site");

/* ---------------------------------------------- leitura ---------------------------------------------- */

function questionsOf(value: Json): Question[] {
  return Array.isArray(value) ? (value as unknown as Question[]) : [];
}

function thanksOf(value: Json): Record<NpsGroup, SurveyThanks> {
  const source = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, { title?: string; text?: string }>) : {};
  return Object.fromEntries(GROUPS.map((group) => [group, { title: source[group]?.title ?? "", text: source[group]?.text ?? "" }])) as Record<NpsGroup, SurveyThanks>;
}

type SurveyRow = Database["public"]["Tables"]["nps_surveys"]["Row"];

function surveyOf(row: SurveyRow, names: Map<string, string>): Survey & { link: string | null } {
  return {
    id: row.id,
    name: row.name,
    status: row.status as Survey["status"],
    services: row.services.filter((service): service is NpsService => SERVICES.includes(service as NpsService)),
    intro: row.intro,
    questions: questionsOf(row.questions),
    thanks: thanksOf(row.thanks),
    testimonial: row.testimonial,
    publicLink: row.public_link,
    accent: row.accent,
    updatedAt: row.updated_at,
    updatedBy: (row.updated_by && names.get(row.updated_by)) || SYSTEM,
    link: row.public_link && row.link_token_hash ? surveyUrl(row.id, row.link_token_version) : null,
  };
}

/** A chave do contato na tela: o projeto avaliado, ou o próprio envio e a própria resposta quando não há projeto. */
const keyOf = (projectId: string | null, fallback: string) => projectId ?? fallback;

export async function loadNps(client: NpsDb, organizationId: string): Promise<NpsData> {
  const [surveys, rules, sends, responses, treatments, projects, members] = await Promise.all([
    client.from("nps_surveys").select("*").eq("organization_id", organizationId).order("updated_at", { ascending: false }).limit(200),
    client.from("nps_rules").select("*").eq("organization_id", organizationId).order("created_at").limit(200),
    client.from("nps_sends").select("*").eq("organization_id", organizationId).order("scheduled_at", { ascending: false }).limit(1000),
    client.from("nps_responses").select("*").eq("organization_id", organizationId).order("answered_at", { ascending: false }).limit(2000),
    client.from("nps_treatments").select("*, nps_treatment_events(*)").eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(1000),
    client
      .from("projects")
      .select("id, name, reference, service_line, clients!inner(id, name, company, email, phone)")
      .eq("organization_id", organizationId)
      .neq("status", "cancelled")
      .order("updated_at", { ascending: false })
      .limit(1000),
    listTeamMembers(client, organizationId),
  ]);
  for (const result of [surveys, rules, sends, responses, treatments, projects]) ensureRead(result.error);

  const team: NpsMember[] = members.map((member) => ({ id: member.userId, name: member.name || member.email || "Pessoa da equipe", role: member.headline || "Equipe" }));
  const names = new Map(team.map((member) => [member.id, member.name]));

  const clients = new Map<string, NpsClient>();
  for (const project of projects.data ?? []) {
    const owner = project.clients;
    clients.set(project.id, {
      id: project.id,
      contact: { name: owner.name, company: owner.company ?? "", email: owner.email ?? "", phone: owner.phone ?? "" },
      project: { id: project.id, name: project.name, reference: project.reference, service: asService(project.service_line) },
    });
  }
  const remember = (key: string, contact: NpsClient["contact"], project: { name: string; reference: string; service: string }) => {
    if (!clients.has(key)) clients.set(key, { id: key, contact, project: { id: key, name: project.name || "Link aberto", reference: project.reference, service: asService(project.service) } });
  };

  const sendRows = sends.data ?? [];
  const mappedSends: NpsSend[] = sendRows.map((row) => {
    const key = keyOf(row.project_id, `envio:${row.id}`);
    remember(key, { name: row.contact_name, company: row.contact_company, email: row.contact_email ?? "", phone: row.contact_phone ?? "" }, { name: row.project_name, reference: row.project_reference, service: row.service });
    return {
      id: row.id,
      ruleId: row.rule_id,
      surveyId: row.survey_id,
      clientId: key,
      channel: row.channel as NpsChannel,
      scheduledAt: row.scheduled_at,
      sentAt: row.sent_at,
      status: row.status as SendStatus,
      reminded: row.reminded,
      responseId: null,
      error: row.error,
    };
  });

  const treatmentRows = treatments.data ?? [];
  const treatmentByResponse = new Map(treatmentRows.map((row) => [row.response_id, row.id]));
  const sendIndex = new Map(mappedSends.map((send) => [send.id, send]));

  const mappedResponses: NpsResponse[] = (responses.data ?? []).map((row) => {
    const key = keyOf(row.project_id, row.send_id ? `envio:${row.send_id}` : `resposta:${row.id}`);
    remember(key, { name: row.respondent_name || "Cliente do link aberto", company: row.respondent_company, email: row.respondent_email ?? "", phone: "" }, { name: row.project_name, reference: row.project_reference, service: row.service });
    if (row.send_id) {
      const send = sendIndex.get(row.send_id);
      if (send) send.responseId = row.id;
    }
    const comment = Object.values(row.answers && typeof row.answers === "object" && !Array.isArray(row.answers) ? row.answers : {}).find((value): value is string => typeof value === "string");
    return {
      id: row.id,
      surveyId: row.survey_id,
      clientId: key,
      channel: row.channel as NpsChannel,
      sentAt: row.sent_at,
      answeredAt: row.answered_at,
      score: row.score,
      answers: (row.answers ?? {}) as Record<string, Answer>,
      comment: row.comment || comment || "",
      themes: row.themes,
      treatmentId: treatmentByResponse.get(row.id) ?? null,
    };
  });

  const mappedTreatments: Treatment[] = treatmentRows.map((row) => ({
    id: row.id,
    responseId: row.response_id,
    status: row.status as TreatmentStatus,
    ownerId: row.owner_id,
    createdAt: row.created_at,
    dueAt: row.due_at,
    firstContactAt: row.first_contact_at,
    closedAt: row.closed_at,
    recovered: row.recovered,
    events: [...(row.nps_treatment_events ?? [])]
      .sort((a, b) => a.at.localeCompare(b.at))
      .map((event): TreatmentEvent => ({ id: event.id, at: event.at, by: (event.actor_id && names.get(event.actor_id)) || SYSTEM, kind: event.kind as TreatmentEvent["kind"], text: event.text })),
  }));

  const mappedRules: DispatchRule[] = (rules.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    active: row.active,
    surveyId: row.survey_id,
    services: row.services.filter((service): service is NpsService => SERVICES.includes(service as NpsService)),
    event: row.event as DispatchRule["event"],
    delayHours: row.delay_hours,
    channel: row.channel as DispatchRule["channel"],
    message: row.message,
    reminderHours: row.reminder_hours,
    quietFrom: row.quiet_from,
    quietTo: row.quiet_to,
    cooldownDays: row.cooldown_days,
  }));

  return {
    now: new Date().toISOString(),
    team,
    clients: [...clients.values()],
    surveys: (surveys.data ?? []).map((row) => surveyOf(row, names)),
    responses: mappedResponses,
    treatments: mappedTreatments,
    rules: mappedRules,
    sends: mappedSends,
  };
}

export async function getSurvey(client: NpsDb, organizationId: string, id: string): Promise<(Survey & { link: string | null }) | null> {
  const { data, error } = await client.from("nps_surveys").select("*").eq("organization_id", organizationId).eq("id", id).maybeSingle();
  ensureRead(error);
  if (!data) return null;
  const members = await listTeamMembers(client, organizationId);
  return surveyOf(data, new Map(members.map((member) => [member.userId, member.name || member.email || SYSTEM])));
}

/* ---------------------------------------------- pesquisas ---------------------------------------------- */

const surveyValues = (input: SaveSurveyInput) => ({
  name: input.name,
  status: input.status,
  services: input.services,
  intro: input.intro,
  questions: input.questions as unknown as NonNullable<Json>,
  thanks: input.thanks as unknown as NonNullable<Json>,
  testimonial: input.testimonial,
  public_link: input.publicLink,
  accent: input.accent,
});

const NAME_TAKEN = "Já existe uma pesquisa com esse nome.";

export async function saveSurvey(client: NpsDb, organizationId: string, userId: string, input: SaveSurveyInput): Promise<NpsResult<{ id: string; link: string | null }>> {
  if (input.id) {
    const { data: current } = await client.from("nps_surveys").select("link_token_hash, link_token_version").eq("organization_id", organizationId).eq("id", input.id).maybeSingle();
    if (!current) return { ok: false, error: "Essa pesquisa não existe mais." };
    const link = input.publicLink && !current.link_token_hash ? shareCredentials("nps-survey", input.id, current.link_token_version).hash : current.link_token_hash;
    const { error } = await client
      .from("nps_surveys")
      .update({ ...surveyValues(input), link_token_hash: link, updated_by: userId })
      .eq("organization_id", organizationId)
      .eq("id", input.id);
    if (error) return { ok: false, error: error.code === "23505" ? NAME_TAKEN : dbMessage(error, FAILED) };
    return { ok: true, data: { id: input.id, link: input.publicLink ? surveyUrl(input.id, current.link_token_version) : null } };
  }

  const id = crypto.randomUUID();
  const { error } = await client.from("nps_surveys").insert({
    id,
    organization_id: organizationId,
    ...surveyValues(input),
    link_token_hash: input.publicLink ? shareCredentials("nps-survey", id, 1).hash : null,
    created_by: userId,
    updated_by: userId,
  });
  if (error) return { ok: false, error: error.code === "23505" ? NAME_TAKEN : dbMessage(error, FAILED) };
  return { ok: true, data: { id, link: input.publicLink ? surveyUrl(id, 1) : null } };
}

export async function setSurveyStatus(client: NpsDb, organizationId: string, userId: string, id: string, status: Survey["status"]): Promise<NpsResult> {
  const { data, error } = await client.from("nps_surveys").update({ status, updated_by: userId }).eq("organization_id", organizationId).eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, error: dbMessage(error, FAILED) };
  return data ? { ok: true, data: undefined } : { ok: false, error: "Essa pesquisa não existe mais." };
}

export async function duplicateSurvey(client: NpsDb, organizationId: string, userId: string, id: string): Promise<NpsResult<{ id: string }>> {
  const { data: source, error } = await client.from("nps_surveys").select("*").eq("organization_id", organizationId).eq("id", id).maybeSingle();
  if (error || !source) return { ok: false, error: error ? dbMessage(error, FAILED) : "Essa pesquisa não existe mais." };

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const name = `${source.name.slice(0, 64)} (cópia${attempt > 1 ? ` ${attempt}` : ""})`;
    const copy = crypto.randomUUID();
    const { error: insertError } = await client.from("nps_surveys").insert({
      id: copy,
      organization_id: organizationId,
      name,
      status: "draft",
      services: source.services,
      intro: source.intro,
      questions: source.questions,
      thanks: source.thanks,
      testimonial: source.testimonial,
      public_link: false,
      accent: source.accent,
      created_by: userId,
      updated_by: userId,
    });
    if (!insertError) return { ok: true, data: { id: copy } };
    if (insertError.code !== "23505") return { ok: false, error: dbMessage(insertError, FAILED) };
  }
  return { ok: false, error: NAME_TAKEN };
}

export async function deleteSurvey(client: NpsDb, organizationId: string, id: string): Promise<NpsResult> {
  const { error } = await client.from("nps_surveys").delete().eq("organization_id", organizationId).eq("id", id);
  return error ? { ok: false, error: dbMessage(error, FAILED) } : { ok: true, data: undefined };
}

/* ---------------------------------------------- regras ---------------------------------------------- */

const ruleValues = (input: SaveRuleInput) => ({
  name: input.name,
  active: input.active,
  survey_id: input.surveyId,
  services: input.services,
  event: input.event,
  delay_hours: input.delayHours,
  channel: input.channel,
  message: input.message,
  reminder_hours: input.reminderHours,
  quiet_from: input.quietFrom,
  quiet_to: input.quietTo,
  cooldown_days: input.cooldownDays,
});

export async function saveRule(client: NpsDb, organizationId: string, userId: string, input: SaveRuleInput): Promise<NpsResult<{ id: string }>> {
  if (input.id) {
    const { data, error } = await client.from("nps_rules").update(ruleValues(input)).eq("organization_id", organizationId).eq("id", input.id).select("id").maybeSingle();
    if (error) return { ok: false, error: dbMessage(error, FAILED) };
    return data ? { ok: true, data: { id: data.id } } : { ok: false, error: "Essa regra não existe mais." };
  }
  const { data, error } = await client.from("nps_rules").insert({ organization_id: organizationId, ...ruleValues(input), created_by: userId }).select("id").single();
  if (error || !data) return { ok: false, error: dbMessage(error, FAILED) };
  return { ok: true, data: { id: data.id } };
}

export async function setRuleActive(client: NpsDb, organizationId: string, id: string, active: boolean): Promise<NpsResult> {
  const { error } = await client.from("nps_rules").update({ active }).eq("organization_id", organizationId).eq("id", id);
  return error ? { ok: false, error: dbMessage(error, FAILED) } : { ok: true, data: undefined };
}

/** Excluir a regra cancela o que ela deixou na fila: ninguém recebe a pesquisa de uma regra que não existe mais. */
export async function deleteRule(client: NpsDb, organizationId: string, id: string): Promise<NpsResult> {
  const { error: cancelError } = await client.from("nps_sends").update({ status: "cancelled" }).eq("organization_id", organizationId).eq("rule_id", id).eq("status", "scheduled");
  if (cancelError) return { ok: false, error: dbMessage(cancelError, FAILED) };
  const { error } = await client.from("nps_rules").delete().eq("organization_id", organizationId).eq("id", id);
  return error ? { ok: false, error: dbMessage(error, FAILED) } : { ok: true, data: undefined };
}

/* ---------------------------------------------- envios ---------------------------------------------- */

type SendRow = Database["public"]["Tables"]["nps_sends"]["Row"];

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** Entrega um envio que já foi reservado (situação "enviada"): e-mail pelo Resend, WhatsApp pelo canal da equipe. */
async function deliverSend(admin: NpsDb, row: SendRow, reminder: boolean): Promise<{ ok: true; deliveryId: string | null } | { ok: false; error: string }> {
  const url = sendUrl(row.id, row.token_version);
  const [{ data: survey }, issuer] = await Promise.all([
    admin.from("nps_surveys").select("name, intro").eq("id", row.survey_id).maybeSingle(),
    getIssuer(admin, row.organization_id),
  ]);
  const team = issuer?.name ?? "A equipe";
  const values = { name: firstName(row.contact_name), project: row.project_name || null };
  const opening = fillSurveyText(row.message || survey?.intro || "Como foi trabalhar com a gente?", values);

  if (row.channel === "email") {
    if (!row.contact_email) return { ok: false, error: "O cliente não tem e-mail no cadastro." };
    const subject = reminder ? `Lembrete: ${opening}` : opening;
    const { html, text } = composeHouseEmail({
      subject,
      preheader: `${team} quer saber como foi${row.project_name ? ` o ${row.project_name}` : ""}.`,
      recipient: row.contact_email,
      tone: "survey",
      sender: { name: team, email: issuer?.email, phone: issuer?.phone },
      cards: [
        {
          badge: reminder ? "Lembrete da pesquisa" : "Pesquisa de satisfação",
          blocks: [
            { type: "title", text: reminder ? "Ainda dá tempo de responder" : `Oi, ${values.name}` },
            { type: "text", html: escapeHtml(opening) },
            ...(row.project_name ? [{ type: "text" as const, html: `É sobre o projeto ${strong(row.project_name)}.` }] : []),
          ],
        },
        {
          blocks: [
            { type: "subtitle", text: "Leva menos de dois minutos" },
            { type: "text", html: "A sua resposta vai só para a equipe e ajuda a melhorar o próximo projeto. O link é pessoal e aceita uma resposta." },
            { type: "button", label: "Responder a pesquisa", url },
          ],
        },
      ],
      reason: `Você recebeu porque ${escapeHtml(team)} concluiu um projeto com você.`,
    });
    const sent = await deliverTracked({ to: row.contact_email, subject: subject.slice(0, 200), html, text, fromName: team, replyTo: issuer?.email });
    return sent.ok ? { ok: true, deliveryId: sent.id } : sent;
  }

  if (row.channel === "whatsapp") {
    if (!row.contact_phone) return { ok: false, error: "O cliente não tem telefone no cadastro." };
    const text = `${reminder ? "Lembrete: " : ""}${opening}\n\nResponda em menos de dois minutos: ${url}`;
    const sent = await sendThroughChannel(admin, row.organization_id, "whatsapp", row.contact_phone, text);
    if (!sent.ok) return { ok: false, error: sent.error.slice(0, 300) };
    return { ok: true, deliveryId: sent.messageId };
  }

  return { ok: true, deliveryId: null };
}

/** Reserva o envio (de agendado para enviado, numa escrita só, para duas execuções não mandarem o mesmo) e entrega. */
async function claimAndDeliver(admin: NpsDb, id: string) {
  const { data: claimed } = await admin
    .from("nps_sends")
    .update({ status: "sent", sent_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "scheduled")
    .select("*")
    .maybeSingle();
  if (!claimed) return;
  const row = claimed.token_hash ? claimed : { ...claimed, token_hash: shareCredentials("nps-send", id, claimed.token_version).hash };
  if (!claimed.token_hash) await admin.from("nps_sends").update({ token_hash: row.token_hash }).eq("id", id);

  const result = await deliverSend(admin, row, false);
  await admin
    .from("nps_sends")
    .update(result.ok ? { delivery_id: result.deliveryId, error: "" } : { status: "failed", error: result.error.slice(0, 300) })
    .eq("id", id);
}

/**
 * O que venceu: os agendados cuja hora chegou e os lembretes das regras que pedem lembrete. Roda depois das telas do
 * NPS e pelo relógio (`/api/cron/agenda`); sem a equipe, varre todas.
 */
export async function processDueNpsSends(admin: NpsDb, organizationId?: string) {
  const now = new Date().toISOString();
  let due = admin.from("nps_sends").select("id").eq("status", "scheduled").lte("scheduled_at", now).order("scheduled_at").limit(25);
  if (organizationId) due = due.eq("organization_id", organizationId);
  const { data: rows } = await due;
  for (const row of rows ?? []) await claimAndDeliver(admin, row.id);

  let reminders = admin
    .from("nps_sends")
    .select("*, nps_rules!inner(reminder_hours)")
    .in("status", ["sent", "delivered", "read"])
    .eq("reminded", false)
    .not("nps_rules.reminder_hours", "is", null)
    .lte("sent_at", new Date(Date.now() - 3_600_000).toISOString())
    .limit(25);
  if (organizationId) reminders = reminders.eq("organization_id", organizationId);
  const { data: candidates } = await reminders;
  for (const candidate of candidates ?? []) {
    const hours = candidate.nps_rules.reminder_hours ?? 0;
    if (!candidate.sent_at || Date.parse(candidate.sent_at) + hours * 3_600_000 > Date.now()) continue;
    const { data: claimed } = await admin.from("nps_sends").update({ reminded: true, reminded_at: now }).eq("id", candidate.id).eq("reminded", false).select("*").maybeSingle();
    if (claimed) await deliverSend(admin, claimed, true);
  }
}

export async function createSend(client: NpsDb, admin: NpsDb, organizationId: string, userId: string, input: CreateSendInput): Promise<NpsResult<{ id: string; url: string }>> {
  const [{ data: project }, { data: survey }] = await Promise.all([
    client.from("projects").select("id, name, reference, service_line, clients!inner(id, name, company, email, phone)").eq("organization_id", organizationId).eq("id", input.projectId).maybeSingle(),
    client.from("nps_surveys").select("id, status").eq("organization_id", organizationId).eq("id", input.surveyId).maybeSingle(),
  ]);
  if (!project) return { ok: false, error: "Esse projeto não tem cliente ou não existe mais." };
  if (!survey) return { ok: false, error: "Essa pesquisa não existe mais." };
  if (survey.status !== "active") return { ok: false, error: "Ative a pesquisa antes de enviar." };

  const owner = project.clients;
  const phone = owner.phone ? (owner.phone.length <= 11 ? `55${owner.phone}` : owner.phone) : null;
  if (input.channel === "email" && !owner.email) return { ok: false, error: "O cliente não tem e-mail no cadastro." };
  if (input.channel === "whatsapp" && !phone) return { ok: false, error: "O cliente não tem telefone no cadastro." };

  const id = crypto.randomUUID();
  const token = shareCredentials("nps-send", id, 1);
  const now = new Date().toISOString();
  const { error } = await client.from("nps_sends").insert({
    id,
    organization_id: organizationId,
    survey_id: survey.id,
    client_id: owner.id,
    project_id: project.id,
    contact_name: owner.name.slice(0, 160),
    contact_company: (owner.company ?? "").slice(0, 160),
    contact_email: owner.email,
    contact_phone: phone,
    project_name: project.name.slice(0, 160),
    project_reference: project.reference.slice(0, 40),
    service: asService(project.service_line),
    channel: input.channel,
    scheduled_at: now,
    sent_at: input.channel === "link" ? now : null,
    status: input.channel === "link" ? "sent" : "scheduled",
    token_hash: token.hash,
    created_by: userId,
  });
  if (error) return { ok: false, error: dbMessage(error, FAILED) };

  if (input.channel !== "link") await claimAndDeliver(admin, id);
  const { data: after } = await admin.from("nps_sends").select("status, error").eq("id", id).maybeSingle();
  if (after?.status === "failed") return { ok: false, error: after.error || "O envio não saiu." };
  return { ok: true, data: { id, url: sendUrl(id, 1) } };
}

export async function cancelSend(client: NpsDb, organizationId: string, id: string): Promise<NpsResult> {
  const { data, error } = await client.from("nps_sends").update({ status: "cancelled" }).eq("organization_id", organizationId).eq("id", id).eq("status", "scheduled").select("id").maybeSingle();
  if (error) return { ok: false, error: dbMessage(error, FAILED) };
  return data ? { ok: true, data: undefined } : { ok: false, error: "Esse envio já saiu e não dá mais para cancelar." };
}

/** Mandar de novo um que falhou ou que ainda não foi respondido: volta para a fila agora e sai na hora. */
export async function resendSend(client: NpsDb, admin: NpsDb, organizationId: string, id: string): Promise<NpsResult> {
  const { data, error } = await client
    .from("nps_sends")
    .update({ status: "scheduled", scheduled_at: new Date().toISOString(), error: "" })
    .eq("organization_id", organizationId)
    .eq("id", id)
    .in("status", ["failed", "sent", "delivered", "read"])
    .neq("channel", "link")
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: dbMessage(error, FAILED) };
  if (!data) return { ok: false, error: "Esse envio não pode ser mandado de novo." };
  await claimAndDeliver(admin, id);
  const { data: after } = await admin.from("nps_sends").select("status, error").eq("id", id).maybeSingle();
  return after?.status === "failed" ? { ok: false, error: after.error || "O envio não saiu." } : { ok: true, data: undefined };
}

export async function sendLink(client: NpsDb, organizationId: string, id: string): Promise<NpsResult<{ url: string }>> {
  const { data } = await client.from("nps_sends").select("id, token_version, token_hash").eq("organization_id", organizationId).eq("id", id).maybeSingle();
  if (!data) return { ok: false, error: "Esse envio não existe mais." };
  if (!data.token_hash) {
    const { error } = await client.from("nps_sends").update({ token_hash: shareTokenHash(shareToken("nps-send", id, data.token_version)) }).eq("id", id);
    if (error) return { ok: false, error: dbMessage(error, FAILED) };
  }
  return { ok: true, data: { url: sendUrl(id, data.token_version) } };
}

/* ---------------------------------------------- tratativas ---------------------------------------------- */

async function logEvent(client: NpsDb, organizationId: string, userId: string, treatmentId: string, kind: TreatmentEvent["kind"], text: string) {
  const { error } = await client.from("nps_treatment_events").insert({ organization_id: organizationId, treatment_id: treatmentId, actor_id: userId, kind, text: text.slice(0, 2000) });
  return error;
}

export async function openTreatment(client: NpsDb, organizationId: string, userId: string, responseId: string): Promise<NpsResult<{ id: string }>> {
  const { data: response } = await client.from("nps_responses").select("id, score").eq("organization_id", organizationId).eq("id", responseId).maybeSingle();
  if (!response) return { ok: false, error: "Essa resposta não existe mais." };
  const { data, error } = await client.from("nps_treatments").insert({ organization_id: organizationId, response_id: responseId }).select("id").single();
  if (error || !data) return { ok: false, error: error?.code === "23505" ? "Essa resposta já tem tratativa." : dbMessage(error, FAILED) };
  const eventError = await logEvent(client, organizationId, userId, data.id, "created", `Tratativa aberta à mão pela nota ${response.score}.`);
  if (eventError) return { ok: false, error: dbMessage(eventError, FAILED) };
  return { ok: true, data: { id: data.id } };
}

export async function addTreatmentEvent(client: NpsDb, organizationId: string, userId: string, id: string, kind: "contact" | "note", text: string): Promise<NpsResult> {
  const { data: current } = await client.from("nps_treatments").select("status, first_contact_at").eq("organization_id", organizationId).eq("id", id).maybeSingle();
  if (!current) return { ok: false, error: "Essa tratativa não existe mais." };
  const eventError = await logEvent(client, organizationId, userId, id, kind, text);
  if (eventError) return { ok: false, error: dbMessage(eventError, FAILED) };
  if (kind === "contact" && !current.first_contact_at) {
    const { error } = await client
      .from("nps_treatments")
      .update({ first_contact_at: new Date().toISOString(), ...(current.status === "open" ? { status: "contacted" } : {}) })
      .eq("id", id);
    if (error) return { ok: false, error: dbMessage(error, FAILED) };
  }
  return { ok: true, data: undefined };
}

const statusText: Record<TreatmentStatus, string> = {
  open: "Situação mudou para aberta.",
  contacted: "Situação mudou para contatado.",
  review: "Situação mudou para em análise.",
  adjustment: "Situação mudou para em ajuste.",
  resolved: "Resolvida.",
  noReply: "Encerrada sem retorno do cliente.",
};

export async function setTreatmentStatus(client: NpsDb, organizationId: string, userId: string, id: string, status: TreatmentStatus, recovered: boolean | null): Promise<NpsResult> {
  const closing = status === "resolved" || status === "noReply";
  const { data, error } = await client
    .from("nps_treatments")
    .update({ status, closed_at: closing ? new Date().toISOString() : null, recovered: status === "resolved" ? recovered : null })
    .eq("organization_id", organizationId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: dbMessage(error, FAILED) };
  if (!data) return { ok: false, error: "Essa tratativa não existe mais." };
  const text = status === "resolved" ? (recovered ? "Resolvida: o cliente saiu satisfeito." : "Resolvida: o cliente segue insatisfeito.") : statusText[status];
  const eventError = await logEvent(client, organizationId, userId, id, "status", text);
  return eventError ? { ok: false, error: dbMessage(eventError, FAILED) } : { ok: true, data: undefined };
}

export async function setTreatmentOwner(client: NpsDb, organizationId: string, userId: string, id: string, ownerId: string | null): Promise<NpsResult> {
  const members = ownerId ? await listTeamMembers(client, organizationId) : [];
  const owner = members.find((member) => member.userId === ownerId);
  if (ownerId && !owner) return { ok: false, error: "Essa pessoa não está na equipe." };
  const { data, error } = await client.from("nps_treatments").update({ owner_id: ownerId }).eq("organization_id", organizationId).eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, error: dbMessage(error, FAILED) };
  if (!data) return { ok: false, error: "Essa tratativa não existe mais." };
  const eventError = await logEvent(client, organizationId, userId, id, "owner", owner ? `${owner.name || owner.email} ficou com a tratativa.` : "A tratativa ficou sem responsável.");
  return eventError ? { ok: false, error: dbMessage(eventError, FAILED) } : { ok: true, data: undefined };
}

/* ---------------------------------------------- público ---------------------------------------------- */

export type PublicSurvey = {
  survey: Survey;
  organization: { name: string; logoUrl: string | null; bannerUrl: string | null; website: string | null };
  /** Quem responde e o projeto, para a saudação; vazio no link aberto. */
  contact: { name: string; project: string } | null;
  /** Já respondida, cancelada ou pesquisa fora do ar: a página mostra o aviso em vez do formulário. */
  closed: "answered" | "cancelled" | "inactive" | null;
  openLink: boolean;
};

async function findByToken(admin: NpsDb, token: string) {
  const hash = shareTokenHash(token);
  const { data: send } = await admin.from("nps_sends").select("*").eq("token_hash", hash).maybeSingle();
  const surveyId = send?.survey_id;
  const surveyQuery = surveyId ? admin.from("nps_surveys").select("*").eq("id", surveyId) : admin.from("nps_surveys").select("*").eq("link_token_hash", hash);
  const { data: survey } = await surveyQuery.maybeSingle();
  if (!survey) return null;
  if (!send && !survey.public_link) return null;
  return { send, survey, hash };
}

export async function loadPublicSurvey(admin: NpsDb, token: string): Promise<PublicSurvey | null> {
  if (!isShareToken(token)) return null;
  const found = await findByToken(admin, token);
  if (!found) return null;
  const { send, survey } = found;
  const issuer = await getIssuer(admin, survey.organization_id);

  if (send && (send.status === "sent" || send.status === "delivered")) {
    await admin.from("nps_sends").update({ status: "read" }).eq("id", send.id).in("status", ["sent", "delivered"]);
  }

  const closed = send?.status === "answered" ? "answered" : send?.status === "cancelled" ? "cancelled" : survey.status !== "active" ? "inactive" : null;
  return {
    survey: surveyOf(survey, new Map()),
    organization: { name: issuer?.name ?? "Equipe", logoUrl: issuer?.logoUrl ?? null, bannerUrl: issuer?.bannerUrl ?? null, website: issuer?.website ?? null },
    contact: send ? { name: firstName(send.contact_name), project: send.project_name } : null,
    closed,
    openLink: !send,
  };
}

/** Confere as respostas contra as perguntas (obrigatórias, tipo, alternativas) antes de gravar. */
function cleanAnswers(questions: Question[], answers: Record<string, Answer>): { ok: true; score: number; answers: Record<string, Answer>; comment: string } | { ok: false; error: string } {
  const scoreQuestion = questions.find((question) => question.kind === "nps");
  const score = scoreQuestion ? answers[scoreQuestion.id] : undefined;
  if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > 10) return { ok: false, error: "Escolha uma nota de 0 a 10." };
  const group = groupOf(score);
  const clean: Record<string, Answer> = {};
  const comments: string[] = [];

  for (const question of questions) {
    if (question.showTo.length > 0 && !question.showTo.includes(group)) continue;
    const value = answers[question.id];
    const empty = value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
    if (empty) {
      if (question.required) return { ok: false, error: `Responda: ${question.title}` };
      continue;
    }
    const fits =
      (question.kind === "nps" && typeof value === "number") ||
      (question.kind === "stars" && typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5) ||
      (question.kind === "choice" && typeof value === "string" && question.options.includes(value)) ||
      (question.kind === "multiple" && Array.isArray(value) && value.every((option) => question.options.includes(option))) ||
      (question.kind === "yesNo" && typeof value === "boolean") ||
      (question.kind === "text" && typeof value === "string");
    if (!fits) return { ok: false, error: `Confira a resposta de: ${question.title}` };
    clean[question.id] = typeof value === "string" ? value.trim().slice(0, 2000) : value;
    if (question.kind === "text" && typeof value === "string" && value.trim()) comments.push(value.trim());
  }
  return { ok: true, score, answers: clean, comment: comments.join("\n\n").slice(0, 2000) };
}

export async function submitPublicResponse(admin: NpsDb, token: string, input: SubmitResponseInput): Promise<NpsResult<{ group: NpsGroup }>> {
  if (!isShareToken(token)) return { ok: false, error: "Pesquisa não encontrada." };
  const found = await findByToken(admin, token);
  if (!found) return { ok: false, error: "Pesquisa não encontrada." };
  if (found.survey.status !== "active") return { ok: false, error: "Esta pesquisa não está recebendo respostas agora." };

  const checked = cleanAnswers(questionsOf(found.survey.questions), input.answers as Record<string, Answer>);
  if (!checked.ok) return checked;

  const { error } = await admin.rpc("submit_nps_response", {
    p_token_hash: found.hash,
    p_score: checked.score,
    p_answers: checked.answers as unknown as NonNullable<Json>,
    p_comment: checked.comment,
    p_themes: themesOf(checked.comment),
    p_name: input.name ?? "",
    p_email: input.email || undefined,
  });
  if (error) return { ok: false, error: dbMessage(error, "Não foi possível guardar a resposta agora.") };
  return { ok: true, data: { group: groupOf(checked.score) } };
}
