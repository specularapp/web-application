import { PageSkeleton } from "@/components/layout/page-skeleton";

export default function Loading() {
  return <PageSkeleton columns={[16, 8, 8, 8, 7, 8, 9, 9]} toolbar={{ filter: true, view: true, action: true }} label="Carregando o estoque" />;
}
