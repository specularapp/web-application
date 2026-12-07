import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Resultados do NPS: o filtro no alto, os três painéis (nota, dispersão e taxa de resposta) e o histórico. */
export default function Loading() {
  return <PageSkeleton shape="panels" toolbar={{ search: false, outlines: 1 }} label="Carregando os resultados do NPS" />;
}
