import { InboxScreen } from "@/features/inbox/components/inbox-screen";
import { buildInstagramSample } from "@/features/instagram/sample";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Instagram",
  description: "Mensagens diretas do Instagram da equipe, com a ficha de cada contato",
  path: "/instagram",
  noIndex: true,
});

export default function InstagramPage() {
  return <InboxScreen channel="instagram" title="Instagram" sample={buildInstagramSample(new Date())} />;
}
