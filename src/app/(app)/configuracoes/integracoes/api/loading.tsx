import { PageSkeleton } from "@/components/layout/page-skeleton";

export default function Loading() {
  return <PageSkeleton columns={[13, 8, 9, 8, 6, 8]} count={4} toolbar={{ search: true, view: true }} label="Carregando a API" />;
}
