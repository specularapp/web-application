import type { CreateCalendarEventInput } from "./schemas";
import { DEFAULT_DURATION, eventDay, instantOf, minuteOfDay, type CalendarChecklistItem, type CalendarEvent, type CalendarEventKind } from "./summary";

/**
 * O compromisso do jeito que a ficha edita: o dia e a hora separados, que é como a pessoa escolhe, e não o
 * instante único que o banco guarda. A ida e a volta entre os dois formatos moram aqui.
 */
export type EventDraft = {
  /** Nulo enquanto o compromisso ainda não foi agendado. */
  id: string | null;
  title: string;
  kind: CalendarEventKind;
  clientId: string | null;
  ownerId: string;
  peopleIds: string[];
  day: string;
  /** Os minutos desde a meia-noite em que começa. */
  start: number;
  durationMinutes: number;
  location: string;
  notes: string;
  checklist: CalendarChecklistItem[];
};

/** O rascunho de um compromisso que já existe. Sem responsável (a pessoa saiu da equipe), quem abre assume. */
export function draftOf(event: CalendarEvent, fallbackOwnerId: string): EventDraft {
  return {
    id: event.id,
    title: event.title,
    kind: event.kind,
    clientId: event.client?.id ?? null,
    ownerId: event.ownerId ?? fallbackOwnerId,
    peopleIds: event.peopleIds,
    day: eventDay(event),
    start: minuteOfDay(event.startsAt),
    durationMinutes: event.durationMinutes,
    location: event.location,
    notes: event.notes,
    checklist: event.checklist,
  };
}

export function blankDraft(seed: { day: string; start: number; ownerId: string }): EventDraft {
  return {
    id: null,
    title: "",
    kind: "meeting",
    clientId: null,
    ownerId: seed.ownerId,
    peopleIds: [],
    day: seed.day,
    start: seed.start,
    durationMinutes: DEFAULT_DURATION,
    location: "",
    notes: "",
    checklist: [],
  };
}

/** O que vai para o servidor: os campos da ficha, com o dia e a hora de volta num instante só. */
export function payloadOf(draft: EventDraft): CreateCalendarEventInput {
  return {
    title: draft.title,
    kind: draft.kind,
    clientId: draft.clientId,
    ownerId: draft.ownerId,
    peopleIds: draft.peopleIds,
    startsAt: instantOf(draft.day, draft.start),
    durationMinutes: draft.durationMinutes,
    location: draft.location,
    notes: draft.notes,
    checklist: draft.checklist,
  };
}

/** Se a ficha mudou o que só grava com o botão. A conferência fica de fora: num compromisso agendado ela grava na hora. */
export function fieldsChanged(a: EventDraft, b: EventDraft) {
  return (
    a.title.trim() !== b.title.trim() ||
    a.kind !== b.kind ||
    a.clientId !== b.clientId ||
    a.ownerId !== b.ownerId ||
    a.location.trim() !== b.location.trim() ||
    a.notes.trim() !== b.notes.trim() ||
    scheduleChanged(a, b) ||
    [...a.peopleIds].sort().join() !== [...b.peopleIds].sort().join()
  );
}

export const scheduleChanged = (a: EventDraft, b: EventDraft) => a.day !== b.day || a.start !== b.start || a.durationMinutes !== b.durationMinutes;
