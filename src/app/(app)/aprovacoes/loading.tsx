import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Aprovações: a busca e os cartões de cada entrega. */
export default function Loading() {
  return <PageSkeleton shape="cards" card="item" toolbar={{ search: true }} label="Carregando as aprovações" />;
}
