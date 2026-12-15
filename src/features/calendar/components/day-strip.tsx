"use client";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { CaretLeftIcon, CaretRightIcon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { STRIP_DAYS, shiftDay } from "../summary";
import styles from "./calendar.module.css";

/* O dia é só data, sem hora: lido ao meio-dia em UTC ele é o mesmo dia em qualquer fuso. */
const atNoon = (day: string) => new Date(`${day}T12:00:00Z`);
const weekdayFormatter = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });
const fullFormatter = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

const shortMonthFormatter = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });

/** `14 dez. 2026`, o dia aberto como o cabeçalho da faixa o escreve. */
export const shortDayLabel = (day: string) => `${Number(day.slice(8))} ${shortMonthFormatter.format(atNoon(day))} ${day.slice(0, 4)}`;

export const weekdayLabel = (day: string) => weekdayFormatter.format(atNoon(day)).replace(".", "");
export const fullDayLabel = (day: string) => fullFormatter.format(atNoon(day));

/* O calendário trabalha com a data do navegador; daqui para fora o dia é texto, sem fuso. */
export const toPickerDate = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};
export const fromPickerDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** O volume do dia em três degraus, que é o que a cor do quadrado diz: leve, cheio e lotado. */
const loadOf = (count: number) => (count === 0 ? undefined : count <= 2 ? "low" : count <= 5 ? "mid" : "high");

type DayStripProps = {
  /** O primeiro dia da faixa. */
  start: string;
  /** O dia aberto. */
  day: string;
  today: string;
  /** Quantos compromissos marcados cada dia tem, com os filtros em vigor. */
  counts: Map<string, number>;
  /** A faixa está trocando de janela: os botões esperam. */
  pending: boolean;
  onPick: (day: string) => void;
  /** Anda a faixa em dias, para frente ou para trás. */
  onShift: (days: number) => void;
  /** Vai direto a um dia, dentro ou fora da faixa. */
  onJump: (day: string) => void;
};

export function DayStrip({ start, day, today, counts, pending, onPick, onShift, onJump }: DayStripProps) {
  const days = Array.from({ length: STRIP_DAYS }, (_, index) => shiftDay(start, index));

  return (
    <nav className={styles.strip} aria-label="Dias da agenda">
      <div className={styles.stripHead}>
        <DatePicker
          plain
          value={toPickerDate(day)}
          onChange={(date) => date && onJump(fromPickerDate(date))}
          triggerLabel="Escolher outro dia"
          triggerContent={<span className={styles.stripMonth}>{shortDayLabel(day)}</span>}
        />
        <div className={styles.stripNav} data-pending={pending || undefined}>
          <Button variant="outline" size="sm" radius="md" disabled={pending || day === today} onClick={() => onJump(today)}>
            Hoje
          </Button>
          <IconButton label="Dias anteriores" variant="ghost" size="sm" disabled={pending} onClick={() => onShift(-7)}>
            <CaretLeftIcon />
          </IconButton>
          <IconButton label="Próximos dias" variant="ghost" size="sm" disabled={pending} onClick={() => onShift(7)}>
            <CaretRightIcon />
          </IconButton>
        </div>
      </div>

      <div className={styles.days}>
        {days.map((value) => {
          const count = counts.get(value) ?? 0;
          return (
            <button
              key={value}
              type="button"
              className={styles.day}
              data-today={value === today || undefined}
              data-selected={value === day || undefined}
              data-load={loadOf(count)}
              aria-current={value === day ? "date" : undefined}
              aria-label={`${fullDayLabel(value)}${value === today ? ", hoje" : ""}, ${count === 0 ? "sem compromissos" : count === 1 ? "1 compromisso" : `${count} compromissos`}`}
              onClick={() => onPick(value)}
            >
              <span className={styles.dayWeek}>{value === today ? "Hoje" : weekdayLabel(value)}</span>
              <span className={styles.dayNumber}>{Number(value.slice(8))}</span>
              <span className={styles.dayCount} data-empty={count === 0 || undefined}>
                {count > 0 ? count : ""}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
