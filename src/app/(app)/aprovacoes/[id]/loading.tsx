import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Uma aprovação: o título com a volta, a nova versão na coluna e o histórico de versões ao lado. */
export default function Loading() {
  return <PageSkeleton shape="detail" heading toolbar={false} label="Carregando a aprovação" />;
}
