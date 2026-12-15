"use client";

import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CalendarDotsIcon, FlagIcon, PlusIcon, TagIcon, UserIcon, UsersThreeIcon } from "@/components/ui/icon";
import { callAction } from "@/lib/action";
import { houseDay } from "@/lib/utils/day";
import { createCalendarEventAction, deleteCalendarEventAction, setCalendarEventStatusAction, updateCalendarEventAction } from "../actions";
import { blankDraft, draftOf, payloadOf, type EventDraft } from "../draft";
import { kindLabels, statusLabels } from "../labels";
import { DAY_PARAM, EVENT_PARAM, PERSON_PARAM, START_PARAM, TEAM_VALUE, inStrip, type CalendarQuery } from "../list";
import type { CalendarScreenData } from "../queries";
import {
  SLOT_STEP,
  WORK_START,
  calendarKindValues,
  calendarStatusValues,
  eventDay,
  involves,
  minuteOfDay,
  secondOfDay,
  shiftDay,
  type CalendarChecklistItem,
  type CalendarEvent,
  type CalendarEventKind,
  type CalendarEventStatus,
} from "../summary";
import { DayStrip, fullDayLabel } from "./day-strip";
import { DayTimeline } from "./day-timeline";
import { EventPanel, type SaveResult } from "./event-panel";
import styles from "./calendar.module.css";

const AGENDA_PATH = "/agenda";
/* O vazio da agenda no desenho do vazio das tabelas, com os glifos dos tipos de compromisso em volta. */
const EMPTY_SATELLITES = calendarKindValues.map((value) => kindLabels[value].icon);

/* O relógio da agenda anda de dez em dez segundos, que é o passo em que a linha de agora e o trecho já passado dos
   cartões deslizam. O valor só muda na virada do passo, então a tela só redesenha nela. */
const CLOCK_STEP = 10_000;

function subscribeClock(notify: () => void) {
  const timer = setInterval(notify, 1000);
  return () => clearInterval(timer);
}

const readClock = () => Math.floor(Date.now() / CLOCK_STEP);
const noClock = () => null;

/** O que a ficha mostra: um compromisso da lista ou um novo, ainda por agendar. */
type Selection = { mode: "event"; id: string } | { mode: "new"; nonce: number; draft: EventDraft } | null;

type CalendarBoardProps = CalendarScreenData & {
  query: CalendarQuery;
  /** Hoje no fuso da casa, visto pelo servidor: é o que vale até o relógio da tela começar a andar. */
  today: string;
};

