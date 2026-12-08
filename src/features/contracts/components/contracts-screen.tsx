import { Topbar } from "@/components/layout/topbar";
import type { AiUsage } from "@/features/ai/summary";
import type { ContractsListPage, ContractsQuery } from "../list-options";
import type { ContractsView } from "../view-cookie";
import { ContractsBoard } from "./contracts-board";
import styles from "./contracts-screen.module.css";

export type ContractsScreenProps = {
  page: ContractsListPage;
  query: ContractsQuery;
  ai: AiUsage;
  /** O jeito de ver que o cookie guardou. */
  view: ContractsView;
};

// A tela de contratos: o topo padrão da aplicação e, abaixo, a prancha com a busca, o funil ou a tabela e a
// paginação. Server Component: quem tem estado é a prancha. A ficha (`/contratos/[id]`), o editor
// (`/contratos/[id]/editar`) e o criar (`/contratos/novo`) são páginas próprias desde 2026-12-07.
export function ContractsScreen({ page, query, ai, view }: ContractsScreenProps) {
  return (
    <div className={styles.screen}>
      <Topbar ai={ai} />
      <ContractsBoard page={page} query={query} view={view} />
    </div>
  );
}
