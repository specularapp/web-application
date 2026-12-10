import { redirect } from "next/navigation";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Novo produto",
  description: "O cadastro do catálogo virou o de produtos e o de serviços",
  path: "/catalogo/novo",
  noIndex: true,
});

export default function Page() {
  redirect("/produtos/novo");
}
