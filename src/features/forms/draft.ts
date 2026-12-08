import type { IntakeFormInput } from "./schemas";
import type { IntakeForm, IntakeFormProject, IntakeFormStatus, IntakeQuestion, IntakeQuestionType } from "./summary";

/*
 * O rascunho do formulário dentro do construtor e os gestos sobre ele, um por função e sem efeito colateral:
 * cada uma recebe o rascunho e devolve outro, e o editor guarda o anterior para desfazer. As perguntas ficam
 * numa lista só, na ordem em que aparecem, cada uma com a página dela; `pageCount` deixa existir uma página
 * ainda vazia enquanto se monta, que some ao salvar.
 */

export type FormDraft = {
  projectId: string;
  clientId: string | null;
  title: string;
  description: string;
  submitLabel: string;
  successTitle: string;
  successMessage: string;
  consentText: string;
  /** O dia em que o link deixa de valer, em AAAA-MM-DD. */
  expiresAt: string;
  pageCount: number;
  questions: IntakeQuestion[];
};

export const FORM_LIMITS = { questions: 60, pages: 60, options: 30 };

const VALID_DAYS = 90;

const dayOf = (iso: string) => iso.slice(0, 10);

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dayOf(date.toISOString());
};

export const today = () => inDays(0);

const blank = (type: IntakeQuestionType, page: number): IntakeQuestion => ({ id: crypto.randomUUID(), type, profileField: null, label: "", description: "", placeholder: "", required: false, options: [], page, position: 0 });

/** Como cada tipo de pergunta nasce quando sai do painel. */
export function newQuestion(type: IntakeQuestionType, page: number): IntakeQuestion {
  const base = blank(type, page);
  switch (type) {
    case "short_text":
      return { ...base, label: "Nova pergunta" };
    case "long_text":
      return { ...base, label: "Conte com mais detalhes" };
    case "email":
      return { ...base, label: "Qual é o seu melhor e-mail?", placeholder: "voce@empresa.com" };
    case "phone":
      return { ...base, label: "Qual é o seu telefone?", placeholder: "(11) 99999-9999" };
    case "single_choice":
      return { ...base, label: "Escolha uma opção", options: ["Primeira opção", "Segunda opção"] };
    case "multiple_choice":
      return { ...base, label: "Marque o que se aplica", options: ["Primeira opção", "Segunda opção"] };
    case "date":
      return { ...base, label: "Qual é a data?" };
  }
}

const starter = (): IntakeQuestion[] => [
  { ...blank("short_text", 0), profileField: "name", label: "Qual é o seu nome?", placeholder: "Nome completo", required: true },
  { ...blank("email", 1), profileField: "email", label: "Qual é o seu melhor e-mail?", placeholder: "voce@empresa.com", required: true },
  { ...blank("phone", 2), profileField: "phone", label: "Qual é o seu telefone?", placeholder: "(11) 99999-9999" },
];

/** As perguntas em ordem de página, com as páginas renumeradas de zero e sem buraco. */
function compact(questions: IntakeQuestion[]) {
  const pages = [...new Set(questions.map((question) => question.page))].toSorted((a, b) => a - b);
  return questions.toSorted((a, b) => a.page - b.page).map((question, position) => ({ ...question, page: pages.indexOf(question.page), position }));
}

const tidy = (draft: FormDraft, questions: IntakeQuestion[]): FormDraft => ({ ...draft, questions: questions.toSorted((a, b) => a.page - b.page).map((question, position) => ({ ...question, position })) });

