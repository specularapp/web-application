import { z } from "zod";
import { stockViewValues, stockViews, type StockView, type StockViewScreen } from "./view-cookie";

/** Lê o cookie da visão com zod, porque cookie é entrada de usuário: valor estranho cai no padrão da tela. */
export function parseStockView(screen: StockViewScreen, raw: string | undefined): StockView {
  return z.enum(stockViewValues).catch(stockViews[screen].fallback).parse(raw);
}

/** O produto que a URL pede no histórico (`?produto=<id>`), vindo da ficha ou do leque de um saldo. */
export function parseStockItem(raw: string | undefined): string | null {
  return z.uuid().nullable().catch(null).parse(raw ?? null);
}
