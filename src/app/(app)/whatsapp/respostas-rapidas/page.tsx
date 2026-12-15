import { QuickRepliesBoard } from "@/features/whatsapp/components/quick-replies-board";
import { WhatsappScreen } from "@/features/whatsapp/components/whatsapp-screen";
import { starterQuickReplies } from "@/features/inbox/defaults";
import { getQuickReplies } from "@/features/inbox/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Respostas rápidas",
  description: "Os textos prontos da equipe para responder no WhatsApp e no Instagram com um atalho",
  path: "/whatsapp/respostas-rapidas",
  noIndex: true,
});

export default async function QuickRepliesPage() {
  const replies = await getQuickReplies("/whatsapp/respostas-rapidas");
  return (
    <WhatsappScreen title="Respostas rápidas">
      <QuickRepliesBoard replies={replies} suggestions={replies.length === 0 ? starterQuickReplies : []} />
    </WhatsappScreen>
  );
}
