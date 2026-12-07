import { getAiUsageData } from "@/features/ai/queries";
import { ChannelsSettings, type OAuthOutcome } from "@/features/channels/components/channels-settings";
import { getChannelsSettings } from "@/features/channels/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Canais",
  description: "WhatsApp, Instagram e Messenger conectados pela Meta, para a caixa de entrada e as automações",
  path: "/configuracoes/integracoes/canais",
  noIndex: true,
});

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : null);

export default async function ChannelsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [data, ai, params] = await Promise.all([getChannelsSettings(), getAiUsageData(), searchParams]);
  const status = one(params.meta);
  const channel = one(params.canal);
  const outcome: OAuthOutcome | null =
    status === "conectado" || status === "erro"
      ? { status, channel: channel === "whatsapp" || channel === "instagram" || channel === "messenger" ? channel : null, reason: one(params.motivo)?.slice(0, 240) ?? null }
      : null;
  return <ChannelsSettings {...data} outcome={outcome} ai={ai} />;
}
