import { PageSkeleton } from "@/components/layout/page-skeleton";

/** O editor de projeto: o formulário à esquerda e a prévia do projeto à direita. */
export default function Loading() {
  return <PageSkeleton shape="editor" editor="project" label="Carregando o editor de projeto" />;
}
