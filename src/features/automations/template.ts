import { TZDate } from "@date-fns/tz";
import { addDays, addHours, addMonths, addWeeks, format } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { NodeConfig } from "./summary";

/**
 * O que o motor e o editor compartilham sem tocar no servidor: resolver as variáveis do texto, avaliar uma
 * condição e montar a prévia do que um passo faria com os dados do evento. Puro, sem `server-only`, para a
 * janela do passo mostrar no navegador exatamente o que o motor mandaria.
 */

export type RunContext = {
  /** O telefone, só os dígitos com DDD, quando o evento sabe (2026-12-06, para o WhatsApp). */
  cliente: { nome: string; primeiro_nome: string; email: string; empresa: string; telefone?: string };
  cobranca: { numero: string; valor: string; valor_centavos: number; vencimento: string; situacao: string; link: string };
  contrato: { titulo: string; numero: string; situacao: string; link: string };
  orcamento: { numero: string; valor: string; valor_centavos: number };
  equipe: { nome: string; email: string };
  /** A mensagem que chegou, nos gatilhos de WhatsApp e de Instagram (2026-12-06). */
  mensagem: { texto: string; de: string; nome: string; canal: string };
  /** O comentário ou a menção que chegou, nos gatilhos públicos do Instagram (2026-12-13). `em` é o instante dele. */
  comentario: { id: string; texto: string; usuario: string; midia: string; ao_vivo: boolean; em: string };
  /** O corpo que chegou no gatilho de webhook, como veio (2026-12-06). */
  entrada: Record<string, unknown>;
  /** A resposta da última requisição HTTP do fluxo, para os passos seguintes usarem (2026-12-06). */
  resposta: { status: number; corpo: string };
  /** Os campos que o fluxo criou nos passos "Editar campos" e "Data e hora", em `{{campos.nome}}` (2026-12-06). */
  campos: Record<string, string>;
  /* Os dados dos eventos dos outros módulos (2026-12-06), vazios até os módulos dispararem os gatilhos deles. */
  oportunidade: { titulo: string; etapa: string; valor: string };
  projeto: { nome: string; situacao: string; prazo: string };
  tarefa: { titulo: string; prazo: string; responsavel: string; prioridade: string };
  despesa: { descricao: string; valor: string; vencimento: string };
  pesquisa: { nota: number; comentario: string };
  formulario: { nome: string; resumo: string };
  aprovacao: { titulo: string; decisao: string; comentario: string };
  hoje: string;
};

export function valueAt(context: RunContext, path: string): unknown {
  return path.split(".").reduce<unknown>((current, key) => (current && typeof current === "object" ? (current as Record<string, unknown>)[key] : undefined), context);
}

/** Troca cada `{{caminho}}` pelo valor do evento; o que não existe vira vazio, e não o código. */
export function render(text: string, context: RunContext) {
  return text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_match, path: string) => {
    const value = valueAt(context, path);
    return value === undefined || value === null ? "" : String(value);
  });
}

const normalize = (value: string) => value.trim().toLocaleLowerCase("pt-BR");

export function evaluate(config: NodeConfig, context: RunContext) {
  const raw = valueAt(context, String(config.field ?? ""));
  const actual = raw === undefined || raw === null ? "" : String(raw);
  const expected = render(String(config.value ?? ""), context);
  switch (config.operator) {
    case "equals":
      return normalize(actual) === normalize(expected);
    case "not_equals":
      return normalize(actual) !== normalize(expected);
    case "contains":
      return normalize(actual).includes(normalize(expected));
    case "gt":
      return Number(actual) > Number(expected);
    case "lt":
      return Number(actual) < Number(expected);
    case "empty":
      return actual.trim() === "";
    case "not_empty":
      return actual.trim() !== "";
    default:
      return false;
  }
}

export const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export const isUrlLine = (line: string) => /^https?:\/\/\S+$/i.test(line);

export type EmailPreview = { to: string; subject: string; paragraphs: string[]; url: string | null };

/** O e-mail que um passo mandaria com estes dados: destinatário, assunto e os parágrafos já resolvidos. */
export function emailPreview(kind: "action.send_email" | "action.notify_team", config: NodeConfig, context: RunContext, automationName: string): EmailPreview {
  const team = kind === "action.notify_team" || config.to === "team";
  const to = team ? context.equipe.email : config.to === "custom" ? String(config.email ?? "").trim() : context.cliente.email;
  const subject = kind === "action.notify_team" ? `Aviso da automação ${automationName}` : render(String(config.subject ?? ""), context).trim() || `Mensagem da ${context.equipe.nome}`;
  const body = render(String(kind === "action.notify_team" ? config.message ?? "" : config.body ?? ""), context);
  const lines = body
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const url = lines.find(isUrlLine) ?? null;
  return { to, subject, paragraphs: lines.filter((line) => line !== url), url };
}

