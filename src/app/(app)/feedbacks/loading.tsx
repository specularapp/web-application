import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Feedbacks: a busca e a tabela das avaliações (projeto, situação, nota, comentário, quem e quando, referência). */
export default function Loading() {
  return <PageSkeleton columns={[13, 8, 8, 16, 10, 8, 8]} toolbar={{ search: true }} label="Carregando os feedbacks" />;
}
