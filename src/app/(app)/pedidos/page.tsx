import { buildOrdersSample } from "@/features/orders/sample";
import { DocumentsScreen } from "@/features/sales-documents/components/documents-screen";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Pedidos",
  description: "Pedidos fechados a partir dos orçamentos aprovados",
  path: "/pedidos",
  noIndex: true,
});

export default function OrdersPage() {
  return <DocumentsScreen kind="pedidos" sample={buildOrdersSample(new Date())} />;
}
