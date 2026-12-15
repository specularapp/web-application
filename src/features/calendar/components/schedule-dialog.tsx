"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { DurationPicker } from "@/components/ui/duration-picker";
import { Field } from "@/components/ui/field";
import { CalendarPlusIcon, CaretLeftIcon, CaretRightIcon, ChatTextIcon, WarningCircleIcon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { callAction } from "@/lib/action";
import { houseDay } from "@/lib/utils/day";
import { createCalendarEventAction, listCalendarEventsAction } from "../actions";
import { kindLabels } from "../labels";
import {
  DEFAULT_DURATION,
  MAX_DURATION,
  MIN_DURATION,
  SLOT_STEP,
  WORK_END,
  WORK_START,
  calendarKindValues,
  clockLabel,
  conflictsOf,
  durationLabel,
  eventSpan,
  instantOf,
  minuteOfDay,
  shiftDay,
  type CalendarEvent,
  type CalendarEventKind,
} from "../summary";
import frame from "@/features/inbox/components/conversation-dialog.module.css";
import styles from "./schedule.module.css";

/** Os dias que a janela mostra de cada vez e até onde dá para avançar: a agenda da pessoa vem numa leitura só. */
/* Uma semana por página, que cabe na janela média (2026-12-14), e cinco semanas à frente. */
const PAGE = 7;
const PAGES = 5;
/** De quanto em quanto a janela sugere horário, e quantas sugestões cabem numa linha. */
const STEP = SLOT_STEP * 2;
const SUGGESTIONS = 4;

const atNoon = (day: string) => new Date(`${day}T12:00:00Z`);
const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const firstName = (name: string) => name.split(" ")[0] ?? name;
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/* Depois do último horário do expediente não há o que sugerir hoje: a janela já abre em amanhã. */
const startsTomorrow = (nowMinute: number) => Math.ceil((nowMinute + 1) / STEP) * STEP + MIN_DURATION > WORK_END;

export type ScheduleDialogProps = {
  open: boolean;
  onClose: () => void;
  /** A conversa de onde se agenda: o compromisso guarda o vínculo, e é por ele que o cartão aparece nela. Nula
   *  quando a conversa não existe no banco (a de exemplo), e então o compromisso nasce sem vínculo. */
  conversationId: string | null;
  contactName: string;
  /** O nome do canal, como WhatsApp, para o compromisso dizer de onde veio. */
  channelName: string;
  /** Quem está agendando: o compromisso é dela, e é a agenda dela que diz o que está livre. */
  me: string;
  /** O compromisso criado, e se a pessoa pediu a frase de confirmação no campo da conversa. */
  onScheduled: (event: CalendarEvent, confirm: boolean) => void;
};

/**
 * Agendar sem sair da conversa: o tipo, o dia, a hora e a duração, nos mesmos seletores da ficha da agenda, com os
 * próximos horários livres de quem marca como atalho. Nada é enviado
 * ao contato por aqui; com a opção ligada, a frase de confirmação é escrita no campo, e mandar é com a pessoa.
 */
export function ScheduleDialog({ open, onClose, ...props }: ScheduleDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} label={`Agendar com ${props.contactName}`} size="md" surface="solid" className={frame.dialog}>
      {open && <ScheduleForm onClose={onClose} {...props} />}
    </Dialog>
  );
}

