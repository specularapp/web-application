import { getAiUsageData } from "@/features/ai/queries";
import { ChannelsSettings } from "@/features/channels/components/channels-settings";
import { getChannelsSettings } from "@/features/channels/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Canais",
  description: "WhatsApp e Instagram conectados pela Meta, para as automações receberem e mandarem mensagens",
  path: "/configuracoes/integracoes/canais",
  noIndex: true,
});

export default async function ChannelsPage() {
  const [data, ai] = await Promise.all([getChannelsSettings(), getAiUsageData()]);
  return <ChannelsSettings {...data} ai={ai} />;
}
