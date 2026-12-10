import { LegalPage } from "@/components/layout/legal-page";
import { PrivacyPolicy } from "@/features/legal/components/privacy-policy";
import { createSiteMetadata } from "@/lib/metadata";

export const metadata = createSiteMetadata({ title: "Política de Privacidade", description: "Como a Specular trata os dados pessoais de quem usa o sistema e dos contatos das equipes, pela LGPD.", path: "/privacidade" });

export default function Page() {
  return (
    <LegalPage eyebrow="Privacidade" title="Política de Privacidade" updated="9 de dezembro de 2026" current="/privacidade">
      <PrivacyPolicy />
    </LegalPage>
  );
}
