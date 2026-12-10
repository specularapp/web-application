"use client";

import { ListBulletsIcon, SquaresFourIcon } from "@/components/ui/icon";
import { useState } from "react";
import type { PageToolbarView } from "@/components/layout/page-toolbar";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { saveStockView, type StockView, type StockViewScreen } from "../view-cookie";

const options = [
  { value: "grade", label: "Ver em cartões", icon: <SquaresFourIcon /> },
  { value: "tabela", label: "Ver em tabela", icon: <ListBulletsIcon /> },
];

/**
 * Tabela ou cartões numa lista do estoque, como no financeiro: nasce do cookie que a página leu, grava a cada troca e,
 * no celular, fica sempre nos cartões, que cabem na largura sem rolar de lado.
 */
export function useStockView(screen: StockViewScreen, saved: StockView) {
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [view, setView] = useState<StockView>(saved);

  const toolbar: PageToolbarView = {
    value: view,
    options,
    label: "Jeito de ver a lista",
    onChange: (next) => {
      const value: StockView = next === "tabela" ? "tabela" : "grade";
      setView(value);
      saveStockView(screen, value);
    },
  };

  return { asTable: view === "tabela" && !mobile, toolbar, mobile };
}
