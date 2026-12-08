import { PageSkeleton } from "@/components/layout/page-skeleton";

/** A criação de aprovação: a ficha numa coluna no meio, como o editor de projeto. */
export default function Loading() {
  return <PageSkeleton shape="editor" editor="project" label="Carregando a nova aprovação" />;
}
