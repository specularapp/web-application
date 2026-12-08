import { PageSkeleton } from "@/components/layout/page-skeleton";

/** O construtor do formulário: a faixa das etapas, o painel à esquerda e o formulário dentro do aparelho. */
export default function Loading() {
  return <PageSkeleton shape="editor" editor="form" label="Carregando o construtor do formulário" />;
}
