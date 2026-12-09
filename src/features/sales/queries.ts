import "server-only";
import { cacheKey, cacheTtl, cached } from "@/lib/cache";
import { cacheTags } from "@/lib/cache/tags";
import { requireOrganization } from "@/features/organizations/context";
import { getSalesLookups, listSalesInvoices, listSalesOrders } from "./service";
import type { DocumentKindId, DocumentsData } from "./types";

/**
 * O que a prancha de pedidos ou de notas precisa de uma vez: os documentos com tudo que a ficha mostra e as bases
 * das janelas. A lista vem inteira (com teto) porque a situação do pedido sai das linhas e é por ela que a tela
 * filtra; o cache da venda segura a repetição, e toda escrita da venda, do catálogo ou do financeiro o derruba.
 */
export async function loadDocumentsData(kind: DocumentKindId): Promise<DocumentsData> {
  const { supabase, organizationId } = await requireOrganization(kind === "pedidos" ? "/pedidos" : "/notas-fiscais");

  const [documents, lookups] = await Promise.all([
    cached(cacheKey(organizationId, `sales:${kind}`), { organizationId, tags: [cacheTags.sales], ttl: cacheTtl.list }, () =>
      kind === "pedidos" ? listSalesOrders(supabase, organizationId) : listSalesInvoices(supabase, organizationId),
    ),
    cached(cacheKey(organizationId, "sales:lookups"), { organizationId, tags: [cacheTags.sales], ttl: cacheTtl.list }, () => getSalesLookups(supabase, organizationId)),
  ]);

  return { now: new Date().toISOString(), documents, lookups };
}
