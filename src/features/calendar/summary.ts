import { TZDate } from "@date-fns/tz";
import { HOUSE_TIME_ZONE, houseDay } from "@/lib/utils/day";
import { randomId } from "@/lib/utils/id";

/**
 * O lado leve da agenda: os tipos e as contas de horário que o servidor e a tela fazem do mesmo jeito. Todo
 * horário é lido no fuso da casa, e não no do navegador, para o mesmo compromisso cair na mesma hora para a
 * equipe inteira e o HTML do servidor bater com o da hidratação.
 */

export const calendarKindValues = ["meeting", "call", "visit", "delivery", "task", "reminder"] as const;
export const calendarStatusValues = ["scheduled", "done", "canceled"] as const;

export type CalendarEventKind = (typeof calendarKindValues)[number];
export type CalendarEventStatus = (typeof calendarStatusValues)[number];

export type CalendarPerson = { id: string; name: string; avatarUrl: string | null };

export type CalendarClient = {
  id: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  avatarUrl: string | null;
};

/** Um item da conferência, no molde da subtarefa: o que conferir, se já foi e quem cuida, quando é alguém em específico. */
export type CalendarChecklistItem = { id: string; label: string; done: boolean; assigneeId: string | null };

export type CalendarEvent = {
  id: string;
  title: string;
  kind: CalendarEventKind;
  status: CalendarEventStatus;
  client: CalendarClient | null;
  /** Quem responde pelo compromisso; nulo quando a pessoa saiu da equipe. */
  ownerId: string | null;
  /** Quem mais está envolvido, sem repetir quem responde. */
  peopleIds: string[];
  /** O instante em que começa, em ISO. */
  startsAt: string;
  durationMinutes: number;
  location: string;
  notes: string;
  checklist: CalendarChecklistItem[];
  closedAt: string | null;
  /** Quando foi confirmado com o contato; nulo enquanto não foi. Só existe em compromisso agendado. */
  confirmedAt: string | null;
  /** A conversa de onde o compromisso foi marcado, quando veio de uma. */
  conversationId: string | null;
  /** Quando foi marcado, em ISO: é onde o cartão dele entra na conversa. */
  createdAt: string;
};

export const DAY_MINUTES = 24 * 60;
export const MIN_DURATION = 5;
export const MAX_DURATION = 12 * 60;
export const DEFAULT_DURATION = 30;
export const MAX_CHECKLIST = 30;
export const MAX_PEOPLE = 30;
/** Os dias que a faixa do alto mostra de cada vez. */
export const STRIP_DAYS = 14;
/** O passo da grade de horários: o que a agenda oferece ao criar e ao sugerir. */
export const SLOT_STEP = 15;
/** A janela em que a agenda sugere horário livre: ninguém quer reunião às três da manhã. */
export const WORK_START = 8 * 60;
export const WORK_END = 19 * 60;

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Um dia válido no formato `2026-12-14`. Recusa também o que tem a forma certa e não existe, como dia 31 de junho. */
export function isDay(value: string | undefined | null): value is string {
  if (!value || !DAY_PATTERN.test(value)) return false;
  const at = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === value;
}