function ScheduleForm({ onClose, conversationId, contactName, channelName, me, onScheduled }: Omit<ScheduleDialogProps, "open">) {
  /* Lidos ao abrir, e não ao montar a página: quem deixa a conversa aberta de um dia para o outro agenda a partir
     do dia certo. */
  const [today] = useState(() => houseDay());
  const [nowMinute] = useState(() => minuteOfDay(new Date()));
  const [kind, setKind] = useState<CalendarEventKind>("meeting");
  const [duration, setDuration] = useState(DEFAULT_DURATION);
  const [page, setPage] = useState(0);
  const [day, setDay] = useState(() => shiftDay(today, startsTomorrow(nowMinute) ? 1 : 0));
  /* A hora que a pessoa escolheu; enquanto não escolhe, vale o primeiro horário livre do dia. */
  const [picked, setPicked] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(true);
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    void callAction(listCalendarEventsAction({ from: today, to: shiftDay(today, PAGE * PAGES - 1) })).then((result) => {
      if (!alive) return;
      setEvents(result.ok ? result.events : []);
      if (!result.ok) setError(result.error);
    });
    return () => {
      alive = false;
    };
  }, [today]);

  const days = Array.from({ length: PAGE }, (_, index) => shiftDay(today, page * PAGE + index));
  const turn = (next: number) => {
    setPage(next);
    setDay(shiftDay(today, next * PAGE));
    setPicked(null);
  };

  /* Os próximos horários livres do expediente em que a duração cabe; hoje, só o que ainda não passou. */
  const busyAt = (at: number) => conflictsOf(events ?? [], { day, start: at, durationMinutes: duration, peopleIds: [me] });
  const from = day === today ? Math.max(WORK_START, Math.ceil((nowMinute + 1) / STEP) * STEP) : WORK_START;
  const free: number[] = [];
  for (let at = from; at + duration <= WORK_END && free.length < SUGGESTIONS; at += STEP) {
    if (busyAt(at).length === 0) free.push(at);
  }
  const start = picked ?? free[0] ?? from;
  const clash = events === null ? undefined : busyAt(start)[0];

  const schedule = async () => {
    setSaving(true);
    setError("");
    const result = await callAction(
      createCalendarEventAction({
        title: `${kindLabels[kind].label} com ${contactName}`.slice(0, 120),
        kind,
        clientId: null,
        ownerId: me,
        peopleIds: [],
        startsAt: instantOf(day, start),
        durationMinutes: duration,
        location: "",
        notes: `Agendado pela conversa do ${channelName} com ${contactName}.`,
        checklist: [],
        ...(conversationId ? { conversationId } : {}),
      }),
    );
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onScheduled(result.event, confirm);
  };

  return (
    <>
      <DialogHeader
        title={`Agendar com ${firstName(contactName)}`}
        description={`${contactName}, pelo ${channelName}`}
        before={<Avatar name={contactName} seed={conversationId ?? contactName} size="md" />}
        onClose={onClose}
      />

      <div className={frame.body}>
        <Field label="Tipo">
          <Select
            label="Tipo"
            value={kind}
            onChange={setKind}
            options={calendarKindValues.map((value) => {
              const Glyph = kindLabels[value].icon;
              return { value, label: kindLabels[value].label, media: <Glyph aria-hidden="true" /> };
            })}
          />
        </Field>

        <div className={frame.group}>
          <div className={frame.groupHead}>
            <span className={frame.groupLabel}>Data</span>
            <span className={styles.groupAside}>
              {capitalized(month.format(atNoon(day)))}
              <IconButton label="Dias anteriores" variant="ghost" size="sm" disabled={page === 0} onClick={() => turn(page - 1)}>
                <CaretLeftIcon />
              </IconButton>
              <IconButton label="Próximos dias" variant="ghost" size="sm" disabled={page === PAGES - 1} onClick={() => turn(page + 1)}>
                <CaretRightIcon />
              </IconButton>
            </span>
          </div>
          <div className={styles.days}>
            {days.map((value) => (
              <button
                key={value}
                type="button"
                className={styles.day}
                aria-pressed={value === day}
                onClick={() => {
                  setDay(value);
                  setPicked(null);
                }}
              >
                <span className={styles.dayWeek}>{value === today ? "Hoje" : weekday.format(atNoon(value)).replace(".", "")}</span>
                <span className={styles.dayNumber}>{Number(value.slice(8))}</span>
              </button>
            ))}
          </div>
        </div>

        <div className={styles.pair}>
          <Field label="Hora">
            <DurationPicker clock label="Escolher a hora" value={start} minuteStep={start % 5 === 0 ? 5 : 1} display={clockLabel} onChange={setPicked} />
          </Field>
          <Field label="Duração">
            <DurationPicker
              hideDays
              label="Escolher a duração"
              value={duration}
              hoursPerDay={MAX_DURATION / 60 + 1}
              minuteStep={duration % 5 === 0 ? 5 : 1}
              display={durationLabel}
              onChange={(minutes) => setDuration(Math.min(Math.max(minutes, MIN_DURATION), MAX_DURATION))}
            />
          </Field>
        </div>

        {clash && (
          <p className={styles.warning} role="status">
            <WarningCircleIcon aria-hidden="true" />
            <span>
              Bate com {clash.title}, {clockLabel(eventSpan(clash).start)}, na sua agenda.
            </span>
          </p>
        )}

        <div className={frame.group}>
          <span className={frame.groupLabel}>Horários livres na sua agenda</span>
          {events === null ? (
            <p className={frame.note} role="status">
              Lendo a sua agenda
            </p>
          ) : free.length === 0 ? (
            <p className={frame.note}>Sem horário livre no expediente deste dia para essa duração.</p>
          ) : (
            <div className={styles.times}>
              {free.map((at) => (
                <button key={at} type="button" className={styles.time} aria-pressed={at === start} onClick={() => setPicked(at)}>
                  {clockLabel(at)}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={styles.toggle}>
          <ChatTextIcon aria-hidden="true" />
          <span className={styles.toggleLabel} aria-hidden="true">
            Escrever a confirmação na conversa
          </span>
          <Switch size="sm" aria-label="Escrever a confirmação na conversa" checked={confirm} onChange={(change) => setConfirm(change.target.checked)} />
        </div>

        {error && (
          <p className={frame.error} role="alert">
            {error}
          </p>
        )}
      </div>

      <DialogFooter mobile="always">
        <Button radius="md" iconStart={<CalendarPlusIcon />} loading={saving} disabled={events === null} onClick={() => void schedule()}>
          Agendar
        </Button>
      </DialogFooter>
    </>
  );
}
