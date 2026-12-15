import { formatMoney } from "@/lib/utils/format";
import { quoteShareUrl } from "./share";
import type { QuoteStatus } from "./summary";

/*
 * O orçamento gerado de dentro de uma conversa, do jeito que o cartão dela precisa: o número, o título, a situação,
 * o total já somado e o link público. Menos que o `Quote` inteiro, para a caixa de mensagens não carregar o
 * documento de cada orçamento.
 */
export type ConversationQuote = {
  id: string;
  /** O identificador que a pessoa lê, como `ORC-2026-0042`. */
  number: string;
  title: string;
  status: QuoteStatus;
  clientName: string;
  /** O total, em centavos. */
  total: number;
  /** Quantas linhas o orçamento tem. */
  items: number;
  /** Os produtos e serviços orçados, para a ficha da conversa mostrar o que está em jogo (2026-12-14). */
  products?: { name: string; quantity: number; unitPrice: number }[];
  /** Até quando vale, em `yyyy-MM-dd`; nulo sem validade. */
  validUntil: string | null;
  shareToken: string;
  /** A conversa de onde saiu, quando ela existe no banco. */
  conversationId: string | null;
  /** Quando foi gerado, em ISO: é onde o cartão entra na conversa. */
  createdAt: string;
};

/** A mensagem que leva o orçamento ao contato: o que é, quanto é e o link para abrir. */
export function quoteMessage(quote: Pick<ConversationQuote, "number" | "title" | "total" | "shareToken">) {
  return `Segue o orçamento ${quote.number}, ${quote.title}, no total de ${formatMoney(quote.total)}. Para ver os detalhes e aprovar: ${quoteShareUrl(quote.shareToken)}`;
}
