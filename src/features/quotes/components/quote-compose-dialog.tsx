"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { ArrowClockwiseIcon, CalculatorIcon, MagnifyingGlassIcon, PackageIcon, PlusIcon, UserPlusIcon, WrenchIcon, XIcon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { NumberStep } from "@/components/ui/number-step";
import { Select } from "@/components/ui/select";
import { CatalogArtwork } from "@/features/catalog/components/catalog-artwork";
import { unitShortLabels } from "@/features/catalog/units";
import { saveClientAction } from "@/features/clients/actions";
import type { ClientListItem } from "@/features/clients/list-options";
import frame from "@/features/inbox/components/conversation-dialog.module.css";
import { callAction } from "@/lib/action";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { randomId } from "@/lib/utils/id";
import { createConversationQuoteAction, loadQuoteComposerAction, type QuoteComposerData, type QuoteComposerItem } from "../actions";
import type { ConversationQuote } from "../conversation";
import { MAX_CONVERSATION_LINES, quoteLimits } from "../schemas";
import styles from "./quote-compose.module.css";

const VALIDITY = [
  { value: "7", label: "7 dias" },
  { value: "15", label: "15 dias" },
  { value: "30", label: "30 dias" },
  { value: "none", label: "Sem validade" },
];

const firstName = (name: string) => name.split(" ")[0] ?? name;
const same = (a: string | null | undefined, b: string | null | undefined) => Boolean(a && b && a.trim().toLocaleLowerCase("pt-BR") === b.trim().toLocaleLowerCase("pt-BR"));
/* O telefone da conversa vem com o código do país; o cadastro guarda só o DDD e o número. */
const localPhone = (phone: string | undefined) => {
  const digits = (phone ?? "").replace(/\D/g, "");
  const local = digits.length > 11 && digits.startsWith("55") ? digits.slice(2) : digits;
  return /^\d{10,11}$/.test(local) ? local : "";
};

/** Quem é o contato da conversa, para a janela achar o cadastro dele ou criar um. */
export type QuoteContact = { name: string; phone?: string; email?: string; company?: string; city?: string };

/* Uma linha é um item do catálogo ou um item avulso, com nome e valor escritos na hora (o valor em centavos, como
   dígitos, que é como o campo de dinheiro da casa trabalha). */
type Line = { key: string; free: boolean; itemId: string | null; name: string; price: string; quantity: number };
type PricedLine = { quantity: number; unitPrice: number; send: { catalogItemId: string; quantity: number } | { name: string; unitPrice: number; quantity: number } };
const blankLine = (free: boolean, itemId: string | null = null): Line => ({ key: randomId(), free, itemId, name: "", price: "", quantity: 1 });

type Scope = "all" | "product" | "service";
const SCOPES: { value: Scope; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "product", label: "Produtos" },
  { value: "service", label: "Serviços" },
];
const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
const stockLabel = (item: QuoteComposerItem) => (item.available === null ? null : item.available > 0 ? `${item.available} em estoque` : "Sem estoque");

export type QuoteComposeDialogProps = {
  open: boolean;
  onClose: () => void;
  /** A conversa de onde se gera: o orçamento guarda o vínculo, e é por ele que o cartão aparece nela. Nula quando a
   *  conversa não existe no banco (a de exemplo), e então o orçamento nasce sem vínculo. */
  conversationId: string | null;
  contact: QuoteContact;
  /** O nome do canal, como WhatsApp, para o cabeçalho dizer de onde veio. */
  channelName: string;
  onCreated: (quote: ConversationQuote) => void;
};

/**
 * Gerar um orçamento sem sair da conversa: o cliente, o título, os itens com a quantidade e a validade. O catálogo
 * aparece listado (2026-12-14, a pedido: "precisa listar as opções de itens que temos"), com busca, produtos e
 * serviços separados, a foto, o preço por unidade e o estoque; tocar no item o põe no orçamento. O preço é lido no
 * servidor. O item avulso, com nome e valor escritos na hora, segue para o que não está cadastrado. Nasce em rascunho,
 * com as condições de partida do editor (à vista, no Pix, sem desconto). Nada é enviado ao contato por aqui: o envio é o botão do cartão.
 */
export function QuoteComposeDialog({ open, onClose, ...props }: QuoteComposeDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} label={`Orçamento para ${props.contact.name}`} size="md" surface="solid" className={frame.dialog}>
      {open && <QuoteComposeForm onClose={onClose} {...props} />}
    </Dialog>
  );
}

