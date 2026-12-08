import { PageSkeleton } from "@/components/layout/page-skeleton";

/** O editor do contrato: a ficha de um lado e o documento do outro. */
export default function Loading() {
  return <PageSkeleton shape="editor" editor="form" label="Carregando o editor do contrato" />;
}
