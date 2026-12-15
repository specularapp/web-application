import type { SupabaseClient } from "@supabase/supabase-js";
import { dbMessage } from "@/lib/db/message";
import type { Database, Json } from "@/types/database";
import type { CreateCalendarEventInput, UpdateCalendarEventInput } from "./schemas";
import { instantOf, shiftDay, type CalendarChecklistItem, type CalendarClient, type CalendarEvent, type CalendarEventStatus } from "./summary";

type CalendarDb = SupabaseClient<Database>;
type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: string };
type EventRow = Database["public"]["Tables"]["calendar_events"]["Row"] & {
  clients: { id: string; name: string; company: string | null; email: string | null; phone: string | null; avatar_url: string | null } | null;
  calendar_event_people: { user_id: string }[];
};

const EVENT_COLUMNS = "*, clients(id, name, company, email, phone, avatar_url), calendar_event_people(user_id)";
const NOT_FOUND = "Compromisso não encontrado.";
/** O teto de uma janela: catorze dias de uma equipe cheia ainda cabem com folga. */
const RANGE_LIMIT = 1000;

/* A conferência é jsonb, então o banco devolve o que estiver lá: só entra na tela o que tem a forma certa. */
function checklistOf(value: Json): CalendarChecklistItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const { id, label, done, assigneeId } = item;
    return typeof id === "string" && typeof label === "string" ? [{ id, label, done: done === true, assigneeId: typeof assigneeId === "string" ? assigneeId : null }] : [];
  });
}

const clientOf = (row: NonNullable<EventRow["clients"]>): CalendarClient => ({
  id: row.id,
  name: row.name,
  company: row.company ?? undefined,
  email: row.email ?? undefined,
  phone: row.phone ?? undefined,
  avatarUrl: row.avatar_url,
});

const eventOf = (row: EventRow): CalendarEvent => ({
  id: row.id,
  title: row.title,
  kind: row.kind,
  status: row.status,
  client: row.clients ? clientOf(row.clients) : null,
  ownerId: row.owner_id,
  peopleIds: row.calendar_event_people.map((person) => person.user_id).filter((id) => id !== row.owner_id),
  startsAt: row.starts_at,
  durationMinutes: row.duration_minutes,
  location: row.location,
  notes: row.notes,
  checklist: checklistOf(row.checklist),
  closedAt: row.closed_at,
  confirmedAt: row.confirmed_at ?? null,
  conversationId: row.conversation_id ?? null,
  createdAt: row.created_at,
});

/** Os compromissos que começam entre dois dias da casa, os dois incluídos, na ordem do relógio. */
export async function listCalendarEvents(client: CalendarDb, organizationId: string, from: string, to: string): Promise<CalendarEvent[]> {
  const { data } = await client
    .from("calendar_events")
    .select(EVENT_COLUMNS)
    .eq("organization_id", organizationId)
    .gte("starts_at", instantOf(from, 0))
    .lt("starts_at", instantOf(shiftDay(to, 1), 0))
    .order("starts_at")
    .limit(RANGE_LIMIT);

  return (data ?? []).map((row) => eventOf(row as unknown as EventRow));
}

