import { PageSkeleton } from "@/components/layout/page-skeleton";

/** A ficha do contrato: as seções numa coluna no meio, como o orçamento. */
export default function Loading() {
  return <PageSkeleton shape="editor" editor="project" label="Carregando o contrato" />;
}
