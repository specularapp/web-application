import { CatalogRoute } from "@/features/catalog/components/catalog-route";
import { getCatalogItemById } from "@/features/catalog/queries";
import { createMetadata } from "@/lib/metadata";

/** O nome do item no título da aba: é a ficha dele que a página abre. */
export async function generateMetadata({ params }: PageProps<"/servicos/[id]">) {
  const { id } = await params;
  const item = await getCatalogItemById(id, `/servicos/${id}`);

  return createMetadata({
    title: item ? item.name : "Serviço",
    description: "Ficha do serviço, com preço, prazo e histórico de venda",
    path: `/servicos/${id}`,
    noIndex: true,
  });
}

// A mesma tela da lista, com a janela de edição já aberta no item do endereço, para a ficha ser compartilhada e aberta direto.
export default async function Page({ params, searchParams }: PageProps<"/servicos/[id]">) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  return <CatalogRoute scope="service" searchParams={search} editing={id} />;
}
