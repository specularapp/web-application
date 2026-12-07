import { cookieString } from "@/lib/cookies";

/**
 * O jeito de ver os membros da equipe: tabela ou cartões (2026-12-06, a pedido). Vive em cookie, como a visão da
 * base de clientes, porque é preferência de interface e Web Storage é proibido; assim o servidor já manda a página
 * na visão certa, sem piscar a outra antes.
 */
export const TEAM_VIEW_COOKIE = "sp-membros-visao";

export const teamViewValues = ["tabela", "grade"] as const;

export type TeamView = (typeof teamViewValues)[number];

/** O valor do cookie, ou a tabela quando não há escolha ou ela não é uma das duas. */
export function readTeamView(value: string | undefined): TeamView {
  return teamViewValues.find((view) => view === value) ?? "tabela";
}

/** Grava a escolha no cookie, no cliente. Fora do componente porque escrever em `document` de dentro dele o lint barra. */
export function saveTeamView(view: TeamView) {
  document.cookie = cookieString(TEAM_VIEW_COOKIE, view);
}