function QuoteComposeForm({ onClose, conversationId, contact, channelName, onCreated }: Omit<QuoteComposeDialogProps, "open">) {
  const [data, setData] = useState<QuoteComposerData | null>(null);
  const [clients, setClients] = useState<ClientListItem[]>([]);
  const [clientId, setClientId] = useState<string | null>(null);
  const [title, setTitle] = useState(`Orçamento para ${contact.company || contact.name}`.slice(0, quoteLimits.title));
  const [lines, setLines] = useState<Line[]>([]);
  const [scope, setScope] = useState<Scope>("all");
  const [query, setQuery] = useState("");
  const [reloading, setReloading] = useState(false);
  const [validity, setValidity] = useState("15");
  const [registering, setRegistering] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<{ error: string; field?: string } | null>(null);

  useEffect(() => {
    let alive = true;
    void callAction(loadQuoteComposerAction()).then((result) => {
      if (!alive) return;
      if (!result.ok) {
        setData({ clients: [], catalog: [] });
        setFailure({ error: result.error });
        return;
      }
      setData(result.data);
      setClients(result.data.clients);
      /* Sem catálogo, já nasce uma linha avulsa: é o único jeito de orçar enquanto nada é cadastrado. */
      if (result.data.catalog.length === 0) setLines([blankLine(true)]);
      /* O contato da conversa costuma já ser cliente: o cadastro dele vem escolhido, pelo telefone, e-mail ou nome. */
      const phone = localPhone(contact.phone);
      const known = result.data.clients.find((client) => (phone && client.phone === phone) || same(client.email, contact.email) || same(client.name, contact.name));
      if (known) setClientId(known.id);
    });
    return () => {
      alive = false;
    };
  }, [contact.phone, contact.email, contact.name]);

  const catalog = data?.catalog ?? [];
  const counts = { all: catalog.length, product: catalog.filter((item) => item.kind === "product").length, service: catalog.filter((item) => item.kind === "service").length };
  const term = fold(query.trim());
  const shown = catalog.filter((item) => (scope === "all" || item.kind === scope) && (!term || fold(`${item.name} ${item.category}`).includes(term)));
  const full = lines.length >= MAX_CONVERSATION_LINES;

  /* Tocar num item do catálogo o põe no orçamento; tocar de novo soma mais um na mesma linha. */
  const pick = (item: QuoteComposerItem) => {
    setFailure(null);
    setLines((current) => {
      const existing = current.find((line) => !line.free && line.itemId === item.id);
      if (existing) return current.map((line) => (line === existing ? { ...line, quantity: Math.min(9999, line.quantity + 1) } : line));
      if (current.length >= MAX_CONVERSATION_LINES) return current;
      /* A linha avulsa vazia que nasce com o catálogo vazio sai quando o primeiro item do catálogo entra. */
      const kept = current.filter((line) => !(line.free && !line.name.trim() && !line.price));
      return [...kept, blankLine(false, item.id)];
    });
  };

  /* Depois de cadastrar um item em outra aba, a lista relê o catálogo sem fechar a janela. */
  const reload = async () => {
    setReloading(true);
    const result = await callAction(loadQuoteComposerAction());
    setReloading(false);
    if (result.ok) setData((current) => ({ clients: current?.clients ?? result.data.clients, catalog: result.data.catalog }));
  };
  /* As linhas prontas para somar e mandar: a do catálogo com o preço dele, a avulsa com o que foi escrito. */
  const priced = lines.flatMap((line): PricedLine[] => {
    if (line.free) {
      const unitPrice = Number(line.price) || 0;
      return line.name.trim().length >= 2 && unitPrice > 0 ? [{ quantity: line.quantity, unitPrice, send: { name: line.name.trim(), unitPrice, quantity: line.quantity } }] : [];
    }
    const item = catalog.find((entry) => entry.id === line.itemId);
    return item ? [{ quantity: line.quantity, unitPrice: item.price, send: { catalogItemId: item.id, quantity: line.quantity } }] : [];
  });
  const total = priced.reduce((sum, line) => sum + Math.round(line.unitPrice * line.quantity), 0);
  const patchLine = (key: string, patch: Partial<Line>) => {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
    setFailure(null);
  };

  /* O contato vira cliente da base com o que a conversa sabe dele; o resto a pessoa completa na ficha. */
  const register = async () => {
    setRegistering(true);
    setFailure(null);
    const result = await callAction(
      saveClientAction({ kind: "customer", name: contact.name.slice(0, 80), company: contact.company ?? "", role: "", email: contact.email ?? "", phone: localPhone(contact.phone), website: "", city: contact.city ?? "", about: "", tags: [], active: true, favorite: false }),
    );
    setRegistering(false);
    if (!result.ok) {
      setFailure({ error: result.error, field: "clientId" });
      return;
    }
    const created: ClientListItem = { id: result.id, reference: "", name: contact.name, email: contact.email ?? null, phone: localPhone(contact.phone) || null, avatarUrl: null, createdAt: new Date().toISOString(), company: contact.company ?? null, city: contact.city ?? null, active: true, favorite: false, kind: "customer" } as ClientListItem;
    setClients((current) => [created, ...current]);
    setClientId(result.id);
  };

  const generate = async () => {
    if (!clientId) return setFailure({ error: "Escolha o cliente.", field: "clientId" });
    if (title.trim().length < 3) return setFailure({ error: "Dê um título ao orçamento.", field: "title" });
    if (priced.length === 0) return setFailure({ error: "Adicione ao menos um item.", field: "lines" });
    setSaving(true);
    setFailure(null);
    const result = await callAction(
      createConversationQuoteAction({
        conversationId,
        clientId,
        title,
        lines: priced.map((line) => line.send),
        validDays: validity === "none" ? null : Number(validity),
      }),
    );
    setSaving(false);
    if (!result.ok) return setFailure({ error: result.error, field: result.field });
    onCreated(result.quote);
  };

  const errorOf = (field: string) => (failure?.field === field ? failure.error : undefined);
  const isClient = clientId !== null;
  const known = clients.some((client) => same(client.name, contact.name));

  return (
    <>
      <DialogHeader title={`Orçamento para ${firstName(contact.name)}`} description={`${contact.name}, pelo ${channelName}`} before={<Avatar name={contact.name} seed={conversationId ?? contact.name} size="md" />} onClose={onClose} />

      <div className={frame.body}>
        <Field label="Cliente" required error={errorOf("clientId")} revealError={Boolean(errorOf("clientId"))}>
          <Select
            label="Cliente"
            searchable
            searchPlaceholder="Buscar cliente"
            placeholder={data === null ? "Lendo os clientes" : "Escolha o cliente"}
            emptyLabel="Nenhum cliente com esse nome."
            disabled={data === null || registering}
            invalid={Boolean(errorOf("clientId"))}
            value={clientId ?? undefined}
            onChange={(value) => {
              setClientId(value);
              setFailure(null);
            }}
            options={clients.map((client) => ({
              value: client.id,
              label: client.name,
              caption: client.company ?? undefined,
              media: <Avatar name={client.name} src={client.avatarUrl ?? undefined} seed={client.id} size="xs" />,
            }))}
            actions={known ? undefined : [{ label: `Cadastrar ${firstName(contact.name)} como cliente`, icon: <UserPlusIcon />, onSelect: () => void register() }]}
          />
        </Field>

        <Field label="Título" required error={errorOf("title")} revealError={Boolean(errorOf("title"))}>
          <Input value={title} maxLength={quoteLimits.title} invalid={Boolean(errorOf("title"))} onChange={(change) => { setTitle(change.target.value); setFailure(null); }} />
        </Field>


        <div className={frame.group}>
          <div className={frame.groupHead}>
            <span className={frame.groupLabel}>Produtos e serviços</span>
            <IconButton label="Atualizar o catálogo" variant="ghost" size="sm" disabled={data === null || reloading} onClick={() => void reload()}>
              <ArrowClockwiseIcon />
            </IconButton>
          </div>

          {data === null ? (
            <p className={styles.catalogNote}>Lendo o catálogo</p>
          ) : catalog.length === 0 ? (
            <div className={styles.catalogEmpty}>
              <span className={styles.catalogEmptyTitle}>Nenhum produto ou serviço cadastrado</span>
              <span className={styles.catalogEmptyText}>Cadastre o que a equipe vende para escolher aqui com o preço certo. Enquanto isso, use um item avulso.</span>
              <div className={styles.add}>
                <Button variant="outline" size="sm" radius="md" iconStart={<PackageIcon />} href="/produtos/novo" target="_blank">
                  Cadastrar produto
                </Button>
                <Button variant="outline" size="sm" radius="md" iconStart={<WrenchIcon />} href="/servicos/novo" target="_blank">
                  Cadastrar serviço
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className={styles.catalogTools}>
                <Input value={query} placeholder="Buscar produto ou serviço" aria-label="Buscar produto ou serviço" iconStart={<MagnifyingGlassIcon />} onChange={(change) => setQuery(change.target.value)} />
                <div className={styles.scopes} role="tablist" aria-label="Tipo de item">
                  {SCOPES.map((entry) => (
                    <button
                      key={entry.value}
                      type="button"
                      role="tab"
                      aria-selected={scope === entry.value}
                      className={styles.scope}
                      disabled={entry.value !== "all" && counts[entry.value] === 0}
                      onClick={() => setScope(entry.value)}
                    >
                      {entry.label}
                      <span className={styles.scopeCount}>{counts[entry.value]}</span>
                    </button>
                  ))}
                </div>
              </div>
              {shown.length === 0 ? (
                <p className={styles.catalogNote}>Nenhum item com esse nome.</p>
              ) : (
                <ul className={styles.catalog} aria-label="Catálogo">
                  {shown.map((item) => {
                    const chosen = lines.find((line) => !line.free && line.itemId === item.id);
                    const stock = stockLabel(item);
                    return (
                      <li key={item.id}>
                        <button type="button" className={styles.option} data-chosen={chosen ? true : undefined} disabled={!chosen && full} onClick={() => pick(item)}>
                          <CatalogArtwork item={item} size="sm" />
                          <span className={styles.optionText}>
                            <span className={styles.optionName}>{item.name}</span>
                            <span className={styles.optionCaption}>
                              {item.kind === "product" ? "Produto" : "Serviço"}
                              {item.category ? `, ${item.category}` : ""}
                              {stock && (
                                <>
                                  {", "}
                                  <span data-out={item.available !== null && item.available <= 0 ? true : undefined}>{stock}</span>
                                </>
                              )}
                            </span>
                          </span>
                          <span className={styles.optionPrice}>
                            {formatMoney(item.price)}
                            <small>{unitShortLabels[item.unit]}</small>
                          </span>
                          <span className={styles.optionMark} aria-hidden="true">
                            {chosen ? <span className={styles.optionCount}>{chosen.quantity}</span> : <PlusIcon />}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>

        <div className={frame.group}>
          <div className={frame.groupHead}>
            <span className={frame.groupLabel}>No orçamento</span>
            {!full && (
              <Button variant="outline" size="sm" radius="md" iconStart={<PlusIcon />} disabled={data === null} onClick={() => setLines((current) => [...current, blankLine(true)])}>
                Item avulso
              </Button>
            )}
          </div>
          {lines.length === 0 ? (
            <p className={styles.catalogNote}>Toque num produto ou serviço acima, ou adicione um item avulso.</p>
          ) : (
            <ul className={styles.lines}>
              {lines.map((line) => {
                const item = line.free ? undefined : catalog.find((entry) => entry.id === line.itemId);
                return (
                  <li key={line.key} className={styles.line} data-free={line.free || undefined}>
                    {line.free ? (
                      <>
                        <Input value={line.name} maxLength={quoteLimits.lineName} placeholder="Nome do item avulso" aria-label="Nome do item" onChange={(change) => patchLine(line.key, { name: change.target.value })} />
                        <Input type="text" mask="currency" value={line.price} placeholder="0,00" aria-label="Valor do item" onChange={(change) => patchLine(line.key, { price: onlyDigits(change.target.value) })} />
                      </>
                    ) : (
                      <span className={styles.picked}>
                        {item && <CatalogArtwork item={item} size="xs" />}
                        <span className={styles.optionText}>
                          <span className={styles.optionName}>{item?.name ?? "Item fora do catálogo"}</span>
                          {item && (
                            <span className={styles.optionCaption}>
                              {formatMoney(item.price)}
                              {unitShortLabels[item.unit]}
                              {line.quantity > 1 ? `, ${formatMoney(Math.round(item.price * line.quantity))} no total` : ""}
                            </span>
                          )}
                        </span>
                      </span>
                    )}
                    <NumberStep label="Quantidade" value={line.quantity} min={1} max={9999} step={1} onChange={(quantity) => patchLine(line.key, { quantity })} />
                    <IconButton label="Tirar o item" variant="ghost" size="sm" onClick={() => setLines((current) => current.filter((entry) => entry.key !== line.key))}>
                      <XIcon />
                    </IconButton>
                  </li>
                );
              })}
            </ul>
          )}
          {full && <p className={styles.catalogNote}>Até {MAX_CONVERSATION_LINES} itens por aqui. Para mais, abra o orçamento no editor depois de gerar.</p>}
          {errorOf("lines") && (
            <p className={frame.error} role="alert">
              {errorOf("lines")}
            </p>
          )}
        </div>

        <div className={styles.closing}>
          <Field label="Validade">
            <Select label="Validade" value={validity} onChange={setValidity} options={VALIDITY} />
          </Field>

          <div className={styles.total} role="status">
            <div className={styles.totalText}>
              <span className={styles.totalLabel}>Total</span>
              <span className={styles.totalHint}>À vista, no Pix. As condições se ajustam no editor.</span>
            </div>
            <span className={styles.totalValue}>{formatMoney(total)}</span>
          </div>
        </div>

        {failure && !failure.field && (
          <p className={frame.error} role="alert">
            {failure.error}
          </p>
        )}
      </div>

      <DialogFooter mobile="always">
        <Button radius="md" iconStart={<CalculatorIcon />} loading={saving} disabled={data === null || !isClient || priced.length === 0} onClick={() => void generate()}>
          Gerar orçamento
        </Button>
      </DialogFooter>
    </>
  );
}
