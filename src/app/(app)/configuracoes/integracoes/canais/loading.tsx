import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Canais: só a tabela dos três canais (canal, situação, conta, conectado em). */
export default function Loading() {
  return <PageSkeleton columns={[14, 9, 10, 9]} count={3} toolbar={false} label="Carregando os canais" />;
}