export function initialDraft(form: IntakeForm | null, projects: IntakeFormProject[]): FormDraft {
  if (form) {
    const questions = compact(form.questions);
    return {
      projectId: form.project.id,
      clientId: form.client?.id ?? null,
      title: form.title,
      description: form.description,
      submitLabel: form.submitLabel,
      successTitle: form.successTitle,
      successMessage: form.successMessage,
      consentText: form.consentText,
      expiresAt: dayOf(form.expiresAt),
      pageCount: Math.max(1, ...questions.map((question) => question.page + 1)),
      questions,
    };
  }
  return {
    projectId: projects[0]?.id ?? "",
    clientId: null,
    title: "Informações para começar o projeto",
    description: "Conte o que precisamos saber para organizar as próximas etapas.",
    submitLabel: "Enviar respostas",
    successTitle: "Respostas enviadas",
    successMessage: "Recebemos suas informações. A equipe já pode continuar o projeto.",
    consentText: "Concordo com o uso destas informações para cadastro, contato e execução do projeto.",
    expiresAt: inDays(VALID_DAYS),
    pageCount: 3,
    questions: compact(starter()),
  };
}

export const pageQuestions = (draft: FormDraft, page: number) => draft.questions.filter((question) => question.page === page);

export const questionNumber = (draft: FormDraft, id: string) => draft.questions.findIndex((question) => question.id === id) + 1;

/* ---------------------------------------------- perguntas ---------------------------------------------- */

/** Põe a pergunta na posição `index` da página dela; sem posição, no fim da página. */
export function insertQuestion(draft: FormDraft, question: IntakeQuestion, index?: number): FormDraft {
  const others = draft.questions.filter((entry) => entry.id !== question.id);
  const page = others.filter((entry) => entry.page === question.page);
  const before = index === undefined ? undefined : page[index];
  const at = before ? others.indexOf(before) : others.findLastIndex((entry) => entry.page <= question.page) + 1;
  const questions = [...others];
  questions.splice(at, 0, question);
  return tidy({ ...draft, pageCount: Math.max(draft.pageCount, question.page + 1) }, questions);
}

/** Leva a pergunta para outra posição, na mesma página ou em outra. */
export function moveQuestion(draft: FormDraft, id: string, page: number, index?: number): FormDraft {
  const question = draft.questions.find((entry) => entry.id === id);
  if (!question) return draft;
  const from = pageQuestions(draft, question.page).indexOf(question);
  const same = question.page === page;
  if (same && index !== undefined && (index === from || index === from + 1)) return draft;
  return insertQuestion(draft, { ...question, page }, same && index !== undefined && index > from ? index - 1 : index);
}

export const updateQuestion = (draft: FormDraft, id: string, patch: Partial<IntakeQuestion>): FormDraft =>
  patch.page !== undefined && patch.page !== draft.questions.find((entry) => entry.id === id)?.page
    ? moveQuestion({ ...draft, questions: draft.questions.map((entry) => (entry.id === id ? { ...entry, ...patch, page: entry.page } : entry)) }, id, patch.page)
    : { ...draft, questions: draft.questions.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)) };

export const removeQuestion = (draft: FormDraft, id: string): FormDraft => tidy(draft, draft.questions.filter((entry) => entry.id !== id));

/** A cópia entra logo abaixo, sem a ligação com o cadastro, que só uma pergunta pode ter. */
export function duplicateQuestion(draft: FormDraft, id: string): { draft: FormDraft; id: string | null } {
  const question = draft.questions.find((entry) => entry.id === id);
  if (!question || draft.questions.length >= FORM_LIMITS.questions) return { draft, id: null };
  const copy = { ...question, id: crypto.randomUUID(), profileField: null, options: [...question.options] };
  const index = pageQuestions(draft, question.page).indexOf(question) + 1;
  return { draft: insertQuestion(draft, copy, index), id: copy.id };
}

/* ---------------------------------------------- páginas ---------------------------------------------- */

export const addPage = (draft: FormDraft): FormDraft => (draft.pageCount >= FORM_LIMITS.pages ? draft : { ...draft, pageCount: draft.pageCount + 1 });

