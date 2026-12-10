import { CatalogRoute } from "@/features/catalog/components/catalog-route";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Novo produto",
  description: "Cadastro de um produto, com unidade, códigos e estoque",
  path: "/produtos/novo",
  noIndex: true,
});

// A mesma tela da lista, com a janela de cadastro já aberta: abrir pela lista só troca a URL, sem sair da tela.
export default async function Page({ searchParams }: PageProps<"/produtos/novo">) {
  return <CatalogRoute scope="product" searchParams={await searchParams} editing="new" />;
}
