import { notFound } from "next/navigation";
import { getAiUsageData } from "@/features/ai/queries";
import { FlowEditorScreen } from "@/features/marketing/components/flow-editor-screen";
import { getFlowById } from "@/features/marketing/flow-queries";
import { createMetadata } from "@/lib/metadata";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: PageProps<"/marketing/fluxos/[id]">) {
  const { id } = await params;
  const found = UUID.test(id) ? await getFlowById(id) : null;

  return createMetadata({
    title: found ? found.flow.name : "Fluxo",
    description: "Construtor do fluxo de conversa, com os passos, as ligações, o simulador e a publicação",
    path: `/marketing/fluxos/${id}`,
    noIndex: true,
  });
}

// O construtor do fluxo, uma tela inteira: abrir uma linha da lista ou criar um fluxo novo chega aqui. O fluxo vem
// do banco desde 2026-12-06; um endereço que não é de um fluxo da equipe dá 404.
export default async function FlowPage({ params }: PageProps<"/marketing/fluxos/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [found, ai] = await Promise.all([getFlowById(id), getAiUsageData()]);
  if (!found) notFound();

  return <FlowEditorScreen flow={found.flow} flows={found.options} ai={ai} />;
}
