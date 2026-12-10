import { PageSkeleton } from "@/components/layout/page-skeleton";

export default function Loading() {
  return <PageSkeleton columns={[16, 9, 9, 10, 8, 9, 8, 8]} toolbar={{ filter: true, view: true, action: true }} label="Carregando as movimentações do estoque" />;
}
