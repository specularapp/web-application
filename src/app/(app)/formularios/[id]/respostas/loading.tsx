import { PageSkeleton } from "@/components/layout/page-skeleton";

/** As respostas: o título com as ações e os cartões de cada resposta. */
export default function Loading() {
  return <PageSkeleton shape="sections" heading toolbar={false} label="Carregando as respostas" />;
}
