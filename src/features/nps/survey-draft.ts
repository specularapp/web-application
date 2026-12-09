import { groupLabels, groups } from "./labels";
import type { Question, QuestionKind, Survey } from "./types";

/*
 * Os gestos do construtor de pesquisa sobre o rascunho, um por função e sem efeito colateral: cada uma recebe
 * a pesquisa e devolve outra, e o editor guarda a anterior para desfazer. A nota de 0 a 10 é fixa: abre a
 * pesquisa, não sai do lugar e não se repete, porque é ela que dá o NPS e decide o que cada faixa vê depois.
 */

export const SURVEY_LIMITS = { questions: 12, options: 8 };

const defaultThanks: Survey["thanks"] = {
  promoter: { title: "Obrigado, {nome}!", text: "Ficamos muito felizes. Se puder, deixe um depoimento curto sobre o {projeto}." },
  passive: { title: "Obrigado pela sinceridade", text: "Vamos usar o que você contou para que o próximo projeto seja nota 10." },
  detractor: { title: "Sentimos muito, {nome}", text: "Alguém da equipe vai falar com você em até 24 horas para entender o que aconteceu com o {projeto}." },
};

/** A pesquisa que nasce do "Nova pesquisa": rascunho com a nota de 0 a 10 e um comentário. */
export function newSurvey(name: string, now: string): Survey {
  return {
    id: "nova",
    name,
    status: "draft",
    services: ["site", "app", "branding", "ecommerce", "support"],
    intro: "Oi, {nome}! Como foi o {projeto}?",
    questions: [
      { id: "q-nps", kind: "nps", title: "De 0 a 10, quanto você indicaria a nossa equipe para um amigo?", help: "", required: true, options: [], aspect: "", showTo: [] },
      { id: "q-texto", kind: "text", title: "Quer contar mais alguma coisa?", help: "", required: false, options: [], aspect: "", showTo: [] },
    ],
    thanks: defaultThanks,
    testimonial: true,
    publicLink: false,
    accent: "var(--sys-blue)",
    updatedAt: now,
    updatedBy: "Você",
  };
}

const titles: Record<QuestionKind, string> = {
  nps: "De 0 a 10, quanto você nos indicaria?",
  stars: "Como foi a comunicação?",
  choice: "Qual destas opções?",
  multiple: "O que mais ajudou?",
  yesNo: "Contrataria a gente de novo?",
  text: "Quer contar mais?",
};

export const isChoiceKind = (kind: QuestionKind) => kind === "choice" || kind === "multiple";

const newId = () => `q-${Math.random().toString(36).slice(2, 10)}`;

/** Como cada tipo de pergunta nasce quando sai do painel. */
export const blankQuestion = (kind: QuestionKind): Question => ({
  id: newId(),
  kind,
  title: titles[kind],
  help: "",
  required: kind === "nps",
  options: isChoiceKind(kind) ? ["Opção 1", "Opção 2"] : [],
  aspect: kind === "stars" ? "Comunicação" : "",
  showTo: [],
});

export const hasScore = (survey: Survey) => survey.questions.some((question) => question.kind === "nps");

/** A posição mais alta que uma pergunta comum pode ocupar: logo depois da nota, quando ela existe. */
const floor = (survey: Survey) => (survey.questions[0]?.kind === "nps" ? 1 : 0);

/** Põe a pergunta na posição pedida; a nota vai sempre para o topo e as outras nunca passam por cima dela. */
export function insertQuestion(survey: Survey, question: Question, index?: number): Survey {
  const questions = survey.questions.filter((entry) => entry.id !== question.id);
  const rest = { ...survey, questions };
  const at = question.kind === "nps" ? 0 : Math.max(floor(rest), Math.min(index ?? questions.length, questions.length));
  questions.splice(at, 0, question);
  return { ...survey, questions };
}

export function moveQuestion(survey: Survey, id: string, index: number): Survey {
  const from = survey.questions.findIndex((entry) => entry.id === id);
  const question = survey.questions[from];
  if (!question || question.kind === "nps" || index === from || index === from + 1) return survey;
  return insertQuestion(survey, question, index > from ? index - 1 : index);
}

export const updateQuestion = (survey: Survey, id: string, patch: Partial<Question>): Survey => ({ ...survey, questions: survey.questions.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)) });

export const removeQuestion = (survey: Survey, id: string): Survey => ({ ...survey, questions: survey.questions.filter((entry) => entry.id !== id || entry.kind === "nps") });

export function duplicateQuestion(survey: Survey, id: string): { survey: Survey; id: string | null } {
  const index = survey.questions.findIndex((entry) => entry.id === id);
  const question = survey.questions[index];
  if (!question || question.kind === "nps" || survey.questions.length >= SURVEY_LIMITS.questions) return { survey, id: null };
  const copy = { ...question, id: newId(), options: [...question.options], showTo: [...question.showTo] };
  return { survey: insertQuestion(survey, copy, index + 1), id: copy.id };
}

/** Trocar o tipo ajusta o que só ele usa: as alternativas das escolhas e o aspecto das estrelas. */
export function changeKind(question: Question, kind: QuestionKind): Partial<Question> {
  return { kind, options: isChoiceKind(kind) ? (question.options.length >= 2 ? question.options : ["Opção 1", "Opção 2"]) : [], aspect: kind === "stars" ? question.aspect || "Comunicação" : "" };
}

/* ---------------------------------------------- conferência ---------------------------------------------- */

export type SurveyCheck = { id: string; ok: boolean; level: "error" | "warning"; label: string; hint?: string };

const optionsOk = (question: Question) => {
  const options = question.options.map((option) => option.trim());
  return options.length >= 2 && options.every(Boolean) && new Set(options).size === options.length;
};

/** A conferência antes de salvar ou ativar, com o que a gravação recusaria. Erro impede; aviso só alerta. */
export function checkSurvey(survey: Survey): SurveyCheck[] {
  const { questions } = survey;
  return [
    { id: "name", ok: survey.name.trim().length >= 3, level: "error", label: "Nome com pelo menos 3 letras" },
    { id: "services", ok: survey.services.length > 0, level: "error", label: "Pelo menos um tipo de projeto" },
    { id: "score", ok: hasScore(survey), level: "error", label: "Tem a nota de 0 a 10", hint: "É ela que dá o NPS e decide o que cada faixa vê depois." },
    { id: "titles", ok: questions.every((question) => question.title.trim().length > 0), level: "error", label: "Toda pergunta tem enunciado" },
    { id: "aspects", ok: questions.filter((question) => question.kind === "stars").every((question) => question.aspect.trim().length > 0), level: "error", label: "Toda pergunta de estrelas diz o aspecto que mede" },
    { id: "options", ok: questions.filter((question) => isChoiceKind(question.kind)).every(optionsOk), level: "error", label: "Perguntas de escolha com duas alternativas diferentes ou mais" },
    { id: "thanks", ok: groups.every((group) => survey.thanks[group].title.trim().length > 0), level: "error", label: "Agradecimento com título nas três faixas", hint: groups.filter((group) => !survey.thanks[group].title.trim()).map((group) => groupLabels[group].plural).join(", ") || undefined },
    { id: "intro", ok: survey.intro.trim().length > 0, level: "warning", label: "Saudação escrita", hint: "Sem ela a pesquisa abre direto na nota." },
    { id: "follow-up", ok: questions.some((question) => question.kind === "text"), level: "warning", label: "Tem uma pergunta de texto livre", hint: "É no comentário que o cliente diz o porquê da nota." },
  ];
}

export const blockingSurveyChecks = (checks: SurveyCheck[]) => checks.filter((check) => !check.ok && check.level === "error");
