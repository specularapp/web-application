import { PageSkeleton } from "@/components/layout/page-skeleton";

/** As respostas: o título com as ações, a busca e os cartões de cada resposta, que é a visão padrão. */
export default function Loading() {
  return <PageSkeleton shape="sections" heading toolbar={{ search: true, view: true }} label="Carregando as respostas" />;
}
