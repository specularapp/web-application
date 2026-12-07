import { PageSkeleton } from "@/components/layout/page-skeleton";

/** O NPS abre nos resultados: o filtro no alto, os três painéis e o histórico. */
export default function Loading() {
  return <PageSkeleton shape="panels" toolbar={{ search: false, outlines: 1 }} label="Carregando os resultados do NPS" />;
}
