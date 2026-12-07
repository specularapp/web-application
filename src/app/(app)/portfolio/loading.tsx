import { PageSkeleton } from "@/components/layout/page-skeleton";

export default function Loading() {
  return <PageSkeleton shape="table" columns={[16, 6, 22, 5]} count={4} toolbar={{ search: true }} label="Carregando o portfólio" />;
}
