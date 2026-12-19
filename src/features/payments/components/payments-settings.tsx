"use client";

import { ArrowCounterClockwiseIcon, ArrowSquareOutIcon, CalendarBlankIcon, CardsIcon, CheckIcon, ClockIcon, CurrencyCircleDollarIcon, InfoIcon, KeyIcon, TableIcon, XIcon } from "@/components/ui/icon";
import { formatDistanceStrict, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, DataTableDate, DataTableStatus, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { SegmentedWindow, WindowFields, WindowIdentity, type WindowAction } from "@/components/ui/segmented-window";
import { Text } from "@/components/ui/text";
import type { AiUsage } from "@/features/ai/summary";
import cards from "@/features/integrations/components/integrations.module.css";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { callAction } from "@/lib/action";
import { slugify } from "@/lib/utils/slug";
import { connectPaymentAction, disconnectPaymentAction, reconcilePaymentsAction } from "../actions";
import type { PaymentTransactionView } from "../reconcile";
import { BrandIcon } from "@/components/ui/brand-icon";
import { formatMoney } from "@/lib/utils/format";
import { isPaymentProvider, ofProvider, paymentProviders, paymentProviderValues, providerName, type PaymentConnectionView, type PaymentProvider } from "../providers";
import { ProviderLogo } from "./provider-logo";
import styles from "./payments-settings.module.css";

type Row = { provider: PaymentProvider; label: string; connection: PaymentConnectionView | null };
type View = "table" | "cards";

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
const dayLabel = (iso: string) => dateFormatter.format(new Date(iso));
const ago = (iso: string) => formatDistanceStrict(parseISO(iso), new Date(), { addSuffix: true, locale: ptBR });

/* O que a conta gera na conversa, numa linha. */
const makesLabel = (provider: PaymentProvider) => (paymentProviders[provider].makes.pix ? "Link de pagamento e Pix" : "Link de pagamento");

/**
 * As contas de recebimento da equipe (2026-12-15, a pedido: "disponibilize para o usuário conseguir colocar a conta dele
 * para integrar"; refeita no mesmo dia no padrão das outras páginas de configurações, a pedido: "não segue os padrões
 * de todas as outras"). Igual aos canais: a busca e a tabela ou os cartões com a logo, o que gera, a situação e a conta;
 * o clique abre a janela em segmentos, com a conta conectada e a aba Conectar, onde vai a chave. A chave é conferida no
 * provedor antes de ser guardada, cifrada, e nunca volta para a tela.
 */
export function PaymentsSettings({ connections, transactions, canManage, ai }: { connections: PaymentConnectionView[]; transactions: PaymentTransactionView[]; canManage: boolean; ai: AiUsage }) {
  const router = useRouter();
  const { toast } = useToast();
  const [openProvider, setOpenProvider] = useState<PaymentProvider | null>(null);
  const [segment, setSegment] = useState("account");
  const [removing, setRemoving] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("table");
  const mobile = useMediaQuery(MOBILE_QUERY);
  const asTable = view === "table" && !mobile;
  const rows: Row[] = paymentProviderValues.map((provider) => ({ provider, label: paymentProviders[provider].label, connection: connections.find((entry) => entry.provider === provider) ?? null }));
  const opened = rows.find((row) => row.provider === openProvider) ?? null;
  const term = slugify(query, 80);
  const visible = term ? rows.filter((row) => slugify(`${row.label} ${row.connection?.accountLabel ?? ""}`, 200).includes(term)) : rows;

  const open = (row: Row, to = "account") => {
    setSegment(to);
    setOpenProvider(row.provider);
  };

  const disconnect = async () => {
    if (!removing) return;
    setBusy(true);
    const result = await callAction(disconnectPaymentAction({ provider: removing.provider }));
    setBusy(false);
    if (!result.ok) {
      toast({ title: "Não deu para desconectar", description: result.error, tone: "danger" });
      return;
    }
    toast({ title: `${removing.label} desconectado`, description: "A equipe deixa de gerar link e Pix por esta conta.", tone: "neutral" });
    setRemoving(null);
    setOpenProvider(null);
    router.refresh();
  };

  const actionsOf = (row: Row): WindowAction[] => {
    if (!canManage) return [];
    return [
      { label: row.connection ? "Trocar a chave" : "Conectar", icon: KeyIcon, onClick: () => open(row, "connect") },
      ...(row.connection ? [{ label: "Desconectar", icon: XIcon, tone: "danger" as const, onClick: () => setRemoving(row) }] : []),
    ];
  };

  const menuOf = (row: Row) => {
    const actions = actionsOf(row);
    if (actions.length === 0) return null;
    const sections: DropdownSection[] = [
      { id: "actions", items: actions.filter((action) => action.tone !== "danger").map((action) => ({ id: action.label, label: action.label, icon: action.icon, onSelect: action.onClick })) },
      { id: "danger", items: actions.filter((action) => action.tone === "danger").map((action) => ({ id: action.label, label: action.label, icon: action.icon, tone: "danger" as const, onSelect: action.onClick })) },
    ].filter((section) => section.items.length > 0);
    return <DropdownMenu label={`Ações de ${row.label}`} triggerLabel={`Abrir ações de ${row.label}`} size="sm" sections={sections} />;
  };

  const empty = (
    <EmptyState icon={CurrencyCircleDollarIcon} title="Nenhuma conta encontrada" description="Nada bateu com a busca. Procure pelo nome do provedor ou da conta conectada." size="sm">
      <Button variant="outline" size="sm" radius="md" iconStart={<ArrowCounterClockwiseIcon />} onClick={() => setQuery("")}>
        Limpar busca
      </Button>
    </EmptyState>
  );

  const columns: DataTableColumn<Row>[] = [
    { id: "provider", header: "Conta", cell: (row) => <DataTableTitle title={row.label} media={<ProviderLogo provider={row.provider} />} /> },
    { id: "makes", header: "Gera", hideBelow: "md", cell: (row) => makesLabel(row.provider) },
    { id: "status", header: "Situação", cell: (row) => <DataTableStatus tone={row.connection ? "success" : "neutral"}>{row.connection ? (row.connection.live ? "Conectado" : "Conectado em teste") : "Não conectado"}</DataTableStatus> },
    { id: "account", header: "Conta conectada", hideBelow: "md", cell: (row) => <span className={row.connection ? undefined : styles.muted}>{row.connection?.accountLabel ?? "—"}</span> },
    { id: "since", header: "Conectado em", hideBelow: "lg", cell: (row) => (row.connection ? <DataTableDate iso={row.connection.connectedAt.slice(0, 10)} /> : <span className={styles.muted}>—</span>) },
  ];

  return (
    <SettingsPage ai={ai}>
      <PageToolbar
        search={{ value: query, onChange: setQuery, placeholder: "Buscar conta", label: "Buscar conta de recebimento pelo nome ou pela conta" }}
        view={{ value: view, onChange: (next) => setView(next === "cards" ? "cards" : "table"), label: "Jeito de ver as contas", options: [{ value: "table", label: "Tabela", icon: <TableIcon /> }, { value: "cards", label: "Cartões", icon: <CardsIcon /> }] }}
      />
      {asTable ? (
        <DataTable label="Contas de recebimento" rows={visible} rowKey={(row) => row.provider} columns={columns} onRowClick={(row) => open(row)} actions={menuOf} empty={empty} />
      ) : visible.length === 0 ? (
        empty
      ) : (
        <ul className={cards.grid} aria-label="Contas de recebimento">
          {visible.map((row) => (
            <li key={row.provider}>
              <Card as="article" flush title={row.label} icon={<ProviderLogo provider={row.provider} />} action={menuOf(row)}>
                <button type="button" className={cards.cardButton} onClick={() => open(row)} aria-label={`Abrir ${row.label}`}>
                  <span className={cards.facts}>
                    <span>{row.connection?.accountLabel ?? "Nenhuma conta conectada"}</span>
                    <span>{makesLabel(row.provider)}</span>
                  </span>
                  <span className={cards.foot}>
                    <span className={cards.when}>{row.connection ? `Desde ${dayLabel(row.connection.connectedAt)}` : "Sem conexão"}</span>
                    <Badge tone={row.connection ? "success" : "neutral"} size="sm">
                      {row.connection ? "Conectado" : "Não conectado"}
                    </Badge>
                  </span>
                </button>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {!canManage && (
        <Text variant="footnote" tone="secondary">
          Só o dono e os administradores conectam contas de recebimento.
        </Text>
      )}

      <Reconciliation transactions={transactions} />

      {opened && (
        <PaymentWindow
          row={opened}
          canManage={canManage}
          actions={actionsOf(opened)}
          segment={segment}
          onSegmentChange={setSegment}
          onClose={() => setOpenProvider(null)}
          onSaved={(connection) => {
            toast({ title: `${opened.label} conectado`, description: connection.accountLabel, tone: "success" });
            setSegment("account");
            router.refresh();
          }}
        />
      )}

      <ConfirmDialog
        open={removing !== null}
        pending={busy}
        tone="danger"
        title={removing ? `Desconectar ${providerName(removing.provider)}?` : "Desconectar a conta?"}
        description="A equipe deixa de gerar link e Pix por esta conta, e a chave guardada é apagada. Os links já enviados continuam valendo no provedor."
        confirmLabel="Desconectar"
        pendingLabel="Desconectando"
        onClose={() => setRemoving(null)}
        onConfirm={() => void disconnect()}
      />
    </SettingsPage>
  );
}

function PaymentWindow({
  row,
  canManage,
  actions,
  segment,
  onSegmentChange,
  onClose,
  onSaved,
}: {
  row: Row;
  canManage: boolean;
  actions: WindowAction[];
  segment: string;
  onSegmentChange: (id: string) => void;
  onClose: () => void;
  onSaved: (connection: PaymentConnectionView) => void;
}) {
  const { connection } = row;

  const account = (
    <WindowFields
      sections={[
        {
          fields: connection
            ? [
                { label: "Conta", value: connection.accountLabel, span: 2, strong: true },
                { label: "Ambiente", value: connection.live ? "Produção" : "Teste", span: 2 },
                { label: "Gera na conversa", value: makesLabel(row.provider), span: 2 },
                { label: "Conectado em", value: dayLabel(connection.connectedAt), span: 2 },
              ]
            : [
                { label: "Situação", value: "Não conectado", span: 2 },
                { label: "Gera na conversa", value: makesLabel(row.provider), span: 2 },
              ],
        },
      ]}
    />
  );

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Recebimento"
      title={row.label}
      identity={
        <WindowIdentity
          media={<ProviderLogo provider={row.provider} />}
          title={row.label}
          lines={
            connection
              ? [
                  { icon: InfoIcon, label: connection.accountLabel },
                  { icon: ClockIcon, label: `Conectado ${ago(connection.connectedAt)}` },
                ]
              : [{ icon: CalendarBlankIcon, label: "Ainda não conectado" }]
          }
          badges={<DataTableStatus tone={connection ? "success" : "neutral"}>{connection ? (connection.live ? "Conectado" : "Conectado em teste") : "Não conectado"}</DataTableStatus>}
        />
      }
      segments={[
        { id: "account", label: "Conta", icon: InfoIcon, content: account },
        ...(canManage ? [{ id: "connect", label: connection ? "Trocar a chave" : "Conectar", icon: KeyIcon, content: <ConnectForm provider={row.provider} connected={connection} onSaved={onSaved} /> }] : []),
      ]}
      segment={segment}
      onSegmentChange={onSegmentChange}
      actions={actions.length > 0 ? actions : undefined}
    />
  );
}

/** A chave da conta na aba Conectar da janela, conferida no provedor antes de ser guardada. */
function ConnectForm({ provider, connected, onSaved }: { provider: PaymentProvider; connected: PaymentConnectionView | null; onSaved: (connection: PaymentConnectionView) => void }) {
  const meta = paymentProviders[provider];
  const [secret, setSecret] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await callAction(connectPaymentAction({ provider, secret }));
    setSaving(false);
    if (!result.ok) return setError(result.error);
    setSecret("");
    onSaved(result.connection);
  };

  return (
    <form className={styles.connect} aria-label={`${connected ? "Trocar a chave" : "Conectar"} ${meta.label}`} noValidate onSubmit={(event) => void save(event)}>
      <Field label={meta.keyLabel} required>
        <PasswordInput size="sm" value={secret} autoComplete="off" placeholder={connected ? "Cole uma chave nova para trocar" : meta.keyPlaceholder} disabled={saving} invalid={Boolean(error)} onChange={(event) => setSecret(event.target.value)} />
      </Field>
      <Text variant="caption1" tone="secondary">
        {meta.keyHelp} Fica guardada cifrada.
      </Text>
      <a className={styles.help} href={meta.keyUrl} target="_blank" rel="noreferrer">
        Abrir o painel {ofProvider(provider)} <ArrowSquareOutIcon aria-hidden="true" />
      </a>
      {error && (
        <Text variant="footnote" tone="danger" role="alert">
          {error}
        </Text>
      )}
      <div className={styles.connectFoot}>
        <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={secret.trim().length < 10}>
          {saving ? "Conferindo" : "Conectar"}
        </Button>
      </div>
    </form>
  );
}

const statusLabels: Record<PaymentTransactionView["status"], { label: string; tone: "success" | "neutral" | "warning" | "danger" }> = {
  pending: { label: "Aguardando", tone: "neutral" },
  paid: { label: "Pago", tone: "success" },
  failed: { label: "Recusado", tone: "danger" },
  refunded: { label: "Devolvido", tone: "warning" },
  cancelled: { label: "Cancelado", tone: "neutral" },
};

/**
 * A conciliação (2026-12-18, a pedido: "o tanto cobrado e o quanto recebeu"): o que se cobrou, as tarifas do provedor,
 * o líquido e o que ainda está para entrar, e cada Pix ou link da conversa numa linha. Ao abrir, a tela pede ao
 * servidor para atualizar com o provedor e conciliar o que foi pago (baixa da conta a receber e tarifa como despesa).
 */
function Reconciliation({ transactions }: { transactions: PaymentTransactionView[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [syncing, setSyncing] = useState(false);
  const started = useRef(false);

  const paid = transactions.filter((entry) => entry.status === "paid");
  const sum = (list: PaymentTransactionView[], pick: (entry: PaymentTransactionView) => number) => list.reduce((total, entry) => total + pick(entry), 0);
  const figures = [
    { label: "Cobrado e pago", value: sum(paid, (entry) => entry.amount) },
    { label: "Tarifas", value: sum(paid, (entry) => entry.fee) },
    { label: "Líquido recebido", value: sum(paid, (entry) => entry.net ?? entry.amount - entry.fee) },
    { label: "Aguardando pagamento", value: sum(transactions.filter((entry) => entry.status === "pending"), (entry) => entry.amount) },
  ];

  const sync = async (quiet: boolean) => {
    setSyncing(true);
    const result = await callAction(reconcilePaymentsAction());
    setSyncing(false);
    if (!result.ok) {
      if (!quiet) toast({ title: "Não deu para atualizar", description: result.error, tone: "danger" });
      return;
    }
    if (result.updated > 0 || result.reconciled > 0) {
      toast({ title: "Recebimentos atualizados", description: result.reconciled > 0 ? `${result.reconciled} ${result.reconciled === 1 ? "pagamento conciliado" : "pagamentos conciliados"} no financeiro.` : "As situações foram atualizadas com o provedor.", tone: "success" });
      router.refresh();
    } else if (!quiet) {
      toast({ title: "Tudo em dia", description: "Nenhum pagamento novo no provedor.", tone: "neutral" });
    }
  };

  /* Ao abrir, concilia sozinho quando há o que conferir. */
  useEffect(() => {
    if (started.current || !transactions.some((entry) => !entry.reconciled && entry.status !== "failed" && entry.status !== "cancelled")) return;
    started.current = true;
    void sync(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- roda uma vez, na abertura
  }, []);

  const columns: DataTableColumn<PaymentTransactionView>[] = [
    { id: "title", header: "Recebimento", cell: (row) => <DataTableTitle title={row.title || (row.kind === "pix" ? "Pix" : "Link de pagamento")} media={isPaymentProvider(row.provider) ? <ProviderLogo provider={row.provider} /> : <BrandIcon name="pix" color className={styles.pixMark} />} caption={`${row.kind === "pix" ? "Pix" : "Link"}${isPaymentProvider(row.provider) ? `, ${paymentProviders[row.provider].label}` : ", chave da conta"}`} /> },
    { id: "status", header: "Situação", cell: (row) => <DataTableStatus tone={statusLabels[row.status].tone}>{row.status === "paid" && !row.reconciled ? "Pago, a conciliar" : row.status === "paid" ? "Conciliado" : statusLabels[row.status].label}</DataTableStatus> },
    { id: "amount", header: "Cobrado", cell: (row) => formatMoney(row.amount) },
    { id: "fee", header: "Tarifa", hideBelow: "md", cell: (row) => (row.status === "paid" ? formatMoney(row.fee) : <span className={styles.muted}>—</span>) },
    { id: "net", header: "Líquido", cell: (row) => (row.status === "paid" ? <strong>{formatMoney(row.net ?? row.amount - row.fee)}</strong> : <span className={styles.muted}>—</span>) },
    { id: "release", header: "Liberação", hideBelow: "lg", cell: (row) => (row.releaseAt ? <DataTableDate iso={row.releaseAt.slice(0, 10)} /> : <span className={styles.muted}>—</span>) },
    { id: "created", header: "Gerado em", hideBelow: "lg", cell: (row) => <DataTableDate iso={row.createdAt.slice(0, 10)} /> },
  ];

  return (
    <section className={styles.reconcile} aria-labelledby="conciliacao">
      <div className={styles.reconcileHead}>
        <Text as="h2" id="conciliacao" variant="title3" weight="semibold">
          Conciliação
        </Text>
        <Button variant="outline" size="sm" radius="md" iconStart={<ArrowCounterClockwiseIcon />} loading={syncing} onClick={() => void sync(false)}>
          Atualizar
        </Button>
      </div>
      <dl className={styles.figures}>
        {figures.map((figure) => (
          <div key={figure.label}>
            <dt>{figure.label}</dt>
            <dd>{formatMoney(figure.value)}</dd>
          </div>
        ))}
      </dl>
      <DataTable
        label="Recebimentos gerados na conversa"
        rows={transactions}
        rowKey={(row) => row.id}
        columns={columns}
        onRowClick={(row) => row.chargeId && router.push("/financeiro/a-receber")}
        empty={<EmptyState icon={CurrencyCircleDollarIcon} title="Nenhum recebimento ainda" description="Cada Pix ou link de pagamento enviado na conversa aparece aqui, com a tarifa e o líquido quando o cliente pagar." size="sm" />}
      />
      <Text variant="caption1" tone="secondary">
        A tarifa é o que o provedor descontou. Impostos da sua empresa, como a nota fiscal, não entram aqui: o provedor não os desconta.
      </Text>
    </section>
  );
}
