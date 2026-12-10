import { LegalPage } from "@/components/layout/legal-page";
import { loadDeletionStatus } from "@/features/channels/deletion-status";
import { DeletionStatusView } from "@/features/legal/components/deletion-status-view";
import { createSiteMetadata } from "@/lib/metadata";

export const metadata = {
  ...createSiteMetadata({ title: "Situação do pedido de exclusão", description: "Acompanhe um pedido de exclusão de dados feito pela Meta.", path: "/exclusao-de-dados/status" }),
  robots: { index: false, follow: false },
};

export default async function DeletionStatusPage({ searchParams }: PageProps<"/exclusao-de-dados/status">) {
  const { codigo } = await searchParams;
  const code = (Array.isArray(codigo) ? codigo[0] : codigo ?? "").trim().toUpperCase().slice(0, 20);
  const status = code ? await loadDeletionStatus(code) : null;
  return (
    <LegalPage eyebrow="Exclusão de dados" title="Situação do pedido" current="/exclusao-de-dados">
      <DeletionStatusView code={code} status={status} />
    </LegalPage>
  );
}
