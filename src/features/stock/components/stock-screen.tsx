import { Topbar } from "@/components/layout/topbar";
import type { StockLevelsData, StockMovementsData } from "../types";
import type { StockView } from "../view-cookie";
import { StockLevelsBoard } from "./stock-levels-board";
import { StockMovementsBoard } from "./stock-movements-board";
import styles from "./stock.module.css";

// As duas telas do estoque (2026-12-10): o topo padrão, que traz o `h1`, e a prancha, na moldura das listas do
// financeiro. Server Components; quem tem estado são as pranchas.
export function StockScreen({ data, view }: { data: StockLevelsData; view: StockView }) {
  return (
    <div className={styles.screen}>
      <Topbar />
      <StockLevelsBoard {...data} view={view} />
    </div>
  );
}

export function StockMovementsScreen({ data, view, itemId, creating }: { data: StockMovementsData; view: StockView; itemId: string | null; creating?: boolean }) {
  return (
    <div className={styles.screen}>
      <Topbar />
      <StockMovementsBoard {...data} view={view} itemId={itemId} creating={creating} />
    </div>
  );
}
