import { InboxScreen } from "@/features/inbox/components/inbox-screen";
import { emptyInbox } from "@/features/inbox/defaults";
import { getChannelInbox, getDemoInbox } from "@/features/inbox/queries";
import { isHomologation } from "@/lib/env";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "WhatsApp",
  description: "Conversas do WhatsApp da equipe, com a ficha de cada contato",
  path: "/whatsapp",
  noIndex: true,
});

export default async function WhatsappPage() {
  const inbox = await getChannelInbox("whatsapp");
  /* Sem o canal conectado, o ambiente local e o de homologação mostram uma caixa de exemplo, que mora só na tela. */
  const demo = inbox === null && isHomologation() ? await getDemoInbox("whatsapp") : null;
  return <InboxScreen channel="whatsapp" title="WhatsApp" sample={inbox ?? demo ?? emptyInbox(new Date())} live={inbox !== null} demo={demo !== null} />;
}
