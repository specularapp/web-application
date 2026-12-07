import { buildInvoicesSample } from "@/features/invoices/sample";
import { DocumentsScreen } from "@/features/sales-documents/components/documents-screen";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Notas fiscais",
  description: "Notas fiscais emitidas a partir dos pedidos",
  path: "/notas-fiscais",
  noIndex: true,
});

export default function InvoicesPage() {
  return <DocumentsScreen kind="notas" sample={buildInvoicesSample(new Date())} />;
}
