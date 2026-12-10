import { CatalogRoute } from "@/features/catalog/components/catalog-route";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Novo serviço",
  description: "Cadastro de um serviço, com cobrança, prazo e revisões",
  path: "/servicos/novo",
  noIndex: true,
});

// A mesma tela da lista, com a janela de cadastro já aberta: abrir pela lista só troca a URL, sem sair da tela.
export default async function Page({ searchParams }: PageProps<"/servicos/novo">) {
  return <CatalogRoute scope="service" searchParams={await searchParams} editing="new" />;
}
