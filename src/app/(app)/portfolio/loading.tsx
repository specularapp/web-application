import { PageSkeleton } from "@/components/layout/page-skeleton";

/** Portfólio: o título com o endereço público, a busca e a tabela dos projetos. */
export default function Loading() {
  return <PageSkeleton shape="table" columns={[16, 6, 6, 22, 5]} count={6} heading toolbar={{ search: true }} label="Carregando o portfólio" />;
}
