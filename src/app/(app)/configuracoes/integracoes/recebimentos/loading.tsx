import { PageSkeleton } from "@/components/layout/page-skeleton";

export default function Loading() {
  return <PageSkeleton columns={[12, 12, 8]} count={4} label="Carregando os recebimentos" />;
}