/** Os compromissos da equipe que foram marcados de dentro de uma conversa, na ordem em que foram marcados. */
export async function listConversationEvents(client: CalendarDb, organizationId: string): Promise<CalendarEvent[]> {
  const { data } = await client
    .from("calendar_events")
    .select(EVENT_COLUMNS)
    .eq("organization_id", organizationId)
    .not("conversation_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(RANGE_LIMIT);

  return (data ?? []).map((row) => eventOf(row as unknown as EventRow));
}

export async function getCalendarEvent(client: CalendarDb, organizationId: string, id: string): Promise<CalendarEvent | null> {
  const { data } = await client.from("calendar_events").select(EVENT_COLUMNS).eq("organization_id", organizationId).eq("id", id).maybeSingle();
  return data ? eventOf(data as unknown as EventRow) : null;
}

/** Os cadastros ativos que podem ser ligados a um compromisso, sem levar a ficha inteira para a agenda. */
export async function listCalendarClients(client: CalendarDb, organizationId: string): Promise<CalendarClient[]> {
  const { data } = await client
    .from("clients")
    .select("id, name, company, email, phone, avatar_url")
    .eq("organization_id", organizationId)
    .eq("active", true)
    .order("name")
    .limit(500);

  return (data ?? []).map(clientOf);
}

/* Quem responde não entra na lista de envolvidos: ele já está no compromisso pela própria coluna. */
const peopleWithout = (people: string[], ownerId: string | null) => [...new Set(people)].filter((id) => id !== ownerId);

async function reload(client: CalendarDb, organizationId: string, id: string, fallback: string): Promise<ServiceResult<CalendarEvent>> {
  const event = await getCalendarEvent(client, organizationId, id);
  return event ? { ok: true, data: event } : { ok: false, error: fallback };
}

export async function createCalendarEvent(client: CalendarDb, organizationId: string, userId: string, input: CreateCalendarEventInput): Promise<ServiceResult<CalendarEvent>> {
  const { data, error } = await client
    .from("calendar_events")
    .insert({
      organization_id: organizationId,
      title: input.title,
      kind: input.kind,
      client_id: input.clientId,
      owner_id: input.ownerId,
      starts_at: input.startsAt,
      duration_minutes: input.durationMinutes,
      location: input.location,
      notes: input.notes,
      checklist: input.checklist,
      /* Só entra quando veio de uma conversa: o resto da agenda não depende desta coluna. */
      ...(input.conversationId ? { conversation_id: input.conversationId } : {}),
      created_by: userId,
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbMessage(error, "Não foi possível criar o compromisso.") };

  const people = peopleWithout(input.peopleIds, input.ownerId);
  if (people.length > 0) {
    const { error: peopleError } = await client.rpc("set_calendar_event_people", { p_event_id: data.id, p_user_ids: people });
    if (peopleError) {
      /* Sem os envolvidos o compromisso nasceria pela metade: sai inteiro, e a pessoa tenta de novo. */
      await client.from("calendar_events").delete().eq("organization_id", organizationId).eq("id", data.id);
      return { ok: false, error: dbMessage(peopleError, "Não foi possível registrar quem está envolvido.") };
    }
  }

  return reload(client, organizationId, data.id, "O compromisso foi criado, mas não pôde ser lido de volta.");
}

export async function updateCalendarEvent(client: CalendarDb, organizationId: string, input: UpdateCalendarEventInput): Promise<ServiceResult<CalendarEvent>> {
  const current = await getCalendarEvent(client, organizationId, input.id);
  if (!current) return { ok: false, error: NOT_FOUND };

  const patch: Database["public"]["Tables"]["calendar_events"]["Update"] = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.kind !== undefined) patch.kind = input.kind;
  if (input.clientId !== undefined) patch.client_id = input.clientId;
  if (input.ownerId !== undefined) patch.owner_id = input.ownerId;
  if (input.startsAt !== undefined) patch.starts_at = input.startsAt;
  /* Mudou o horário, a confirmação antiga não vale mais: o contato confirmou outro. */
  if (input.startsAt !== undefined && current.confirmedAt && Date.parse(input.startsAt) !== Date.parse(current.startsAt)) patch.confirmed_at = null;
  if (input.durationMinutes !== undefined) patch.duration_minutes = input.durationMinutes;
  if (input.location !== undefined) patch.location = input.location;
  if (input.notes !== undefined) patch.notes = input.notes;
  if (input.checklist !== undefined) patch.checklist = input.checklist;

  if (Object.keys(patch).length > 0) {
    const { error } = await client.from("calendar_events").update(patch).eq("organization_id", organizationId).eq("id", input.id);
    if (error) return { ok: false, error: dbMessage(error, "Não foi possível salvar o compromisso.") };
  }

  /* Trocar quem responde também mexe nos envolvidos: o novo responsável sai da lista, onde seria repetição. */
  if (input.peopleIds !== undefined || input.ownerId !== undefined) {
    const people = peopleWithout(input.peopleIds ?? current.peopleIds, input.ownerId ?? current.ownerId);
    const { error } = await client.rpc("set_calendar_event_people", { p_event_id: input.id, p_user_ids: people });
    if (error) return { ok: false, error: dbMessage(error, "Não foi possível registrar quem está envolvido.") };
  }

  return reload(client, organizationId, input.id, NOT_FOUND);
}

/** Concluir, cancelar ou reabrir. A hora do fechamento acompanha a situação, e o banco confere o par. */
export async function setCalendarEventStatus(client: CalendarDb, organizationId: string, id: string, status: CalendarEventStatus): Promise<ServiceResult<CalendarEvent>> {
  const { data, error } = await client
    .from("calendar_events")
    .update({ status, closed_at: status === "scheduled" ? null : new Date().toISOString() })
    .eq("organization_id", organizationId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: dbMessage(error, "Não foi possível mudar a situação do compromisso.") };
  if (!data) return { ok: false, error: NOT_FOUND };

  return reload(client, organizationId, id, NOT_FOUND);
}

/** Marca o compromisso como confirmado com o contato. Só o agendado confirma; o já confirmado segue como está. */
export async function confirmCalendarEvent(client: CalendarDb, organizationId: string, id: string): Promise<ServiceResult<CalendarEvent>> {
  const current = await getCalendarEvent(client, organizationId, id);
  if (!current) return { ok: false, error: NOT_FOUND };
  if (current.status !== "scheduled") return { ok: false, error: "Só dá para confirmar um compromisso que está agendado." };
  if (current.confirmedAt) return { ok: true, data: current };

  const { error } = await client.from("calendar_events").update({ confirmed_at: new Date().toISOString() }).eq("organization_id", organizationId).eq("id", id);
  if (error) return { ok: false, error: dbMessage(error, "Não foi possível confirmar o compromisso.") };

  return reload(client, organizationId, id, NOT_FOUND);
}

export async function deleteCalendarEvent(client: CalendarDb, organizationId: string, id: string): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await client.from("calendar_events").delete().eq("organization_id", organizationId).eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, error: dbMessage(error, "Não foi possível excluir o compromisso.") };
  return data ? { ok: true, data: { id: data.id } } : { ok: false, error: NOT_FOUND };
}
