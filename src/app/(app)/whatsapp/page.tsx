import { InboxScreen } from "@/features/inbox/components/inbox-screen";
import { emptyInbox } from "@/features/inbox/defaults";
import { getChannelInbox } from "@/features/inbox/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "WhatsApp",
  description: "Conversas do WhatsApp da equipe, com a ficha de cada contato",
  path: "/whatsapp",
  noIndex: true,
});

export default async function WhatsappPage() {
  const inbox = await getChannelInbox("whatsapp");
  return <InboxScreen channel="whatsapp" title="WhatsApp" sample={inbox ?? emptyInbox(new Date())} live={inbox !== null} />;
}
