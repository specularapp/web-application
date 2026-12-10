import type { Route } from "next";
import { notFound, redirect } from "next/navigation";
import { scopePaths } from "@/features/catalog/list-options";
import { getCatalogItemById } from "@/features/catalog/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Item do catálogo",
  description: "A ficha do catálogo agora mora em produtos ou em serviços",
  path: "/catalogo",
  noIndex: true,
});

// O endereço antigo de uma ficha, guardado em histórico, notificação ou favorito, leva à tela do tipo do item.
export default async function Page({ params }: PageProps<"/catalogo/[id]">) {
  const { id } = await params;
  const item = await getCatalogItemById(id, `/catalogo/${id}`);
  if (!item) notFound();
  redirect(`${scopePaths[item.kind]}/${item.id}` as Route);
}
