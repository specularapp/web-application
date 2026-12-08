import { PageSkeleton } from "@/components/layout/page-skeleton";

/** A visualização do formulário: os dados no painel à esquerda e o formulário dentro do aparelho. */
export default function Loading() {
  return <PageSkeleton shape="editor" editor="form" label="Carregando o formulário" />;
}
