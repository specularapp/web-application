import { InboxScreen } from "@/features/inbox/components/inbox-screen";
import { emptyInbox } from "@/features/inbox/defaults";
import { getChannelInbox, getDemoInbox } from "@/features/inbox/queries";
import { isHomologation } from "@/lib/env";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Instagram",
  description: "Mensagens diretas do Instagram da equipe, com a ficha de cada contato",
  path: "/instagram",
  noIndex: true,
});

export default async function InstagramPage() {
  const inbox = await getChannelInbox("instagram");
  /* Sem o canal conectado, o ambiente local e o de homologação mostram uma caixa de exemplo, que mora só na tela. */
  const demo = inbox === null && isHomologation() ? await getDemoInbox("instagram") : null;
  return <InboxScreen channel="instagram" title="Instagram" sample={inbox ?? demo ?? emptyInbox(new Date())} live={inbox !== null} demo={demo !== null} />;
}
