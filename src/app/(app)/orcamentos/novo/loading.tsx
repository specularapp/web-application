import { PageSkeleton } from "@/components/layout/page-skeleton";

/** O gerar orçamento: o formulário numa coluna no meio, como o criar projeto. */
export default function Loading() {
  return <PageSkeleton shape="editor" editor="project" label="Carregando o novo orçamento" />;
}
