import "server-only";
import { getCatalogOptions } from "@/features/catalog/queries";
import { getClientOptions } from "@/features/clients/queries";
import { cacheKey, cacheTtl, cached } from "@/lib/cache";
import { cacheTags } from "@/lib/cache/tags";
import { requireOrganization } from "@/features/organizations/context";
import { getIssuer } from "@/features/organizations/service";
import { listQuotes, nextQuoteNumber } from "./service";
import type { QuotesListPage, QuotesQuery } from "./list-options";

/**
 * O que o **editor** precisa, e só isso: a lista de clientes, o catálogo, quem emite, quem responde e o
 * próximo número. Sem a página da lista, que o editor deixou de mostrar atrás de si quando virou tela
 * (2026-09-16): carregá-la ali era uma consulta paga por nada.
 */
export async function loadQuoteEditorData(next = "/orcamentos") {
  const { supabase, organizationId, user } = await requireOrganization(next);

  const [issuer, nextNumber, clients, catalog, profile] = await Promise.all([
    getIssuer(supabase, organizationId),
    nextQuoteNumber(supabase, organizationId),
    getClientOptions(next),
    getCatalogOptions(next),
    supabase.from("profiles").select("full_name, email, avatar_url, headline").eq("id", user.id).maybeSingle(),
  ]);

  return {
    issuer,
    owner: {
      name: profile.data?.full_name || profile.data?.email || "Você",
      avatarUrl: profile.data?.avatar_url ?? null,
      email: profile.data?.email ?? undefined,
      role: profile.data?.headline?.trim() || undefined,
    },
    nextNumber,
    clients,
    catalog,
  };
}

/**
 * A página da lista de orçamentos, e só ela (2026-12-07): gerar e editar viraram páginas próprias, com o
 * `loadQuoteEditorData`, então a lista deixou de carregar os clientes, o catálogo e o próximo número à toa.
 */
export async function loadQuotesList(query: QuotesQuery, next = "/orcamentos"): Promise<QuotesListPage> {
  const { supabase, organizationId } = await requireOrganization(next);
  return cached(
    cacheKey(organizationId, "quotes:list", query.search, query.status, query.period, query.page, query.pageSize),
    { organizationId, tags: [cacheTags.quotes], ttl: cacheTtl.list },
    () => listQuotes(supabase, organizationId, query),
  );
}
