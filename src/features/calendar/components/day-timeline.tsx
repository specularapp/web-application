"use client";

import { useEffect, useMemo, useRef, type CSSProperties, type MouseEvent } from "react";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { CheckIcon, MoonIcon, SunIcon } from "@/components/ui/icon";
import { useEventCallback } from "@/hooks/use-event-callback";
import { kindLabels } from "../labels";
import {
  DAY_MINUTES,
  SLOT_STEP,
  clockLabel,
  eventPeople,
  layoutDay,
  spanLabel,
  type CalendarEvent,
  type CalendarPerson,
} from "../summary";
import styles from "./calendar.module.css";

/**
 * As medidas da grade, em rem, num lugar só: o CSS recebe a altura da hora por variável, e as contas de quantas
 * linhas cabem num cartão saem dos mesmos números. Quatro rem e meio por hora deixam umas oito horas e meia à vista.
 */
const HOUR_REM = 4.5;
/** O menor cartão tem a altura de meia hora, 2,25rem: cabem a linha do título, os rostos e o quadrado com respiro,
 *  e dois compromissos de trinta minutos em sequência ficam um embaixo do outro, e não lado a lado. */
const MIN_CARD_REM = HOUR_REM / 2;
/** A partir desta altura o cartão tem duas linhas (título e horário); abaixo, uma só. */
const TWO_LINES_REM = 3.875;
/** Cada linha a mais (o cliente, um item da conferência) pede esta altura. */
const LINE_REM = 1.25;
/** A altura mínima de um cartão em minutos da grade: é com ela que se mede quem encosta em quem. */
const MIN_SPAN = Math.ceil((MIN_CARD_REM / HOUR_REM) * 60);
/** A cor do que já passou no trilho: a mesma do trilho vazio. */
const PASSED = "var(--sys-gray-5)";
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const FACES = 3;
/** Quanto do bloco precisa ter passado para o cinza cobrir o glifo, que então troca para a cor do tipo. */
const STARTED_REM = 1;

const vars = (values: Record<string, string | number>) => values as CSSProperties;

type DayTimelineProps = {
  /** Os compromissos do dia aberto, já filtrados. */
  events: CalendarEvent[];
  /** O dia aberto, por extenso, para o nome da região. */
  dayLabel: string;
  /** Onde o dia aberto está em relação a hoje: é o que diz quanto de cada compromisso já passou. */
  dayState: "past" | "today" | "future";
  /** Os minutos de agora, com a fração dos segundos, quando o dia aberto é hoje; nulo antes da hidratação. */
  nowPosition: number | null;
  team: CalendarPerson[];
  selectedId: string | null;
  /** O compromisso com uma gravação em curso: o quadrado dele espera. */
  busyId: string | null;
  onSelect: (event: CalendarEvent) => void;
  onToggleDone: (event: CalendarEvent) => void;
  /** Cria um compromisso no minuto da grade em que o clique caiu. */
  onCreate: (start: number) => void;
};