/** Troca a página de lugar com a vizinha. */
export function movePage(draft: FormDraft, page: number, direction: -1 | 1): FormDraft {
  const other = page + direction;
  if (other < 0 || other >= draft.pageCount) return draft;
  return tidy(draft, draft.questions.map((question) => (question.page === page ? { ...question, page: other } : question.page === other ? { ...question, page } : question)));
}

/** Tira a página: as perguntas dela vão para o fim da anterior (ou da seguinte, se for a primeira). */
export function removePage(draft: FormDraft, page: number): FormDraft {
  if (draft.pageCount <= 1) return draft;
  const target = page === 0 ? 0 : page - 1;
  const questions = draft.questions.map((question) => {
    if (question.page === page) return { ...question, page: target };
    return question.page > page ? { ...question, page: question.page - 1 } : question;
  });
  return tidy({ ...draft, pageCount: draft.pageCount - 1 }, questions);
}

/* ---------------------------------------------- salvar ---------------------------------------------- */

/** O rascunho no formato que o servidor valida: páginas vazias somem e o dia vira o fim dele em Brasília. */
export function toFormInput(draft: FormDraft, status: IntakeFormStatus, id?: string): IntakeFormInput {
  return {
    id,
    projectId: draft.projectId,
    clientId: draft.clientId,
    title: draft.title,
    description: draft.description,
    status,
    submitLabel: draft.submitLabel,
    successTitle: draft.successTitle,
    successMessage: draft.successMessage,
    consentText: draft.consentText,
    expiresAt: new Date(`${draft.expiresAt}T23:59:59-03:00`).toISOString(),
    questions: compact(draft.questions).map(({ position: _position, ...question }) => question),
  };
}

/* ---------------------------------------------- conferência ---------------------------------------------- */

export type FormCheck = { id: string; ok: boolean; level: "error" | "warning"; label: string; hint?: string };

const isChoice = (question: IntakeQuestion) => question.type === "single_choice" || question.type === "multiple_choice";

/** A conferência antes de publicar, com as mesmas regras que o servidor cobra. Erro impede; aviso só alerta. */
export function checkForm(draft: FormDraft): FormCheck[] {
  const { questions } = draft;
  return [
    { id: "title", ok: draft.title.trim().length >= 2, level: "error", label: "Formulário com título" },
    { id: "project", ok: Boolean(draft.projectId), level: "error", label: "Projeto escolhido", hint: "O projeto dá a marca e a cor que o cliente vê." },
    { id: "questions", ok: questions.length > 0, level: "error", label: "Pelo menos uma pergunta" },
    { id: "labels", ok: questions.every((question) => question.label.trim().length >= 2), level: "error", label: "Toda pergunta tem o texto dela" },
    { id: "options", ok: questions.filter(isChoice).every((question) => question.options.filter((option) => option.trim()).length >= 2), level: "error", label: "Perguntas de escolha com duas opções ou mais" },
    { id: "ending", ok: draft.submitLabel.trim().length >= 2 && draft.successTitle.trim().length >= 2 && draft.successMessage.trim().length >= 2, level: "error", label: "Botão de enviar e confirmação preenchidos" },
    { id: "consent", ok: draft.consentText.trim().length >= 20, level: "error", label: "Consentimento explica o uso das informações", hint: "Use pelo menos 20 caracteres." },
    { id: "expires", ok: draft.expiresAt >= today(), level: "error", label: "Validade do link no futuro" },
    { id: "contact", ok: questions.some((question) => question.profileField === "email" || question.profileField === "phone"), level: "warning", label: "Pede um contato do cliente", hint: "Sem e-mail ou telefone ligado ao cadastro, a resposta não encontra o cliente." },
    { id: "empty-pages", ok: Array.from({ length: draft.pageCount }, (_, page) => page).every((page) => questions.some((question) => question.page === page)), level: "warning", label: "Nenhuma página vazia", hint: "Página sem pergunta não é publicada." },
  ];
}

export const blockingFormChecks = (checks: FormCheck[]) => checks.filter((check) => !check.ok && check.level === "error");
