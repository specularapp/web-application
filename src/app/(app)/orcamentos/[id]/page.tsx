import { notFound } from "next/navigation";
import { getAiUsageData } from "@/features/ai/queries";
import { QuoteEditorScreen } from "@/features/quotes/components/quote-editor-screen";
import { getQuoteById } from "@/features/quotes/detail";
import { loadQuoteEditorData } from "@/features/quotes/queries";
import { createMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/orcamentos/[id]">) {
  const { id } = await params;
  const quote = await getQuoteById(id);

  return createMetadata({
    title: quote ? `Orçamento ${quote.number}` : "Orçamento",
    description: "Editor do orçamento, com os itens e o pagamento",
    path: `/orcamentos/${id}`,
    noIndex: true,
  });
}

/**
 * Um orçamento aberto é uma página própria (2026-12-07, a pedido: "o salvar no header, o link também, dentro de uma
 * subpágina igual temos em projeto"), no lugar da janela sobre a lista: o endereço segue o mesmo, para mandar o link
 * para a equipe e abrir direto. Orçamento inexistente cai em 404.
 */
export default async function QuotePage({ params }: PageProps<"/orcamentos/[id]">) {
  const { id } = await params;
  const [quote, data, ai] = await Promise.all([getQuoteById(id), loadQuoteEditorData(`/orcamentos/${id}`), getAiUsageData()]);
  if (!quote) notFound();

  return <QuoteEditorScreen {...data} quote={quote} ai={ai} />;
}
