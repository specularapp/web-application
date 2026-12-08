import { getAiUsageData } from "@/features/ai/queries";
import { QuoteEditorScreen } from "@/features/quotes/components/quote-editor-screen";
import { loadQuoteEditorData } from "@/features/quotes/queries";
import { createMetadata } from "@/lib/metadata";
import { first } from "@/lib/utils/search-params";

export const metadata = createMetadata({
  title: "Novo orçamento",
  description: "Monte um orçamento personalizado e envie ao cliente",
  path: "/orcamentos/novo",
  noIndex: true,
});

/**
 * Gerar um orçamento em página própria (2026-12-07, a pedido: "igual ao criar novo projeto, sem o preview"), no lugar
 * da janela sobre a lista. `?item=` e `?cliente=` chegam do catálogo e da base de clientes e entram preenchidos.
 */
export default async function NewQuotePage({ searchParams }: PageProps<"/orcamentos/novo">) {
  const params = await searchParams;
  const prefill = { itemId: first(params.item) || undefined, clientId: first(params.cliente) || undefined };
  const [data, ai] = await Promise.all([loadQuoteEditorData("/orcamentos/novo"), getAiUsageData()]);

  return <QuoteEditorScreen {...data} prefill={prefill} ai={ai} />;
}
