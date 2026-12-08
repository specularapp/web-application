import { notFound } from "next/navigation";
import { getAiUsageData } from "@/features/ai/queries";
import { ContractViewScreen } from "@/features/contracts/components/contract-view-screen";
import { getContractById } from "@/features/contracts/queries";
import { createMetadata } from "@/lib/metadata";

/** O nome do contrato no título da aba: é a ficha dele que a página abre, e não "Contratos" outra vez. */
export async function generateMetadata({ params }: PageProps<"/contratos/[id]">) {
  const { id } = await params;
  const contract = await getContractById(id);

  return createMetadata({
    title: contract ? contract.title : "Contrato",
    description: "Ficha do contrato, com o documento, as partes e a linha do tempo da assinatura",
    path: `/contratos/${id}`,
    noIndex: true,
  });
}

/**
 * A ficha do contrato em página própria (2026-12-07, a pedido: "mude a visualização do contrato pro mesmo padrão que
 * temos em orçamento"), no lugar da janela sobre a lista: o endereço segue o mesmo, para compartilhar e abrir direto.
 */
export default async function ContractPage({ params }: PageProps<"/contratos/[id]">) {
  const { id } = await params;
  const [contract, ai] = await Promise.all([getContractById(id, `/contratos/${id}`), getAiUsageData()]);
  if (!contract) notFound();

  return <ContractViewScreen contract={contract} ai={ai} />;
}
