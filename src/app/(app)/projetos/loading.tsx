import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Projetos: a busca e os cartões com a capa. */
export default function Loading() {
  return <PageSkeleton shape="cards" card="project" toolbar={{ search: true }} label="Carregando os projetos" />;
}
