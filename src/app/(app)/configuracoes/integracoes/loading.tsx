import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Integrações abre nos webhooks: a busca e a tabela. */
export default function Loading() {
  return <PageSkeleton columns={[13, 14, 8, 7, 9]} count={4} toolbar={{ search: true }} label="Carregando as integrações" />;
}
