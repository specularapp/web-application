"use client";

import { Button } from "../button";
import { EmptyState } from "../empty-state";
import { CalendarBlankIcon, FileIcon, FunnelSimpleIcon, MagnifyingGlassIcon, TagIcon, TrayIcon, UserIcon, XIcon, type Icon } from "../icon";
import { useListState, type ListState } from "../list-state";

/* Os glifos de apoio que completam a arte depois da busca e dos filtros da tela. */
const SUPPORT: Icon[] = [CalendarBlankIcon, FileIcon, TagIcon, UserIcon];

function texts(list: ListState | null) {
  const where = list?.page ? ` em ${list.page.name}` : "";
  const filters = list?.filterCount ?? 0;
  if (list?.term) {
    const withFilters = filters ? ` com ${filters} ${filters === 1 ? "filtro" : "filtros"}` : "";
    return {
      title: "Nenhum resultado",
      description: (
        <>
          A busca por <strong>“{list.term}”</strong>
          {withFilters} não trouxe resultado{where}. Confira a grafia ou limpe a busca.
        </>
      ),
    };
  }
  if (filters) {
    return {
      title: "Nenhum resultado",
      description:
        filters === 1
          ? `Nada${where} bate com o filtro aplicado. Ajuste ou limpe o filtro para ver mais.`
          : `Nada${where} bate com os ${filters} filtros aplicados. Ajuste ou limpe os filtros para ver mais.`,
    };
  }
  return { title: "Nada por aqui", description: `Quando houver registros${where}, eles aparecem aqui.` };
}

/**
 * O vazio da tabela que não recebeu um próprio, no desenho do refact do FAST ERP (2026-12-06, a pedido): na tabela
 * da página, a arte inteira com o glifo da página no meio e, em volta, a busca e os filtros da tela; o texto diz o
 * que foi buscado e quantos filtros cortaram a lista, e os botões limpam ou criam o primeiro. Na tabela de apoio
 * (dentro de janela, ficha, bloco), a versão curta, sem a arte e sem ler a barra da página.
 */
export function TableEmpty({ page }: { page: boolean }) {
  const list = useListState();
  const own = page ? list : null;
  const { title, description } = texts(own);

  if (!page) return <EmptyState size="sm" icon={TrayIcon} title={title} description={description} />;

  const narrowed = Boolean(own?.term) || (own?.filterCount ?? 0) > 0;
  const clearLabel = !own?.term ? (own?.filterCount === 1 ? "Limpar filtro" : "Limpar filtros") : own.filterCount ? "Limpar tudo" : "Limpar busca";
  const satellites = [MagnifyingGlassIcon, ...(own?.filterIcons ?? [FunnelSimpleIcon]), ...SUPPORT];

  return (
    <EmptyState icon={own?.page?.icon ?? TrayIcon} title={title} description={description} satellites={satellites}>
      {own && narrowed && (
        <Button variant="secondary" size="sm" radius="md" iconStart={<XIcon />} onClick={own.clear}>
          {clearLabel}
        </Button>
      )}
      {own?.action}
    </EmptyState>
  );
}
