import { SegmentsBoard } from "@/features/whatsapp/components/segments-board";
import { WhatsappScreen } from "@/features/whatsapp/components/whatsapp-screen";
import { loadWhatsappData } from "@/features/whatsapp/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({ title: "Segmentos do WhatsApp", description: "Quem recebe cada transmissão, por regra", path: "/whatsapp/segmentos", noIndex: true });

export default async function WhatsappSegmentsPage() {
  return (
    <WhatsappScreen title="Segmentos do WhatsApp">
      <SegmentsBoard data={await loadWhatsappData("/whatsapp/segmentos")} />
    </WhatsappScreen>
  );
}
