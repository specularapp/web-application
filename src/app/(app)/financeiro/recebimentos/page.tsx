import { ReceiptsScreen } from "@/features/finance/components/accounts-screen";
import { loadReceiptsScreenData } from "@/features/finance/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Recebimentos",
  description: "O que entrou de cada cliente e a conta corrente de quem deve",
  path: "/financeiro/recebimentos",
  noIndex: true,
});

export default async function ReceiptsPage({ searchParams }: PageProps<"/financeiro/recebimentos">) {
  const [data, params] = await Promise.all([loadReceiptsScreenData(), searchParams]);
  const client = typeof params.cliente === "string" && /^[0-9a-f-]{36}$/.test(params.cliente) ? params.cliente : null;
  return <ReceiptsScreen data={data} initialClientId={client} />;
}
