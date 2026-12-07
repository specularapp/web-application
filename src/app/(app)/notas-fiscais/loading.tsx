import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Notas fiscais: a busca e a tabela, no mesmo desenho dos pedidos. */
export default function Loading() {
  return <PageSkeleton columns={[13, 13, 8, 7, 7, 7, 8, 9]} toolbar={{ search: true }} label="Carregando as notas fiscais" />;
}
