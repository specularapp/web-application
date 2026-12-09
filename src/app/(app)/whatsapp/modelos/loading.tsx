import { PageSkeleton } from "@/components/layout/page-skeleton";

export default function Loading() {
  return <PageSkeleton columns={[18, 10, 22, 9]} toolbar={{ search: true, action: true }} label="Carregando o WhatsApp" />;
}
