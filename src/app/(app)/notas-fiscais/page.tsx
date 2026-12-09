import { DocumentsScreen } from "@/features/sales/components/documents-screen";
import { loadDocumentsData } from "@/features/sales/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Notas fiscais",
  description: "Notas fiscais de saída, a conciliação e o título a receber de cada uma",
  path: "/notas-fiscais",
  noIndex: true,
});

export default async function InvoicesPage() {
  return <DocumentsScreen kind="notas" data={await loadDocumentsData("notas")} />;
}
