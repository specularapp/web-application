import { cookieString } from "@/lib/cookies";

/**
 * O jeito de ver os fluxos de conversa: a tabela ou os cartões (2026-12-06, a pedido: "no fluxo quero uma
 * visualização em card e tabela"). Vive em cookie, como o dos contratos e o das automações, porque é preferência de
 * interface e Web Storage é proibido; o servidor já manda a página na visão certa.
 */
export const FLOWS_VIEW_COOKIE = "sp-fluxos-visao";

export type FlowsView = "tabela" | "cartoes";

/** A tabela é o padrão: os números dos últimos 30 dias se comparam melhor em colunas. */
export const parseFlowsView = (raw: string | undefined): FlowsView => (raw === "cartoes" ? "cartoes" : "tabela");

/** Grava a escolha no cookie, no cliente. Vive fora do componente porque escrever em `document` de dentro dele o lint barra. */
export function saveFlowsView(view: FlowsView) {
  document.cookie = cookieString(FLOWS_VIEW_COOKIE, view);
}
