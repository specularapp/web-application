import { clockLabel, durationLabel, eventDay, minuteOfDay, type CalendarEvent, type CalendarEventKind } from "./summary";

/*
 * O compromisso dito em palavras, para fora da agenda: o cartão dele numa conversa e a frase de confirmação que a
 * pessoa manda ao contato. O dia é só data, lido ao meio-dia em UTC, que é o mesmo dia em qualquer fuso.
 */

const atNoon = (day: string) => new Date(`${day}T12:00:00Z`);
const longDay = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const cardDay = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** `qui., 17 de dez.`, a data grande do cartão. */
export const cardDayLabel = (event: Pick<CalendarEvent, "startsAt">) => cardDay.format(atNoon(eventDay(event)));

/** `14:30 às 15:00, 30 min`, a linha de horário do cartão. */
export function cardTimeLabel(event: Pick<CalendarEvent, "startsAt" | "durationMinutes">) {
  const start = minuteOfDay(event.startsAt);
  return `${clockLabel(start)} às ${clockLabel(start + event.durationMinutes)}, ${durationLabel(event.durationMinutes)}`;
}

const spoken: Partial<Record<CalendarEventKind, string>> = { meeting: "nossa reunião", call: "nossa ligação", visit: "nossa visita" };

/** A frase que confirma o compromisso com o contato. Ela só é escrita no campo da conversa: quem manda é a pessoa. */
export function confirmationText(event: Pick<CalendarEvent, "kind" | "startsAt" | "durationMinutes">) {
  const what = spoken[event.kind] ?? "nosso compromisso";
  return `Confirmando ${what}: ${longDay.format(atNoon(eventDay(event)))}, às ${clockLabel(minuteOfDay(event.startsAt))}, com duração de ${durationLabel(event.durationMinutes)}.`;
}

/** O endereço do compromisso na agenda, no dia dele e já aberto. */
export const agendaHref = (event: Pick<CalendarEvent, "id" | "startsAt">) => `/agenda?dia=${eventDay(event)}&compromisso=${event.id}`;
