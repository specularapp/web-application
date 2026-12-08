import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Uma aprovação: a identidade e as versões numa coluna no meio, como o editor de projeto. */
export default function Loading() {
  return <PageSkeleton shape="editor" editor="project" label="Carregando a aprovação" />;
}
