import { DocumentsScreen } from "@/features/sales/components/documents-screen";
import { loadDocumentsData } from "@/features/sales/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Pedidos",
  description: "Pedidos de venda, das entregas ao faturamento",
  path: "/pedidos",
  noIndex: true,
});

export default async function OrdersPage() {
  return <DocumentsScreen kind="pedidos" data={await loadDocumentsData("pedidos")} />;
}
