import { PageSkeleton } from "@/components/layout/page-skeleton";

/** O editor de formulário: as partes à esquerda e a prévia do cliente à direita. */
export default function Loading() {
  return <PageSkeleton shape="editor" editor="form" label="Carregando o editor de formulário" />;
}
