import type { CalendarEvent } from "@/features/calendar/summary";
import type { ConversationQuote } from "@/features/quotes/conversation";
import type { InboxMessage } from "./types";

/*
 * O compromisso da agenda e o orçamento como entradas da conversa, no instante em que nasceram. Moram fora de
 * `queries.ts` porque a tela usa os mesmos montadores ao agendar e ao gerar, para o cartão aparecer na hora, antes da
 * próxima leitura.
 */

/** O prefixo do id: é por ele que a entrada que veio da agenda não se confunde com mensagem guardada. */
export const APPOINTMENT_PREFIX = "agenda-";

export const appointmentMessage = (event: CalendarEvent): InboxMessage => ({
  id: `${APPOINTMENT_PREFIX}${event.id}`,
  author: "system",
  kind: "note",
  text: event.title,
  at: event.createdAt,
  appointment: event,
});

/** O mesmo para o orçamento gerado de dentro da conversa. */
export const QUOTE_PREFIX = "orcamento-";

export const quoteEntry = (quote: ConversationQuote): InboxMessage => ({
  id: `${QUOTE_PREFIX}${quote.id}`,
  author: "system",
  kind: "note",
  text: `Orçamento ${quote.number}`,
  at: quote.createdAt,
  quote,
});
