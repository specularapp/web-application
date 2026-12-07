import { InboxScreen } from "@/features/inbox/components/inbox-screen";
import { getChannelInbox } from "@/features/inbox/queries";
import { buildWhatsappSample } from "@/features/whatsapp/sample";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "WhatsApp",
  description: "Conversas do WhatsApp da equipe, com a ficha de cada contato",
  path: "/whatsapp",
  noIndex: true,
});

export default async function WhatsappPage() {
  const inbox = await getChannelInbox("whatsapp");
  return <InboxScreen channel="whatsapp" title="WhatsApp" sample={inbox ?? buildWhatsappSample(new Date())} live={inbox !== null} />;
}
