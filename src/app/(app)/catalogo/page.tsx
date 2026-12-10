import { redirect } from "next/navigation";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Produtos",
  description: "O catálogo virou duas telas: produtos e serviços",
  path: "/catalogo",
  noIndex: true,
});

// O catálogo virou duas telas em 2026-12-10, produtos e serviços. O endereço antigo segue abrindo, nos produtos.
export default function Page() {
  redirect("/produtos");
}