export function DayTimeline({ events, dayLabel, dayState, nowPosition, team, selectedId, busyId, onSelect, onToggleDone, onCreate }: DayTimelineProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const lanes = useMemo(() => layoutDay(events, MIN_SPAN), [events]);
  const people = useMemo(() => new Map(team.map((person) => [person.id, person])), [team]);
  const nowAt = dayState === "today" ? nowPosition : null;

  /* O trilho liga um bloco ao seguinte, como na linha do tempo de referência: o trecho entre dois compromissos
     vai da cor de um à cor do outro. O que já ficou para trás é cinza, igual ao bloco que passou, e trecho todo
     cinza nem é desenhado, porque o trilho de fundo já é dessa cor. */
  const links = useMemo(() => {
    const onRail = lanes.filter((entry) => entry.lane === 0).sort((a, b) => a.start - b.start);
    const passed = (minute: number) => dayState === "past" || (nowAt !== null && minute <= nowAt);
    return onRail.flatMap((entry, index) => {
      const next = onRail[index + 1];
      if (!next) return [];
      const from = Math.max(entry.end, entry.start + MIN_SPAN);
      if (next.start <= from) return [];
      const fromPassed = passed(from);
      const toPassed = passed(next.start);
      if (fromPassed && toPassed) return [];
      return [{ id: `${entry.event.id}-${next.event.id}`, from, to: next.start, fromHue: fromPassed ? PASSED : kindLabels[entry.event.kind].hue, toHue: toPassed ? PASSED : kindLabels[next.event.kind].hue }];
    });
  }, [lanes, dayState, nowAt]);

  /* Ao abrir um dia a grade desce até o que interessa: um pouco antes de agora, do primeiro compromisso ou do
     começo do expediente. Só vale onde a linha do tempo rola por dentro; no celular a página é que rola. */
  const firstStart = lanes.length > 0 ? Math.min(...lanes.map((lane) => lane.start)) : null;
  const live = nowAt !== null;
  const scrollToAnchor = useEventCallback(() => {
    const box = scroller.current;
    const area = grid.current;
    if (!box || !area) return;
    const target = Math.max(nowAt !== null ? nowAt - 120 : firstStart !== null ? firstStart - 60 : 7 * 60, 0);
    /* No celular a linha do tempo não rola por dentro: quem rola é a página, e a hora certa vem para o meio dela. */
    if (box.scrollHeight <= box.clientHeight) {
      area.querySelector(`[data-hour="${Math.floor((target + 120) / 60)}"]`)?.scrollIntoView({ block: "center" });
      return;
    }
    box.scrollTop = area.offsetTop + (target / DAY_MINUTES) * area.offsetHeight - 16;
  });
  useEffect(() => {
    scrollToAnchor();
  }, [dayLabel, live, scrollToAnchor]);

  const createAt = (hour: number) => (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    /* Pelo teclado o clique chega sem posição, e a hora cheia é a resposta certa. */
    const inside = event.detail === 0 || box.height === 0 ? 0 : (event.clientY - box.top) / box.height;
    const offset = Math.min(60 - SLOT_STEP, Math.floor((inside * 60) / SLOT_STEP) * SLOT_STEP);
    onCreate(hour * 60 + Math.max(offset, 0));
  };

  /* Quanto do compromisso já ficou para trás, de zero a um: tudo nos dias que passaram, nada nos que vêm, e hoje
     a fatia entre o começo dele e agora. */
  const elapsedOf = (start: number, end: number) => {
    if (dayState === "past") return 1;
    if (nowAt === null || end <= start) return 0;
    return Math.min(1, Math.max(0, (nowAt - start) / (end - start)));
  };

  return (
    <section ref={scroller} className={styles.timeline} style={vars({ "--hour": `${HOUR_REM}rem`, "--min-card": `${MIN_CARD_REM}rem` })} aria-label={`Compromissos de ${dayLabel}`}>
      <div className={styles.timelineBody}>
        <div className={styles.cap} aria-hidden="true">
          <SunIcon weight="fill" />
        </div>

        <div ref={grid} className={styles.grid}>
          {HOURS.map((hour) => (
            <div key={hour} className={styles.hour} data-hour={hour} style={vars({ "--at": hour })}>
              <span className={styles.hourLabel} aria-hidden="true">
                {String(hour).padStart(2, "0")}
              </span>
              <button type="button" className={styles.slot} aria-label={`Criar compromisso às ${clockLabel(hour * 60)}`} onClick={createAt(hour)} />
            </div>
          ))}

          {links.map((link) => (
            <span key={link.id} className={styles.link} style={vars({ "--from": link.from, "--to": link.to, "--from-hue": link.fromHue, "--to-hue": link.toHue })} aria-hidden="true" />
          ))}

          <ol className={styles.events}>
            {lanes.map(({ event, start, end, lane, lanes: total }) => {
              const kind = kindLabels[event.kind];
              const Glyph = kind.icon;
              const done = event.status === "done";
              const height = Math.max(((end - start) / 60) * HOUR_REM, MIN_CARD_REM);
              const compact = height < TWO_LINES_REM;
              /* O que sobra de altura vira linha: o cliente primeiro, depois os itens da conferência, e a última
                 linha conta o que ficou de fora. */
              const room = compact ? 0 : Math.floor((height - TWO_LINES_REM) / LINE_REM);
              const clientLine = room > 0 && event.client !== null;
              const itemRoom = room - (clientLine ? 1 : 0);
              const shown = event.checklist.length <= itemRoom ? event.checklist : event.checklist.slice(0, Math.max(itemRoom - 1, 0));
              const hidden = itemRoom > 0 ? event.checklist.length - shown.length : 0;
              const faces = eventPeople(event).flatMap((id) => people.get(id) ?? []);
              const elapsed = elapsedOf(start, end);
              return (
                <li
                  key={event.id}
                  className={styles.event}
                  data-status={event.status}
                  data-compact={compact || undefined}
                  data-short={(!compact && room === 0) || undefined}
                  data-narrow={total > 1 || undefined}
                  data-lane-last={lane === total - 1 || undefined}
                  data-off-rail={lane > 0 || undefined}
                  data-started={elapsed * height >= STARTED_REM || undefined}
                  data-selected={event.id === selectedId || undefined}
                  style={vars({ "--start": start, "--span": end - start, "--lane": lane, "--lanes": total, "--hue": kind.hue, "--elapsed": elapsed })}
                >
                  {/* Só a primeira coluna senta no trilho; quem divide o horário com ela leva o matiz num fio do cartão. */}
                  {lane === 0 && (
                    <span className={styles.block} aria-hidden="true">
                      <Glyph weight="fill" />
                    </span>
                  )}
                  <div className={styles.cardWrap}>
                    <button type="button" className={styles.card} aria-pressed={event.id === selectedId} onClick={() => onSelect(event)}>
                      <span className={styles.title}>{event.title}</span>
                      <span className={styles.when}>
                        {spanLabel(event)}
                        {event.status === "canceled" ? ", cancelado" : ""}
                      </span>
                      {clientLine && event.client && (
                        <span className={styles.who}>
                          <Avatar name={event.client.name} src={event.client.avatarUrl ?? undefined} seed={event.client.id} size="xs" />
                          <span>{event.client.name}</span>
                        </span>
                      )}
                      {shown.map((item) => (
                        <span key={item.id} className={styles.todo} data-done={item.done || undefined}>
                          <span className={styles.todoMark} aria-hidden="true" />
                          <span>{item.label}</span>
                        </span>
                      ))}
                      {hidden > 0 && <span className={styles.todoMore}>{hidden === 1 ? "Mais 1 item" : `Mais ${hidden} itens`}</span>}
                    </button>
                    {(faces.length > 0 || (event.client && !clientLine)) && (
                      <AvatarGroup className={styles.faces} aria-hidden="true">
                        {event.client && !clientLine && <Avatar name={event.client.name} src={event.client.avatarUrl ?? undefined} seed={event.client.id} size="xs" />}
                        {faces.slice(0, FACES).map((person) => (
                          <Avatar key={person.id} name={person.name} src={person.avatarUrl ?? undefined} seed={person.id} size="xs" />
                        ))}
                      </AvatarGroup>
                    )}
                    {event.status !== "canceled" && (
                      <button
                        type="button"
                        role="checkbox"
                        className={styles.check}
                        aria-checked={done}
                        aria-label={`Marcar ${event.title} como concluído`}
                        disabled={busyId === event.id}
                        onClick={() => onToggleDone(event)}
                      >
                        <CheckIcon weight="bold" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {nowAt !== null && (
            <div className={styles.now} style={vars({ "--at": nowAt })} aria-hidden="true">
              <span className={styles.nowLabel}>{clockLabel(Math.floor(nowAt))}</span>
            </div>
          )}
        </div>

        <div className={styles.cap} aria-hidden="true">
          <MoonIcon weight="fill" />
        </div>

      </div>
    </section>
  );
}
