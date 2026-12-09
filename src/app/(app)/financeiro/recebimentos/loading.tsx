import { PageSkeleton } from "@/components/layout/page-skeleton";

export default function Loading() {
  return <PageSkeleton columns={[14, 8, 9, 9, 8, 12, 10, 8]} toolbar={{ search: true, view: true, action: true }} label="Carregando os recebimentos" />;
}
