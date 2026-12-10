import { CatalogRoute } from "@/features/catalog/components/catalog-route";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Serviços",
  description: "Os serviços que você vende, com cobrança, prazo e revisões",
  path: "/servicos",
});

export default async function Page({ searchParams }: PageProps<"/servicos">) {
  return <CatalogRoute scope="service" searchParams={await searchParams} />;
}
