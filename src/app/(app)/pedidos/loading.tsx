import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Pedidos: a busca e a tabela (pedido, cliente, total, situação, emissão, entrega, origem, responsável). */
export default function Loading() {
  return <PageSkeleton columns={[13, 13, 8, 7, 7, 7, 8, 9]} toolbar={{ search: true }} label="Carregando os pedidos" />;
}
