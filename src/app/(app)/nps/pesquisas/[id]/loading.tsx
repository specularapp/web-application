import { PageSkeleton } from "@/components/layout/page-skeleton";

/** O construtor da pesquisa: a faixa das etapas, o painel à esquerda e a pesquisa dentro do aparelho. */
export default function Loading() {
  return <PageSkeleton shape="editor" editor="form" label="Carregando o construtor da pesquisa" />;
}
