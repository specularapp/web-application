import type { ContactList, EmailStats, EmailStatus, EmailTemplateCategory } from "./types";

export const emailStatuses: Record<EmailStatus, { label: string; tone: "success" | "info" | "neutral" }> = {
  sent: { label: "Enviado", tone: "success" },
  scheduled: { label: "Agendado", tone: "info" },
  draft: { label: "Rascunho", tone: "neutral" },
};

export const emailCategories: Record<EmailTemplateCategory, string> = {
  "boas-vindas": "Boas-vindas",
  newsletter: "Newsletter",
  oferta: "Oferta",
  relacionamento: "Relacionamento",
  evento: "Evento",
  simples: "Simples",
};

/** As faixas de horas depois do envio, da curva de aberturas do relatório. */
export const EMAIL_HOURS = ["1h", "2h", "4h", "6h", "8h", "12h", "24h", "48h"];

/** As referências do mercado de serviços digitais, em %: a meta dos medidores do relatório. */
export const EMAIL_BENCHMARK = { opens: 32, clicks: 3.5, ctor: 11 };

const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 0 });

export const formatCount = (value: number) => number.format(value);

export const formatRate = (part: number, whole: number) => (whole > 0 ? `${percent.format((part / whole) * 100)}%` : "Sem dados");

export const ratio = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

const dateTime = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const longDateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export const formatWhen = (iso: string) => dateTime.format(new Date(iso)).replace(/\./g, "");

export const formatLongWhen = (iso: string) => longDateTime.format(new Date(iso));

/** Quantas pessoas recebem: a soma das listas escolhidas, com um desconto pelo contato que está em duas. */
export function estimateReach(lists: ContactList[], ids: string[]) {
  const chosen = lists.filter((list) => ids.includes(list.id));
  const total = chosen.reduce((sum, list) => sum + list.count, 0);
  return chosen.length > 1 ? Math.round(total * 0.88) : total;
}

/** As taxas de um envio: abertura e clique sobre os entregues, clique por abertura sobre os abertos. */
export function emailRates(stats: EmailStats) {
  return {
    delivered: ratio(stats.delivered, stats.recipients),
    opens: ratio(stats.opens, stats.delivered),
    clicks: ratio(stats.clicks, stats.delivered),
    ctor: ratio(stats.clicks, stats.opens),
    unsubscribes: ratio(stats.unsubscribes, stats.delivered),
    bounces: ratio(stats.bounces, stats.recipients),
    spam: ratio(stats.spam, stats.delivered),
  };
}
