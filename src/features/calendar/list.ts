import { STRIP_DAYS, daysBetween, isDay } from "./summary";

/** Os parâmetros do endereço da agenda: a janela da faixa de dias, o dia aberto, de quem é e o compromisso aberto. */
export const START_PARAM = "de";
export const DAY_PARAM = "dia";
export const PERSON_PARAM = "pessoa";
export const EVENT_PARAM = "compromisso";
/** O valor de `pessoa` que mostra a agenda da equipe inteira; sem o parâmetro, a agenda é a de quem está vendo. */
export const TEAM_VALUE = "equipe";

export type CalendarQuery = {
  /** O primeiro dia da faixa. */
  start: string;
  /** O dia aberto na linha do tempo, sempre dentro da faixa. */
  day: string;
  /** `equipe`, o id de alguém ou nulo para a própria pessoa. */
  person: string | null;
  eventId: string | null;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Se o dia cabe na faixa que começa em `start`. */
export function inStrip(start: string, day: string) {
  const offset = daysBetween(start, day);
  return offset >= 0 && offset < STRIP_DAYS;
}

/**
 * Lê o endereço sem confiar nele: dia que não existe vira hoje, e a faixa sempre contém o dia aberto. Sem
 * nada no endereço a faixa começa hoje, que é o que a agenda promete: os dias que estão por vir.
 */
export function parseCalendarQuery(raw: { de?: string; dia?: string; pessoa?: string; compromisso?: string }, today: string): CalendarQuery {
  const day = isDay(raw.dia) ? raw.dia : isDay(raw.de) ? raw.de : today;
  const wanted = isDay(raw.de) ? raw.de : today;
  const start = inStrip(wanted, day) ? wanted : day;
  const person = raw.pessoa === TEAM_VALUE ? TEAM_VALUE : raw.pessoa && UUID_PATTERN.test(raw.pessoa) ? raw.pessoa : null;
  const eventId = raw.compromisso && UUID_PATTERN.test(raw.compromisso) ? raw.compromisso : null;
  return { start, day, person, eventId };
}
