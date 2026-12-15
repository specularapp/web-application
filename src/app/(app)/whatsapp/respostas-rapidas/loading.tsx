import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Respostas rápidas: a busca, a ação e a tabela com o título, o atalho e o texto de cada resposta. */
export default function Loading() {
  return <PageSkeleton columns={[16, 10, 30]} toolbar={{ search: true, view: true, action: true }} label="Carregando as respostas rápidas" />;
}
