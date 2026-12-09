import { TemplatesBoard } from "@/features/whatsapp/components/templates-board";
import { WhatsappScreen } from "@/features/whatsapp/components/whatsapp-screen";
import { loadWhatsappData } from "@/features/whatsapp/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({ title: "Modelos do WhatsApp", description: "Os modelos de mensagem que a Meta aprova para abrir conversa e transmitir", path: "/whatsapp/modelos", noIndex: true });

export default async function WhatsappTemplatesPage() {
  return (
    <WhatsappScreen title="Modelos do WhatsApp">
      <TemplatesBoard data={await loadWhatsappData("/whatsapp/modelos", { counts: false })} />
    </WhatsappScreen>
  );
}
