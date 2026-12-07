import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Domínios: o título com o endereço da casa, a busca e a tabela dos domínios. */
export default function Loading() {
  return <PageSkeleton columns={[14, 8, 14, 7, 8]} count={3} heading toolbar={{ search: true }} label="Carregando os domínios" />;
}
