import { CatalogRoute } from "@/features/catalog/components/catalog-route";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Produtos",
  description: "Os produtos que você vende, com unidade, códigos, preço e estoque",
  path: "/produtos",
});

export default async function Page({ searchParams }: PageProps<"/produtos">) {
  return <CatalogRoute scope="product" searchParams={await searchParams} />;
}
