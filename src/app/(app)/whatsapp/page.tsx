import { InboxScreen } from "@/features/inbox/components/inbox-screen";
import { buildWhatsappSample } from "@/features/whatsapp/sample";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "WhatsApp",
  description: "Conversas do WhatsApp da equipe, com a ficha de cada contato",
  path: "/whatsapp",
  noIndex: true,
});

export default function WhatsappPage() {
  return <InboxScreen channel="whatsapp" title="WhatsApp" sample={buildWhatsappSample(new Date())} />;
}
