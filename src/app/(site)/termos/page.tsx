import { LegalPage } from "@/components/layout/legal-page";
import { TermsOfUse } from "@/features/legal/components/terms-of-use";
import { createSiteMetadata } from "@/lib/metadata";

export const metadata = createSiteMetadata({ title: "Termos de Uso", description: "As regras de uso da Specular, incluindo o uso do WhatsApp e do Instagram conectados.", path: "/termos" });

export default function Page() {
  return (
    <LegalPage eyebrow="Termos" title="Termos de Uso" updated="9 de dezembro de 2026" current="/termos">
      <TermsOfUse />
    </LegalPage>
  );
}
