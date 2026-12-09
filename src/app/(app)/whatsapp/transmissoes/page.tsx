import { BroadcastsBoard } from "@/features/whatsapp/components/broadcasts-board";
import { WhatsappScreen } from "@/features/whatsapp/components/whatsapp-screen";
import { loadWhatsappData } from "@/features/whatsapp/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({ title: "Transmissões do WhatsApp", description: "Um modelo aprovado para um segmento, com o andamento de cada envio", path: "/whatsapp/transmissoes", noIndex: true });

const uuid = /^[0-9a-f-]{36}$/;
const pick = (value: string | string[] | undefined) => (typeof value === "string" && uuid.test(value) ? value : undefined);

/** `?nova=1`, com `modelo` e `segmento` quando quem chama já sabe: a janela de nova transmissão abre preenchida. */
const draftOf = (params: Record<string, string | string[] | undefined>) => (params.nova === "1" ? { templateId: pick(params.modelo), segmentId: pick(params.segmento) } : null);

export default async function WhatsappBroadcastsPage({ searchParams }: PageProps<"/whatsapp/transmissoes">) {
  const [data, params] = await Promise.all([loadWhatsappData("/whatsapp/transmissoes"), searchParams]);
  return (
    <WhatsappScreen title="Transmissões do WhatsApp">
      <BroadcastsBoard data={data} draft={draftOf(params)} />
    </WhatsappScreen>
  );
}
