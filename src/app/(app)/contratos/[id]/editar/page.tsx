import { notFound, redirect } from "next/navigation";
import { getAiUsageData } from "@/features/ai/queries";
import { ContractEditorScreen } from "@/features/contracts/components/contract-editor-screen";
import { getContractById, getContractLookupsData } from "@/features/contracts/queries";
import { hasAi } from "@/lib/env";
import { createMetadata } from "@/lib/metadata";
import { first } from "@/lib/utils/search-params";

export async function generateMetadata({ params }: PageProps<"/contratos/[id]/editar">) {
  const { id } = await params;
  const contract = await getContractById(id, `/contratos/${id}/editar`);

  return createMetadata({
    title: contract ? `Editar ${contract.title}` : "Editar contrato",
    description: "Editor do contrato, com o documento, as partes e os campos de assinatura",
    path: `/contratos/${id}/editar`,
    noIndex: true,
  });
}

/**
 * O editor do rascunho em página própria (2026-12-07, a pedido), no lugar da janela sobre a lista. Só rascunho se
 * edita, porque documento enviado não muda por baixo de quem vai assinar; o resto cai na ficha.
 */
export default async function EditContractPage({ params, searchParams }: PageProps<"/contratos/[id]/editar">) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const next = `/contratos/${id}/editar`;

  const [contract, lookups, ai] = await Promise.all([getContractById(id, next), getContractLookupsData(next), getAiUsageData()]);
  if (!contract) notFound();
  if (contract.status !== "draft") redirect(`/contratos/${id}`);

  /* `?novo=1` vem da escolha de origem: o rascunho acabou de nascer, então a ação principal é Criar, e não Salvar. */
  return <ContractEditorScreen contract={contract} lookups={lookups} aiAvailable={hasAi()} ai={ai} isNew={first(search.novo) === "1"} />;
}
