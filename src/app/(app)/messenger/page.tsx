import { InboxScreen } from "@/features/inbox/components/inbox-screen";
import { emptyInbox } from "@/features/inbox/defaults";
import { getChannelInbox } from "@/features/inbox/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Messenger",
  description: "Mensagens da página do Facebook da equipe, com a ficha de cada contato",
  path: "/messenger",
  noIndex: true,
});

export default async function MessengerPage() {
  const inbox = await getChannelInbox("messenger");
  return <InboxScreen channel="messenger" title="Messenger" sample={inbox ?? emptyInbox(new Date())} live={inbox !== null} />;
}
