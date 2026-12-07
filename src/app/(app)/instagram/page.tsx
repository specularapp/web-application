import { InboxScreen } from "@/features/inbox/components/inbox-screen";
import { getChannelInbox } from "@/features/inbox/queries";
import { buildInstagramSample } from "@/features/instagram/sample";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Instagram",
  description: "Mensagens diretas do Instagram da equipe, com a ficha de cada contato",
  path: "/instagram",
  noIndex: true,
});

export default async function InstagramPage() {
  const inbox = await getChannelInbox("instagram");
  return <InboxScreen channel="instagram" title="Instagram" sample={inbox ?? buildInstagramSample(new Date())} live={inbox !== null} />;
}