export function CalendarBoard({ events: loaded, team, viewer, clients, query, today: serverToday }: CalendarBoardProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [navigating, startNavigation] = useTransition();

  /* A lista é do servidor, e a tela mexe nela na hora para não esperar a volta. Quando o servidor manda uma
     lista nova (outra janela de dias, ou a árvore refeita depois de gravar), ela toma o lugar. */
  const [seenLoaded, setSeenLoaded] = useState(loaded);
  const [events, setEvents] = useState(loaded);
  if (seenLoaded !== loaded) {
    setSeenLoaded(loaded);
    setEvents(loaded);
  }

  const windowKey = `${query.start}|${query.day}`;
  const [seenWindow, setSeenWindow] = useState(windowKey);
  const [day, setDay] = useState(query.day);
  if (seenWindow !== windowKey) {
    setSeenWindow(windowKey);
    setDay(query.day);
  }

  const [person, setPerson] = useState(query.person ?? viewer.id);
  const [kind, setKind] = useState<CalendarEventKind | null>(null);
  const [status, setStatus] = useState<CalendarEventStatus | null>(null);
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState<Selection>(query.eventId && loaded.some((event) => event.id === query.eventId) ? { mode: "event", id: query.eventId } : null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const clockStamp = useSyncExternalStore(subscribeClock, readClock, noClock);
  const now = clockStamp === null ? null : new Date(clockStamp * CLOCK_STEP);
  const today = now ? houseDay(now) : serverToday;
  const nowMinute = now ? minuteOfDay(now) : null;
  /* Os minutos de agora com a fração dos segundos: é o que posiciona a linha, para ela descer sem degrau. */
  const nowPosition = now ? secondOfDay(now) / 60 : null;

  const addressOf = (next: { start?: string; day?: string; person?: string; eventId?: string | null }) => {
    const params = new URLSearchParams();
    const start = next.start ?? query.start;
    const who = next.person ?? person;
    const eventId = next.eventId === undefined ? (selection?.mode === "event" ? selection.id : null) : next.eventId;
    params.set(START_PARAM, start);
    params.set(DAY_PARAM, next.day ?? day);
    if (who !== viewer.id) params.set(PERSON_PARAM, who);
    if (eventId) params.set(EVENT_PARAM, eventId);
    return `${AGENDA_PATH}?${params.toString()}`;
  };

  /* Dia, pessoa e compromisso aberto ficam no endereço sem navegar: o que mudou já está na tela, e o endereço
     só precisa lembrar para o link e para a recarga. */
  const remember = (next: Parameters<typeof addressOf>[0]) => window.history.replaceState(null, "", addressOf(next));

  const goTo = (start: string, nextDay: string) => startNavigation(() => router.push(addressOf({ start, day: nextDay, eventId: null }) as Route));

  const pickDay = (nextDay: string) => {
    if (!inStrip(query.start, nextDay)) {
      goTo(nextDay, nextDay);
      return;
    }
    setDay(nextDay);
    remember({ day: nextDay });
  };

  const pickPerson = (next: string) => {
    setPerson(next);
    remember({ person: next });
  };

  const select = (next: Selection) => {
    setSelection(next);
    remember({ eventId: next?.mode === "event" ? next.id : null });
  };

  const term = search.trim().toLocaleLowerCase("pt-BR");
  const visible = useMemo(
    () =>
      events.filter(
        (event) =>
          (person === TEAM_VALUE || involves(event, person)) &&
          (!kind || event.kind === kind) &&
          (!status || event.status === status) &&
          (!term || `${event.title} ${event.client?.name ?? ""} ${event.location}`.toLocaleLowerCase("pt-BR").includes(term)),
      ),
    [events, person, kind, status, term],
  );
  const dayEvents = useMemo(() => visible.filter((event) => eventDay(event) === day), [visible, day]);
  const counts = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const event of visible) {
      if (event.status === "canceled") continue;
      const key = eventDay(event);
      byDay.set(key, (byDay.get(key) ?? 0) + 1);
    }
    return byDay;
  }, [visible]);

  const selected = selection?.mode === "event" ? (events.find((event) => event.id === selection.id) ?? null) : null;
  const personName = person === TEAM_VALUE ? "Toda a equipe" : (team.find((entry) => entry.id === person)?.name ?? "Pessoa");

  const openNew = (start?: number) => {
    /* Sem hora escolhida, o próximo quarto de hora de hoje ou o começo do expediente nos outros dias. */
    const fallback = day === today && nowMinute !== null ? Math.min(Math.ceil((nowMinute + 1) / SLOT_STEP) * SLOT_STEP, 23 * 60) : WORK_START + 60;
    const ownerId = person === TEAM_VALUE ? viewer.id : person;
    select({ mode: "new", nonce: Date.now(), draft: blankDraft({ day, start: start ?? fallback, ownerId }) });
  };

  const replace = (event: CalendarEvent) => setEvents((current) => (current.some((entry) => entry.id === event.id) ? current.map((entry) => (entry.id === event.id ? event : entry)) : [...current, event]));

  const save = async (draft: EventDraft): Promise<SaveResult> => {
    const payload = payloadOf(draft);
    if (draft.id === null) {
      const result = await callAction(createCalendarEventAction(payload));
      if (!result.ok) return { ok: false, error: result.error, field: "field" in result ? result.field : undefined };
      replace(result.event);
      toast({ title: "Compromisso agendado", description: `${result.event.title}, ${fullDayLabel(draft.day)}.`, tone: "success" });
      if (inStrip(query.start, draft.day)) {
        setDay(draft.day);
        setSelection({ mode: "event", id: result.event.id });
        remember({ day: draft.day, eventId: result.event.id });
      } else {
        setSelection(null);
        goTo(draft.day, draft.day);
      }
      return { ok: true };
    }

    /* A conferência de um compromisso já agendado grava na hora, pelo próprio item: aqui vão só os campos. */
    const { checklist: _checklist, ...fields } = payload;
    const result = await callAction(updateCalendarEventAction({ id: draft.id, ...fields }));
    if (!result.ok) return { ok: false, error: result.error, field: "field" in result ? result.field : undefined };
    replace(result.event);
    toast({ title: "Compromisso salvo", description: `${result.event.title}, ${fullDayLabel(draft.day)}.`, tone: "success" });
    if (inStrip(query.start, draft.day)) {
      setDay(draft.day);
      remember({ day: draft.day });
    }
    return { ok: true };
  };

  const changeStatus = async (event: CalendarEvent, next: CalendarEventStatus) => {
    setBusyId(event.id);
    replace({ ...event, status: next });
    const result = await callAction(setCalendarEventStatusAction({ id: event.id, status: next }));
    setBusyId(null);
    if (!result.ok) {
      replace(event);
      toast({ title: "Não deu para mudar a situação", description: result.error, tone: "danger" });
      return;
    }
    replace(result.event);
  };

  const changeChecklist = async (event: CalendarEvent, checklist: CalendarChecklistItem[]) => {
    setBusyId(event.id);
    replace({ ...event, checklist });
    const result = await callAction(updateCalendarEventAction({ id: event.id, checklist }));
    setBusyId(null);
    if (!result.ok) {
      replace(event);
      toast({ title: "Não deu para salvar a conferência", description: result.error, tone: "danger" });
      return;
    }
    replace(result.event);
  };

  const remove = async (event: CalendarEvent) => {
    const result = await callAction(deleteCalendarEventAction({ id: event.id }));
    if (!result.ok) {
      toast({ title: "Não deu para excluir o compromisso", description: result.error, tone: "danger" });
      return;
    }
    setEvents((current) => current.filter((entry) => entry.id !== event.id));
    select(null);
    toast({ title: "Compromisso excluído", description: event.title, tone: "success" });
  };

  const filtering = Boolean(term) || kind !== null || status !== null;
  const panelDraft = selection?.mode === "new" ? selection.draft : selected ? draftOf(selected, viewer.id) : null;
  const panelKey = selection?.mode === "new" ? `new-${selection.nonce}` : (selected?.id ?? "none");

  return (
    <div className={styles.board}>
      <div className={styles.bar}>
        <PageToolbar
          search={{ value: search, onChange: setSearch, label: "Buscar compromisso", placeholder: "Buscar por título, cliente ou local" }}
          filters={[
            {
              id: "person",
              label: "Agenda de",
              icon: UserIcon,
              items: [
                { id: "person-me", label: "Minha agenda", media: <Avatar name={viewer.name} src={viewer.avatarUrl ?? undefined} seed={viewer.id} size="xs" />, selected: person === viewer.id, keepOpen: true, onSelect: () => pickPerson(viewer.id) },
                { id: "person-team", label: "Toda a equipe", icon: UsersThreeIcon, selected: person === TEAM_VALUE, keepOpen: true, onSelect: () => pickPerson(TEAM_VALUE) },
                ...team
                  .filter((entry) => entry.id !== viewer.id)
                  .map((entry) => ({
                    id: `person-${entry.id}`,
                    label: entry.name,
                    media: <Avatar name={entry.name} src={entry.avatarUrl ?? undefined} seed={entry.id} size="xs" />,
                    selected: person === entry.id,
                    keepOpen: true,
                    onSelect: () => pickPerson(entry.id),
                  })),
              ],
            },
            {
              id: "kind",
              label: "Tipo",
              icon: TagIcon,
              items: [
                { id: "kind-all", label: "Todos os tipos", selected: kind === null, keepOpen: true, onSelect: () => setKind(null) },
                ...calendarKindValues.map((value) => ({ id: `kind-${value}`, label: kindLabels[value].label, icon: kindLabels[value].icon, selected: kind === value, keepOpen: true, onSelect: () => setKind(value) })),
              ],
            },
            {
              id: "status",
              label: "Situação",
              icon: FlagIcon,
              items: [
                { id: "status-all", label: "Todas as situações", selected: status === null, keepOpen: true, onSelect: () => setStatus(null) },
                ...calendarStatusValues.map((value) => ({ id: `status-${value}`, label: statusLabels[value].label, selected: status === value, keepOpen: true, onSelect: () => setStatus(value) })),
              ],
            },
          ]}
          activeFilters={[
            ...(person !== viewer.id ? [{ id: "person", label: personName, icon: person === TEAM_VALUE ? UsersThreeIcon : UserIcon, onClear: () => pickPerson(viewer.id) }] : []),
            ...(kind ? [{ id: "kind", label: kindLabels[kind].label, icon: TagIcon, onClear: () => setKind(null) }] : []),
            ...(status ? [{ id: "status", label: statusLabels[status].label, icon: FlagIcon, onClear: () => setStatus(null) }] : []),
          ]}
          action={<HeaderAction label="Novo compromisso" onClick={() => openNew()} />}
        />
      </div>

      <div className={styles.layout} data-open={panelDraft ? "" : undefined}>
        <div className={styles.agenda}>
          <DayStrip
            start={query.start}
            day={day}
            today={today}
            counts={counts}
            pending={navigating}
            onPick={pickDay}
            onShift={(amount) => goTo(shiftDay(query.start, amount), shiftDay(day, amount))}
            onJump={pickDay}
          />
          <DayTimeline
            events={dayEvents}
            dayLabel={fullDayLabel(day)}
            dayState={day === today ? "today" : day < today ? "past" : "future"}
            nowPosition={nowPosition}
            team={team}
            selectedId={selected?.id ?? null}
            busyId={busyId}
            onSelect={(event) => select({ mode: "event", id: event.id })}
            onToggleDone={(event) => void changeStatus(event, event.status === "done" ? "scheduled" : "done")}
            onCreate={openNew}
          />
        </div>

        <aside className={styles.panelSide} aria-label="Ficha do compromisso">
          {panelDraft ? (
            <EventPanel
              key={panelKey}
              initial={panelDraft}
              event={selected}
              events={events}
              team={team}
              viewer={viewer}
              clients={clients}
              today={today}
              nowMinute={nowMinute}
              busy={selected !== null && busyId === selected.id}
              onClose={() => select(null)}
              onSave={save}
              onChecklist={(event, checklist) => void changeChecklist(event, checklist)}
              onStatus={(event, next) => void changeStatus(event, next)}
              onDelete={remove}
            />
          ) : (
            <div className={styles.panelEmpty}>
              <EmptyState
                icon={CalendarDotsIcon}
                satellites={EMPTY_SATELLITES}
                title={dayEvents.length === 0 ? (filtering ? "Nada bate com os filtros" : "Dia livre") : "Escolha um compromisso"}
                description={
                  dayEvents.length === 0
                    ? filtering
                      ? "Tire um filtro ou procure por outro termo para ver o que está marcado."
                      : `Nada marcado para ${fullDayLabel(day)}. Clique numa hora da agenda para agendar.`
                    : "Clique num compromisso da agenda para ver o cliente, quem está envolvido e a conferência."
                }
              >
                {/* O criar só mora aqui com o dia vazio; havendo compromissos, a ação é a do topo e o clique numa hora. */}
                {dayEvents.length === 0 && (
                  <Button size="sm" radius="md" iconStart={<PlusIcon />} onClick={() => openNew()}>
                    Criar compromisso
                  </Button>
                )}
              </EmptyState>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