/** O dia somado de `amount` dias. A conta é feita em UTC, onde todo dia tem 24 horas. */
export function shiftDay(day: string, amount: number) {
  const at = new Date(`${day}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + amount);
  return at.toISOString().slice(0, 10);
}

/** Quantos dias vão de `from` até `to`; negativo quando `to` vem antes. */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

const clockFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: HOUSE_TIME_ZONE, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

function clockParts(at: Date) {
  const parts = clockFormatter.formatToParts(at);
  const read = (type: "hour" | "minute" | "second") => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { hour: read("hour"), minute: read("minute"), second: read("second") };
}

/** Os minutos desde a meia-noite, no fuso da casa. */
export function minuteOfDay(at: Date | string) {
  const { hour, minute } = clockParts(typeof at === "string" ? new Date(at) : at);
  return hour * 60 + minute;
}

/** Os segundos desde a meia-noite, no fuso da casa: é o que a contagem até o fim do dia lê. */
export function secondOfDay(at: Date) {
  const { hour, minute, second } = clockParts(at);
  return hour * 3600 + minute * 60 + second;
}

/** O instante de um horário de um dia da casa, em ISO. */
export function instantOf(day: string, minutes: number) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(new TZDate(year, month - 1, date, Math.floor(minutes / 60), minutes % 60, HOUSE_TIME_ZONE).getTime()).toISOString();
}

/** O dia da casa em que o compromisso começa: é a esse dia que ele pertence. */
export function eventDay(event: Pick<CalendarEvent, "startsAt">) {
  return houseDay(new Date(event.startsAt));
}

/** Onde o compromisso começa e termina na linha do dia, em minutos. O que passa da meia-noite é cortado nela. */
export function eventSpan(event: Pick<CalendarEvent, "startsAt" | "durationMinutes">) {
  const start = minuteOfDay(event.startsAt);
  return { start, end: Math.min(start + event.durationMinutes, DAY_MINUTES) };
}

const pad = (value: number) => String(value).padStart(2, "0");

/** `08:15`, a partir dos minutos do dia. */
export function clockLabel(minutes: number) {
  const inDay = ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return `${pad(Math.floor(inDay / 60))}:${pad(inDay % 60)}`;
}

/** `45 min`, `1 h`, `1 h 30 min`. */
export function durationLabel(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** `08:15 às 08:30 (15 min)`, a linha de horário do cartão. */
export function spanLabel(event: Pick<CalendarEvent, "startsAt" | "durationMinutes">) {
  const start = minuteOfDay(event.startsAt);
  return `${clockLabel(start)} às ${clockLabel(start + event.durationMinutes)} (${durationLabel(event.durationMinutes)})`;
}

/** Todo mundo que o compromisso ocupa: quem responde e quem está envolvido, sem repetição. */
export function eventPeople(event: Pick<CalendarEvent, "ownerId" | "peopleIds">) {
  return [...new Set([...(event.ownerId ? [event.ownerId] : []), ...event.peopleIds])];
}

export function involves(event: Pick<CalendarEvent, "ownerId" | "peopleIds">, personId: string) {
  return event.ownerId === personId || event.peopleIds.includes(personId);
}

/** O que se quer marcar, para a agenda dizer com o que bate. */
export type CalendarSlot = { id?: string; day: string; start: number; durationMinutes: number; peopleIds: string[] };

/**
 * Os compromissos marcados que batem com o horário pedido: no mesmo dia, cruzando no relógio e com pelo menos
 * uma pessoa em comum. Concluído e cancelado não ocupam ninguém.
 */
export function conflictsOf(events: CalendarEvent[], slot: CalendarSlot) {
  const end = slot.start + slot.durationMinutes;
  return events.filter((event) => {
    if (event.id === slot.id || event.status !== "scheduled" || eventDay(event) !== slot.day) return false;
    const span = eventSpan(event);
    if (span.start >= end || span.end <= slot.start) return false;
    return eventPeople(event).some((person) => slot.peopleIds.includes(person));
  });
}

/**
 * Os próximos horários em que as pessoas do compromisso estão livres pelo tempo pedido, dentro do expediente.
 * `after` é o minuto a partir do qual vale procurar: no dia de hoje, é agora.
 */
export function openSlots(events: CalendarEvent[], slot: CalendarSlot, after = 0, limit = 3) {
  const found: number[] = [];
  const first = Math.max(WORK_START, Math.ceil(after / SLOT_STEP) * SLOT_STEP);
  for (let start = first; start + slot.durationMinutes <= WORK_END && found.length < limit; start += SLOT_STEP) {
    if (start === slot.start) continue;
    if (conflictsOf(events, { ...slot, start }).length === 0) {
      found.push(start);
      /* Sugestão colada na anterior não ajuda a escolher: a seguinte sai depois que esta termina. */
      start += Math.max(slot.durationMinutes, SLOT_STEP) - SLOT_STEP;
    }
  }
  return found;
}

/** Uma coluna para cada compromisso que divide o horário com outro, como nas agendas de sempre. */
export type CalendarLane = { event: CalendarEvent; start: number; end: number; lane: number; lanes: number };

/**
 * Distribui os compromissos do dia em colunas. `minSpan` é a altura mínima de um cartão em minutos: um
 * compromisso de cinco minutos ainda ocupa a altura de um alvo de toque, então é com ela que se mede quem
 * encosta em quem.
 */
export function layoutDay(events: CalendarEvent[], minSpan: number): CalendarLane[] {
  const items = events
    .map((event) => {
      const span = eventSpan(event);
      return { event, start: span.start, end: span.end, visualEnd: Math.max(span.end, span.start + minSpan) };
    })
    .sort((a, b) => a.start - b.start || b.visualEnd - a.visualEnd);

  const placed: CalendarLane[] = [];
  let cluster: { item: (typeof items)[number]; lane: number }[] = [];
  let clusterEnd = -1;

  const flush = () => {
    const lanes = cluster.reduce((most, entry) => Math.max(most, entry.lane + 1), 0);
    for (const entry of cluster) placed.push({ event: entry.item.event, start: entry.item.start, end: entry.item.end, lane: entry.lane, lanes });
    cluster = [];
  };

  for (const item of items) {
    if (cluster.length > 0 && item.start >= clusterEnd) flush();
    const taken = new Set(cluster.filter((entry) => entry.item.visualEnd > item.start).map((entry) => entry.lane));
    let lane = 0;
    while (taken.has(lane)) lane += 1;
    cluster.push({ item, lane });
    clusterEnd = cluster.length === 1 ? item.visualEnd : Math.max(clusterEnd, item.visualEnd);
  }
  flush();

  return placed;
}

/** Uma linha nova da conferência, com identificador que não depende do banco. */
export function newChecklistItem(label: string): CalendarChecklistItem {
  return { id: randomId(), label, done: false, assigneeId: null };
}
