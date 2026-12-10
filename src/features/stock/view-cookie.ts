import { cookieString } from "@/lib/cookies";

/**
 * O jeito de ver cada lista do estoque, cartões ou tabela, num cookie por tela: é preferência de interface e Web
 * Storage é proibido. Separado da leitura no servidor porque a prancha é de cliente e só grava.
 */

export const stockViewValues = ["grade", "tabela"] as const;

export type StockView = (typeof stockViewValues)[number];

export const stockViews = {
  saldos: { cookie: "sp-estoque-visao", fallback: "tabela" },
  movimentos: { cookie: "sp-estoque-movimentos-visao", fallback: "tabela" },
} as const satisfies Record<string, { cookie: string; fallback: StockView }>;

export type StockViewScreen = keyof typeof stockViews;

export function saveStockView(screen: StockViewScreen, view: StockView) {
  document.cookie = cookieString(stockViews[screen].cookie, view);
}
