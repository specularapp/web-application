import { PageSkeleton } from "@/components/layout/page-skeleton";

/** O editor de automação: o quadro pontilhado com os passos. */
export default function Loading() {
  return <PageSkeleton shape="canvas" toolbar={false} label="Carregando a automação" />;
}
