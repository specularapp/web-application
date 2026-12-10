import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Canais: a busca com a troca de visão e a tabela dos três canais (canal, situação, conta, conectado em). */
export default function Loading() {
  return <PageSkeleton columns={[14, 9, 10, 9]} count={3} toolbar={{ search: true, view: true }} label="Carregando os canais" />;
}
