import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Metas: a busca, a ação e a tabela dos colaboradores (pessoa, faturado, meta, atingido, clientes, orçamentos, venda e comissão). */
export default function Loading() {
  return <PageSkeleton columns={[16, 9, 9, 12, 8, 8, 9, 9]} toolbar={{ search: true, view: true, action: true }} label="Carregando as metas" />;
}
