import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Membros: a busca e a tabela (pessoa, função, papel, situação, entrada). */
export default function Loading() {
  return <PageSkeleton columns={[16, 10, 8, 6, 7]} count={6} toolbar={{ search: true }} label="Carregando os membros" />;
}
