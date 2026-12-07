import { cookieString } from "@/lib/cookies";

/**
 * O jeito de ver as automações: os cartões ou a tabela (2026-12-06, a pedido: "em automação precisa ter a
 * visualização em tabela também na listagem geral"). Vive em cookie, como o dos contratos, porque é preferência de
 * interface e Web Storage é proibido; assim volta na próxima visita e o servidor já manda a página na visão certa.
 */
export const AUTOMATIONS_VIEW_COOKIE = "sp-automacoes-visao";

export const automationsViewValues = ["cartoes", "tabela"] as const;

export type AutomationsView = (typeof automationsViewValues)[number];

/** Os cartões são o padrão: a trilha do fluxo de cada um se lê melhor no cartão. */
export const DEFAULT_AUTOMATIONS_VIEW: AutomationsView = "cartoes";

export const parseAutomationsView = (raw: string | undefined): AutomationsView => (raw === "tabela" ? "tabela" : DEFAULT_AUTOMATIONS_VIEW);

/** Grava a escolha no cookie, no cliente. Vive fora do componente porque escrever em `document` de dentro dele o lint barra. */
export function saveAutomationsView(view: AutomationsView) {
  document.cookie = cookieString(AUTOMATIONS_VIEW_COOKIE, view);
}
