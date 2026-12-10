import { cookies } from "next/headers";
import type { Route } from "next";
import { notFound, redirect } from "next/navigation";
import { getAiUsageData } from "@/features/ai/queries";
import { first } from "@/lib/utils/search-params";
import { CATALOG_GRID_COOKIE, CATALOG_VIEW_COOKIE, defaultPageSize, parseCatalogGridSize, parseCatalogQuery, parseCatalogView } from "../list";
import { scopeKindFilter, scopePaths, type CatalogScope } from "../list-options";
import { getCatalogItemById, getCatalogPage } from "../queries";
import { CatalogScreen } from "./catalog-screen";

export type CatalogRouteProps = {
  scope: CatalogScope;
  searchParams: Record<string, string | string[] | undefined>;
  /** A ficha que a URL pede aberta: o id do item, `"new"` para criar, nada para só listar. */
  editing?: string;
};

/**
 * A tela de produtos ou de serviços inteira a partir da URL (2026-12-10), para as seis rotas (`/produtos`, `/servicos`,
 * o `novo` e o `[id]` de cada um) só dizerem qual tipo e qual ficha. O tipo vem da rota, e não do parâmetro: a lista é
 * presa nele. Um id que é do outro tipo vai para a tela certa, em vez de abrir a ficha na lista errada.
 */
export async function CatalogRoute({ scope, searchParams, editing }: CatalogRouteProps) {
  const cookieStore = await cookies();
  const view = parseCatalogView(cookieStore.get(CATALOG_VIEW_COOKIE)?.value);
  const gridSize = parseCatalogGridSize(cookieStore.get(CATALOG_GRID_COOKIE)?.value);
  const path = scopePaths[scope];
  const query = parseCatalogQuery(
    {
      busca: first(searchParams.busca),
      tipo: scopeKindFilter[scope],
      categoria: first(searchParams.categoria),
      situacao: first(searchParams.situacao),
      pagina: first(searchParams.pagina),
      porPagina: first(searchParams.porPagina),
    },
    defaultPageSize(view, gridSize),
  );

  const [item, page, ai] = await Promise.all([
    editing && editing !== "new" ? getCatalogItemById(editing, `${path}/${editing}`) : null,
    getCatalogPage(query, path),
    getAiUsageData(),
  ]);

  if (editing && editing !== "new") {
    if (!item) notFound();
    if (item.kind !== scope) redirect(`${scopePaths[item.kind]}/${item.id}` as Route);
  }

  return <CatalogScreen scope={scope} page={page} query={query} ai={ai} view={view} editing={editing === "new" ? "new" : (item ?? undefined)} />;
}