/**
 * As configurações de todo passo, no modelo das do n8n (2026-12-06): "tentar de novo se falhar", com o número de
 * tentativas e a espera entre elas, e "se der erro", parar o fluxo ou seguir. Os nomes antigos (`retries`,
 * `continueOnFail`) continuam valendo para os fluxos salvos antes.
 */
export const retriesOf = (config: NodeConfig) => {
  if (config.retryOnFail === true) return Math.min(4, Math.max(1, Math.trunc(Number(config.maxTries) || 3) - 1));
  return Math.min(3, Math.max(0, Math.trunc(Number(config.retries) || 0)));
};

/** Quanto esperar entre uma tentativa e a próxima, em milissegundos, com teto de 10 segundos. */
export const retryWaitOf = (config: NodeConfig) => (config.retryOnFail === true ? Math.min(10, Math.max(0, Number(config.waitBetweenTries) || 0)) * 1000 : 0);

export const continuesOnFail = (config: NodeConfig) => config.onError === "continue" || config.continueOnFail === true;

/** O passo desligado no quadro: o motor passa por ele sem fazer nada, como o "desativar" do n8n. */
export const isDisabled = (config: NodeConfig) => config.disabled === true;

/**
 * O nome de um campo criado pelo fluxo: sem acento, espaço vira sublinhado e só letra, número e sublinhado, porque é
 * isso que a variável `{{campos.nome}}` entende. Até 40 caracteres; vazio quando não sobra nada.
 */
export const fieldName = (raw: string) =>
  raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^A-Za-z0-9_]/g, "")
    .slice(0, 40);

/** Os pares do "Editar campos", guardados uma linha por campo no formato `nome=valor` (o valor pode ter `=`). */
export function parsePairs(raw: unknown): { name: string; value: string }[] {
  if (typeof raw !== "string") return [];
  return raw
    .split("\n")
    .map((line) => {
      const at = line.indexOf("=");
      return at < 0 ? { name: line, value: "" } : { name: line.slice(0, at), value: line.slice(at + 1) };
    })
    .filter((pair) => pair.name.trim() || pair.value.trim());
}

/** Os pares de volta para o texto guardado: uma linha por campo, sem quebra de linha dentro do valor. */
export const writePairs = (pairs: { name: string; value: string }[]) => pairs.map((pair) => `${pair.name.replace(/[=\n]/g, "")}=${pair.value.replace(/\n/g, " ")}`).join("\n");

/** Os campos que o "Editar campos" cria com este evento: nome limpo e valor com as variáveis trocadas. */
export function setFieldsValues(config: NodeConfig, context: RunContext): Record<string, string> {
  const values: Record<string, string> = {};
  for (const pair of parsePairs(config.fields)) {
    const name = fieldName(pair.name);
    if (name) values[name] = render(pair.value, context).slice(0, 2000);
  }
  return values;
}

const dateFormats: Record<string, string> = {
  date: "dd/MM/yyyy",
  long: "d 'de' MMMM 'de' yyyy",
  datetime: "dd/MM/yyyy HH:mm",
  time: "HH:mm",
  iso: "yyyy-MM-dd",
};

/**
 * O valor do passo "Data e hora": agora, ou agora mais ou menos um tempo, no horário de Brasília, no formato
 * escolhido. Puro, para a janela mostrar no navegador o mesmo que o motor grava.
 */
export function dateTimeValue(config: NodeConfig, now: Date = new Date()): string {
  const amount = Math.min(3650, Math.max(0, Math.trunc(Number(config.amount) || 0)));
  const signed = config.operation === "subtract" ? -amount : config.operation === "add" ? amount : 0;
  const base = new TZDate(now, "America/Sao_Paulo");
  const moved = config.unit === "hours" ? addHours(base, signed) : config.unit === "weeks" ? addWeeks(base, signed) : config.unit === "months" ? addMonths(base, signed) : addDays(base, signed);
  return format(moved, dateFormats[String(config.format)] ?? dateFormats.date, { locale: ptBR });
}
