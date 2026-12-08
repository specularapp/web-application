import { getAiUsageData } from "@/features/ai/queries";
import { NewContractScreen } from "@/features/contracts/components/new-contract-screen";
import { createMetadata } from "@/lib/metadata";
import { first } from "@/lib/utils/search-params";

export const metadata = createMetadata({
  title: "Novo contrato",
  description: "Gere um contrato a partir de um PDF, de um modelo pronto ou do zero",
  path: "/contratos/novo",
  noIndex: true,
});

/**
 * Criar um contrato em página própria (2026-12-07, a pedido), no lugar da janela sobre a lista. `?cliente=` chega do
 * leque da ficha do cliente: o rascunho nasce já ligado a ele, pelas três origens.
 */
export default async function NewContractPage({ searchParams }: PageProps<"/contratos/novo">) {
  const [params, ai] = await Promise.all([searchParams, getAiUsageData()]);
  return <NewContractScreen clientId={first(params.cliente) || undefined} ai={ai} />;
}
