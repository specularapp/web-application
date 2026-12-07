import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Formulários: a busca e os cartões de cada formulário. */
export default function Loading() {
  return <PageSkeleton shape="cards" card="item" toolbar={{ search: true }} label="Carregando os formulários" />;
}
