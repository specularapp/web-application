import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Criar contrato: os três caminhos em cartões. */
export default function Loading() {
  return <PageSkeleton shape="cards" card="item" count={3} toolbar={false} label="Carregando o novo contrato" />;
}
