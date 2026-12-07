import { PageSkeleton } from "@/components/layout/page-skeleton";

/** O convite: a caixa com a equipe e o aceite. */
export default function Loading() {
  return <PageSkeleton shape="sections" count={1} toolbar={false} label="Carregando o convite" />;
}
