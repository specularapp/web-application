import "server-only";
import { dbMessage } from "@/lib/db/message";
import { format } from "date-fns";
import type { SupabaseClient } from "@supabase/supabase-js";
import { emitWebhookEvent } from "@/features/integrations/service";
import { getIssuer } from "@/features/organizations/service";
import { shareCredentials, shareToken, shareTokenHash } from "@/lib/security/share-token";
import { houseDay } from "@/lib/utils/day";
import { logRecordEvent } from "@/features/records/history";
import type { Database } from "@/types/database";
import type { QuotesListPage, QuotesQuery } from "./list-options";
import type { ConversationQuote } from "./conversation";
import type { QuoteFormInput } from "./schemas";
import type { LatestQuote, Quote, QuoteIssuer, QuoteLayout, QuoteLine, QuotePerson, QuoteSeller, QuoteStatus, QuotesSummary } from "./summary";
import { quoteTotals } from "./totals";

/** A regra de orçamentos contra o banco, na mesma forma dos outros domínios. */
export type QuotesClient = SupabaseClient<Database>;

export type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: string };

const SAVE_FAILED = "Não foi possível salvar o orçamento. Tente de novo em instantes.";

const columns = `
  id, reference, title, status, client_id, client_name, client_company, client_email, client_phone,
  client_city, client_avatar_url, owner_id, layout, discount_kind, discount_value, installments, payment_methods,
  cash_discount, notes, issued_at, valid_until, sent_at, viewed_at, responded_at, share_token_version,
  created_at, updated_at,
  quote_lines(id, catalog_item_id, name, description, quantity, unit_price, unit, courtesy, position, catalog_items(image_url))
`;

type LineRow = {
  id: string;
  catalog_item_id: string | null;
  /* A foto vem do item do catálogo, pelo vínculo da linha: a linha guarda nome e preço do dia, mas a foto do
     produto é a que o catálogo tem agora. */
  catalog_items: { image_url: string | null } | null;
  name: string;
  description: string;
  quantity: number | string;
  unit_price: number;
  unit: Database["public"]["Enums"]["catalog_unit"];
  courtesy: Database["public"]["Enums"]["quote_courtesy"];
  position: number;
};

type Row = {
  id: string;
  reference: string;
  title: string;
  status: QuoteStatus;
  client_id: string | null;
  client_name: string;
  client_company: string | null;
  client_email: string | null;
  client_phone: string | null;
  client_city: string | null;
  client_avatar_url: string | null;
  owner_id: string | null;
  layout: QuoteLayout;
  discount_kind: "percent" | "amount" | null;
  discount_value: number | null;
  installments: number;
  payment_methods: Database["public"]["Enums"]["payment_method"][];
  cash_discount: number;
  notes: string;
  issued_at: string;
  valid_until: string | null;
  sent_at: string | null;
  viewed_at: string | null;
  responded_at: string | null;
  share_token_version: number;
  created_at: string;
  updated_at: string;
  quote_lines: LineRow[];
};

const NOBODY: QuotePerson = { name: "Equipe", avatarUrl: null };

const toLine = (line: LineRow): QuoteLine => ({
  id: line.id,
  catalogItemId: line.catalog_item_id,
  imageUrl: line.catalog_items?.image_url ?? null,
  name: line.name,
  description: line.description,
  quantity: Number(line.quantity),
  unitPrice: line.unit_price,
  unit: line.unit,
  courtesy: line.courtesy,
});

