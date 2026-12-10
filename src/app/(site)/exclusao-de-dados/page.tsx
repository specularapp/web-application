import { LegalPage } from "@/components/layout/legal-page";
import { DataDeletion } from "@/features/legal/components/data-deletion";
import { createSiteMetadata } from "@/lib/metadata";

export const metadata = createSiteMetadata({ title: "Exclusão de dados", description: "Como pedir a exclusão dos seus dados na Specular e acompanhar um pedido feito pela Meta.", path: "/exclusao-de-dados" });

export default function Page() {
  return (
    <LegalPage eyebrow="Exclusão de dados" title="Exclusão de dados" updated="9 de dezembro de 2026" current="/exclusao-de-dados">
      <DataDeletion />
    </LegalPage>
  );
}