function toQuote(row: Row, owner: QuoteSeller, issuer: QuoteIssuer): Quote {
  return {
    id: row.id,
    number: row.reference,
    title: row.title,
    status: row.status,
    clientId: row.client_id,
    client: {
      name: row.client_name,
      avatarUrl: row.client_avatar_url,
      company: row.client_company ?? undefined,
      email: row.client_email ?? undefined,
      phone: row.client_phone ?? undefined,
      city: row.client_city ?? undefined,
    },
    owner,
    issuer,
    lines: [...row.quote_lines].sort((a, b) => a.position - b.position).map(toLine),
    layout: row.layout,
    discount: row.discount_kind && row.discount_value !== null ? { kind: row.discount_kind, value: row.discount_value } : null,
    installments: row.installments,
    paymentMethods: row.payment_methods,
    cashDiscount: row.cash_discount,
    notes: row.notes,
    issuedAt: row.issued_at,
    validUntil: row.valid_until,
    sentAt: row.sent_at,
    viewedAt: row.viewed_at,
    respondedAt: row.responded_at,
    // O token não é guardado: sai do segredo do servidor mais o id e a versão da linha.
    shareToken: shareToken("quote", row.id, row.share_token_version),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function peopleFor(client: QuotesClient, ids: (string | null)[]) {
  const people = new Map<string, QuoteSeller>();
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return people;

  const { data } = await client.from("profiles").select("id, full_name, email, avatar_url, headline").in("id", unique);
  for (const row of data ?? []) {
    people.set(row.id, {
      name: row.full_name || row.email || "Equipe",
      avatarUrl: row.avatar_url,
      email: row.email ?? undefined,
      role: row.headline?.trim() || undefined,
    });
  }
  return people;
}

/**
 * A validade vencida não é gravada: ela é lida na hora, porque um orçamento vence sozinho e depender de
 * alguém rodar uma rotina faria a etiqueta mentir no dia seguinte ao vencimento.
 */
function readStatus(row: Row): QuoteStatus {
  if (row.status === "sent" || row.status === "viewed") {
    if (row.valid_until && row.valid_until < houseDay()) return "expired";
  }
  return row.status;
}

export async function listQuotes(
  client: QuotesClient,
  organizationId: string,
  query: QuotesQuery,
): Promise<QuotesListPage> {
  let builder = client.from("quotes").select(columns, { count: "exact" }).eq("organization_id", organizationId);
  const today = houseDay();

  if (query.search) {
    const term = query.search.replace(/[%,()]/g, " ").trim();
    builder = builder.or(
      [`title.ilike.%${term}%`, `reference.ilike.%${term}%`, `client_name.ilike.%${term}%`, `client_company.ilike.%${term}%`].join(","),
    );
  }
  /* "Vencido" não existe na coluna: é "sent"/"viewed" com validade passada, a mesma régua de `readStatus` e
     das contagens abaixo. Filtrar por "sent" ou "viewed" precisa excluir quem já virou vencido, senão o
     filtro e a etiqueta desenhada na linha se contradizem. */
  if (query.status === "expired") {
    builder = builder.in("status", ["sent", "viewed"]).not("valid_until", "is", null).lt("valid_until", today);
  } else if (query.status === "sent" || query.status === "viewed") {
    builder = builder.eq("status", query.status).or(`valid_until.is.null,valid_until.gte.${today}`);
  } else if (query.status !== "todos") {
    builder = builder.eq("status", query.status);
  }
  if (query.period !== "sempre") {
    const since = new Date();
    since.setDate(since.getDate() - Number(query.period));
    builder = builder.gte("issued_at", format(since, "yyyy-MM-dd"));
  }

  const start = (query.page - 1) * query.pageSize;
  const [page, issuer, all] = await Promise.all([
    builder.order("issued_at", { ascending: false }).range(start, start + query.pageSize - 1),
    getIssuer(client, organizationId),
    client.from("quotes").select("status, valid_until").eq("organization_id", organizationId),
  ]);

  const rows = (page.data ?? []) as unknown as Row[];
  const people = await peopleFor(client, rows.map((row) => row.owner_id));

  /* As contagens saem da base inteira, e não da página, para o menu de filtros dizer quanto há em cada
     situação em vez de quanto há na tela. O vencido é lido aqui pela mesma régua da listagem. */
  const counts: Record<QuoteStatus, number> = { draft: 0, sent: 0, viewed: 0, approved: 0, declined: 0, expired: 0 };
  for (const row of all.data ?? []) {
    const expired = (row.status === "sent" || row.status === "viewed") && row.valid_until !== null && row.valid_until < today;
    counts[expired ? "expired" : (row.status as QuoteStatus)] += 1;
  }

  return {
    items: rows.map((row) => ({
      ...toQuote(row, (row.owner_id && people.get(row.owner_id)) || NOBODY, issuer),
      status: readStatus(row),
    })),
    total: page.count ?? rows.length,
    counts,
  };
}

/**
 * O próximo identificador, só para o editor mostrar antes de salvar: quem o gera de verdade é o gatilho do
 * banco, na hora da inserção, porque contador em memória repetiria número com duas pessoas criando junto.
 */
export async function nextQuoteNumber(client: QuotesClient, organizationId: string) {
  const year = new Date().getFullYear();
  const { data } = await client
    .from("quotes")
    .select("reference")
    .eq("organization_id", organizationId)
    .like("reference", `ORC-${year}-%`)
    .order("reference", { ascending: false })
    .limit(1)
    .maybeSingle();

  const last = Number(data?.reference.split("-").at(-1) ?? 0);
  return `ORC-${year}-${String(last + 1).padStart(4, "0")}`;
}

export async function getQuote(client: QuotesClient, organizationId: string, id: string): Promise<Quote | null> {
  const { data } = await client
    .from("quotes")
    .select(columns)
    .eq("organization_id", organizationId)
    .eq("id", id)
    .maybeSingle();

  if (!data) return null;

  const row = data as unknown as Row;
  const [people, issuer] = await Promise.all([peopleFor(client, [row.owner_id]), getIssuer(client, organizationId)]);
  return { ...toQuote(row, (row.owner_id && people.get(row.owner_id)) || NOBODY, issuer), status: readStatus(row) };
}

/** O orçamento como o cartão de uma conversa o mostra, com o total já somado. */
export function conversationQuoteOf(quote: Quote, conversationId: string | null): ConversationQuote {
  return {
    id: quote.id,
    number: quote.number,
    title: quote.title,
    status: quote.status,
    clientName: quote.client.company ?? quote.client.name,
    total: quoteTotals(quote).total,
    items: quote.lines.length,
    products: quote.lines.map((line) => ({ name: line.name, quantity: line.quantity, unitPrice: line.unitPrice })),
    validUntil: quote.validUntil,
    shareToken: quote.shareToken,
    conversationId,
    createdAt: quote.createdAt,
  };
}

/** Os orçamentos da equipe que foram gerados de dentro de uma conversa, na ordem em que nasceram. */
export async function listConversationQuotes(client: QuotesClient, organizationId: string): Promise<ConversationQuote[]> {
  const { data } = await client
    .from("quotes")
    .select("id, reference, title, status, valid_until, share_token_version, client_name, client_company, created_at, conversation_id, discount_kind, discount_value, installments, cash_discount, quote_lines(name, quantity, unit_price, courtesy, position)")
    .eq("organization_id", organizationId)
    .not("conversation_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(500);

  return (data ?? []).map((row) => {
    const lines = row.quote_lines.map((line) => ({ quantity: Number(line.quantity), unitPrice: line.unit_price, courtesy: line.courtesy }));
    const discount = row.discount_kind && row.discount_value !== null ? { kind: row.discount_kind, value: row.discount_value } : null;
    const expired = (row.status === "sent" || row.status === "viewed") && row.valid_until !== null && row.valid_until < houseDay();
    return {
      id: row.id,
      number: row.reference,
      title: row.title,
      status: expired ? "expired" : row.status,
      clientName: row.client_company ?? row.client_name,
      total: quoteTotals({ lines, discount, installments: row.installments, cashDiscount: row.cash_discount }).total,
      items: lines.length,
      products: row.quote_lines.toSorted((a, b) => a.position - b.position).map((line) => ({ name: line.name, quantity: Number(line.quantity), unitPrice: line.unit_price })),
      validUntil: row.valid_until,
      shareToken: shareToken("quote", row.id, row.share_token_version),
      conversationId: row.conversation_id ?? null,
      createdAt: row.created_at,
    };
  });
}

/** O bloco do painel: o último orçamento que a pessoa criou, com os totais já somados. */
export async function getQuotesSummary(
  client: QuotesClient,
  organizationId: string,
  userId: string,
): Promise<QuotesSummary> {
  const { data } = await client
    .from("quotes")
    .select(columns)
    .eq("organization_id", organizationId)
    .eq("owner_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) return { latest: null };

  const row = data as unknown as Row;
  const [people, issuer] = await Promise.all([peopleFor(client, [row.owner_id]), getIssuer(client, organizationId)]);
  const quote = toQuote(row, (row.owner_id && people.get(row.owner_id)) || NOBODY, issuer);

  const latest: LatestQuote = {
    id: quote.id,
    number: quote.number,
    title: quote.title,
    client: { name: quote.client.name, avatarUrl: quote.client.avatarUrl },
    owner: quote.owner,
    amount: quoteTotals(quote).total,
    installments: quote.installments,
    items: quote.lines.length,
    status: readStatus(row),
    sentAt: quote.sentAt,
    validUntil: quote.validUntil,
    description: quote.lines.map((line) => line.name).join(", "),
  };

  return { latest };
}

/**
 * Salva o orçamento, criando ou editando: é o mesmo formulário. As linhas são reescritas por inteiro, e não
 * casadas uma a uma, porque o editor reordena, apaga e acrescenta na mesma edição, e casar id a id trocaria
 * uma escrita por três com o mesmo resultado.
 */
export async function saveQuote(
  client: QuotesClient,
  organizationId: string,
  userId: string,
  input: QuoteFormInput,
): Promise<ServiceResult<{ id: string; status: QuoteStatus }>> {
  const { data: contact } = await client
    .from("clients")
    .select("id, name, company, email, phone, city, avatar_url")
    .eq("organization_id", organizationId)
    .eq("id", input.clientId)
    .maybeSingle();

  if (!contact) return { ok: false, error: "Esse cliente não está mais na base." };

  const sending = input.intent === "send";
  const values = {
    organization_id: organizationId,
    title: input.title,
    client_id: contact.id,
    client_name: contact.name,
    client_company: contact.company,
    client_email: contact.email,
    client_phone: contact.phone,
    client_city: contact.city,
    client_avatar_url: contact.avatar_url,
    owner_id: userId,
    ...(input.layout && { layout: input.layout }),
    discount_kind: input.discount?.kind ?? null,
    discount_value: input.discount?.value ?? null,
    installments: input.installments,
    payment_methods: input.paymentMethods,
    cash_discount: input.cashDiscount,
    notes: input.notes,
    issued_at: input.issuedAt,
    valid_until: input.validUntil,
  };

  let id = input.id ?? null;
  let previousLines: Omit<LineRow, "catalog_items">[] = [];

  if (id) {
    const { data, error } = await client
      .from("quote_lines")
      .select("id, catalog_item_id, name, description, quantity, unit_price, unit, courtesy, position")
      .eq("quote_id", id)
      .eq("organization_id", organizationId);
    if (error) return { ok: false, error: SAVE_FAILED };
    previousLines = data ?? [];
  }

  if (id) {
    const { data, error } = await client
      .from("quotes")
      .update({
        ...values,
        status: sending ? "sent" : undefined,
        sent_at: sending ? new Date().toISOString() : undefined,
      })
      .eq("id", id)
      .eq("organization_id", organizationId)
      .select("id")
      .maybeSingle();

    if (error || !data) return { ok: false, error: dbMessage(error, "Esse orçamento não existe mais.") };
  } else {
    /* O id nasce aqui, e não no banco, porque o resumo do token é derivado dele: gerar a linha primeiro
       obrigaria a uma segunda escrita só para gravar o resumo. */
    id = crypto.randomUUID();
    const { hash } = shareCredentials("quote", id);

    const { error } = await client.from("quotes").insert({
      ...values,
      id,
      status: sending ? "sent" : "draft",
      sent_at: sending ? new Date().toISOString() : null,
      share_token_hash: hash,
      /* Só entra quando veio de uma conversa: o resto dos orçamentos não depende desta coluna. */
      ...(input.conversationId ? { conversation_id: input.conversationId } : {}),
    });

    if (error) return { ok: false, error: dbMessage(error, SAVE_FAILED) };
  }

  const { error: deleteError } = await client.from("quote_lines").delete().eq("quote_id", id).eq("organization_id", organizationId);
  if (deleteError) {
    if (!input.id) await client.from("quotes").delete().eq("id", id).eq("organization_id", organizationId);
    return { ok: false, error: SAVE_FAILED };
  }

  const { error: linesError } = await client.from("quote_lines").insert(
    input.lines.map((line, position) => ({
      organization_id: organizationId,
      quote_id: id,
      catalog_item_id: line.catalogItemId,
      name: line.name,
      description: line.description,
      quantity: line.quantity,
      unit_price: line.unitPrice,
      unit: line.unit,
      courtesy: line.courtesy,
      position,
    })),
  );

  if (linesError) {
    if (input.id && previousLines.length > 0) {
      await client.from("quote_lines").insert(
        previousLines.map((line) => ({
          organization_id: organizationId,
          quote_id: id,
          catalog_item_id: line.catalog_item_id,
          name: line.name,
          description: line.description,
          quantity: Number(line.quantity),
          unit_price: line.unit_price,
          unit: line.unit,
          courtesy: line.courtesy,
          position: line.position,
        })),
      );
    } else if (!input.id) {
      await client.from("quotes").delete().eq("id", id).eq("organization_id", organizationId);
    }
    return { ok: false, error: linesError.message || SAVE_FAILED };
  }

  await logRecordEvent(client, organizationId, {
    recordType: "quote",
    recordId: id,
    action: input.id ? "updated" : "created",
    summary: input.id ? (sending ? "Salvou e enviou ao cliente" : "Editou o orçamento") : "Criou o orçamento",
  });

  return { ok: true, data: { id, status: sending ? "sent" : "draft" } };
}

export async function deleteQuotes(
  client: QuotesClient,
  organizationId: string,
  ids: string[],
): Promise<ServiceResult<{ deleted: number }>> {
  const { data, error } = await client
    .from("quotes")
    .delete()
    .eq("organization_id", organizationId)
    .in("id", ids)
    .select("id");

  if (error) return { ok: false, error: dbMessage(error, "Não foi possível concluir a operação. Tente de novo em instantes.") };

  /* O histórico sobrevive ao documento: apagar um orçamento não pode apagar quem o apagou. */
  for (const row of data ?? []) {
    await logRecordEvent(client, organizationId, { recordType: "quote", recordId: row.id, action: "deleted", summary: "Excluiu o orçamento" });
  }

  return { ok: true, data: { deleted: data?.length ?? 0 } };
}

/** Revoga o link público sem apagar o orçamento: o token anterior deixa de bater com o resumo gravado. */
export async function rotateQuoteToken(
  client: QuotesClient,
  organizationId: string,
  id: string,
): Promise<ServiceResult<{ token: string }>> {
  const { data } = await client
    .from("quotes")
    .select("share_token_version")
    .eq("organization_id", organizationId)
    .eq("id", id)
    .maybeSingle();

  if (!data) return { ok: false, error: "Orçamento não encontrado." };

  const version = data.share_token_version + 1;
  const { token, hash } = shareCredentials("quote", id, version);
  const { error } = await client
    .from("quotes")
    .update({ share_token_hash: hash, share_token_version: version })
    .eq("organization_id", organizationId)
    .eq("id", id);

  if (error) return { ok: false, error: dbMessage(error, "Não foi possível concluir a operação. Tente de novo em instantes.") };
  return { ok: true, data: { token } };
}

/**
 * O orçamento por trás de um link público. Roda com a chave secreta, pela função do banco, porque `anon`
 * não tem leitura em tabela nenhuma: o que a página pública recebe é o que a função devolve, e nada além.
 */
export async function getQuoteByToken(
  admin: QuotesClient,
  token: string,
): Promise<{ quote: Quote; issuer: QuoteIssuer; organizationId: string } | null> {
  const { data } = await admin.rpc("quote_by_token", { p_token_hash: shareTokenHash(token) });
  if (!data) return null;

  const payload = data as unknown as {
    quote: Omit<Row, "quote_lines"> & { organization_id: string };
    issuer: QuoteIssuer;
    owner: QuoteSeller;
    lines: LineRow[];
  };
  const row = { ...payload.quote, quote_lines: payload.lines } as Row;
  /* O banner e a logo horizontal da equipe não vêm na função do link: são lidos à parte, para o topo do documento
     levar a identidade dela (2026-12-07, a pedido), sem mexer na função do banco. */
  const { data: team } = await admin.from("organizations").select("banner_url, horizontal_logo_url").eq("id", payload.quote.organization_id).maybeSingle();
  const issuer: QuoteIssuer = { ...payload.issuer, bannerUrl: team?.banner_url ?? null, horizontalLogoUrl: team?.horizontal_logo_url ?? null };

  return {
    quote: { ...toQuote(row, payload.owner ?? NOBODY, issuer), status: readStatus(row) },
    issuer,
    organizationId: payload.quote.organization_id,
  };
}

export async function markQuoteViewed(admin: QuotesClient, token: string) {
  await admin.rpc("mark_quote_viewed", { p_token_hash: shareTokenHash(token) });
}

export async function respondToQuote(
  admin: QuotesClient,
  token: string,
  approved: boolean,
): Promise<ServiceResult<{ status: QuoteStatus; organizationId: string }>> {
  const { data, error } = await admin.rpc("respond_quote", { p_token_hash: shareTokenHash(token), p_approved: approved });
  if (error) return { ok: false, error: dbMessage(error, "Não foi possível concluir a operação. Tente de novo em instantes.") };
  if (!data) return { ok: false, error: "Este orçamento não está mais disponível para resposta." };

  /* O time sai do próprio documento: quem responde pelo link não tem sessão, e a action precisa dele para
     derrubar o cache da listagem da equipe. */
  const found = await getQuoteByToken(admin, token);
  if (found) {
    const { quote } = found;
    emitWebhookEvent(found.organizationId, approved ? "orcamento.aprovado" : "orcamento.recusado", {
      id: quote.id,
      numero: quote.number,
      titulo: quote.title,
      cliente_id: quote.clientId,
      cliente: { nome: quote.client.name, email: quote.client.email },
      total_centavos: quoteTotals(quote).total,
    });
  }

  return {
    ok: true,
    data: { status: approved ? "approved" : "declined", organizationId: found?.organizationId ?? "" },
  };
}

/**
 * Marca o orçamento à mão: enviado, para quem mandou por fora, e aprovado, para quem fechou no telefone.
 *
 * É escrita própria, e não `saveQuote` com a ficha inteira, porque quem clica no leque de um cartão não tem
 * a ficha em mãos: mandar o resto em branco apagaria as linhas e o desconto. As datas que cada situação
 * carrega entram junto, senão a linha do tempo do documento ficaria contando outra história.
 */
export async function markQuoteStatus(
  client: QuotesClient,
  organizationId: string,
  id: string,
  status: Extract<QuoteStatus, "sent" | "approved" | "declined">,
): Promise<ServiceResult<{ id: string }>> {
  const now = new Date().toISOString();
  const stamps =
    status === "sent"
      ? { sent_at: now, responded_at: null }
      : { responded_at: now };

  const { data, error } = await client
    .from("quotes")
    .update({ status, ...stamps })
    .eq("id", id)
    .eq("organization_id", organizationId)
    .select("id")
    .maybeSingle();

  if (error || !data) return { ok: false, error: dbMessage(error, SAVE_FAILED) };

  await logRecordEvent(client, organizationId, {
    recordType: "quote",
    recordId: id,
    action: "updated",
    summary: status === "sent" ? "Marcou como enviado" : status === "approved" ? "Marcou como aprovado" : "Marcou como recusado",
  });

  return { ok: true, data: { id: data.id } };
}

/**
 * Uma cópia do orçamento, em rascunho: as mesmas linhas, o mesmo cliente e as mesmas condições, com número
 * novo e link novo. É o caminho de quem manda a mesma proposta para o segundo cliente, e de quem quer
 * refazer uma que foi recusada sem perder a original.
 *
 * O que **não** vem junto: a situação, as datas de envio e resposta e o token. Uma cópia nasce rascunho, e
 * herdar "aprovado" faria a conta do faturamento contar duas vezes o mesmo dinheiro.
 */
export async function duplicateQuote(
  client: QuotesClient,
  organizationId: string,
  id: string,
): Promise<ServiceResult<{ id: string }>> {
  const { data: source, error: sourceError } = await client
    .from("quotes")
    .select(
      "title, client_id, client_name, client_company, client_email, client_phone, client_city, client_avatar_url, owner_id, layout, discount_kind, discount_value, installments, payment_methods, cash_discount, notes, valid_until, quote_lines(catalog_item_id, name, description, quantity, unit_price, unit, courtesy, position)",
    )
    .eq("organization_id", organizationId)
    .eq("id", id)
    .maybeSingle();

  if (sourceError) return { ok: false, error: sourceError.message || SAVE_FAILED };
  if (!source) return { ok: false, error: "Esse orçamento não está mais na base." };

  const copyId = crypto.randomUUID();
  const { hash } = shareCredentials("quote", copyId);
  const { quote_lines: lines, ...fields } = source;

  const { error } = await client.from("quotes").insert({
    ...fields,
    id: copyId,
    organization_id: organizationId,
    title: `${fields.title} (cópia)`,
    status: "draft",
    sent_at: null,
    share_token_hash: hash,
    issued_at: new Date().toISOString().slice(0, 10),
  });

  if (error) return { ok: false, error: dbMessage(error, SAVE_FAILED) };

  if ((lines ?? []).length > 0) {
    const { error: linesError } = await client.from("quote_lines").insert(
      (lines ?? []).map((line) => ({ ...line, organization_id: organizationId, quote_id: copyId })),
    );
    if (linesError) {
      await client.from("quotes").delete().eq("id", copyId).eq("organization_id", organizationId);
      return { ok: false, error: linesError.message || SAVE_FAILED };
    }
  }

  await logRecordEvent(client, organizationId, { recordType: "quote", recordId: copyId, action: "created", summary: "Nasceu como cópia de outro orçamento" });

  return { ok: true, data: { id: copyId } };
}
