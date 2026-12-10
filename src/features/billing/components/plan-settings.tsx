"use client";

import {
  ArrowCounterClockwiseIcon,
  CalendarBlankIcon,
  CardsIcon,
  CheckCircleIcon,
  CreditCardIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  EyeIcon,
  InfoIcon,
  LinkIcon,
  ListBulletsIcon,
  ProhibitIcon,
  ReceiptIcon,
  RocketLaunchIcon,
  TableIcon,
  WalletIcon,
  WarningCircleIcon,
} from "@/components/ui/icon";
import { tz } from "@date-fns/tz";
import { differenceInCalendarDays, format, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { Logo } from "@/components/layout/logo";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { slugify } from "@/lib/utils/slug";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, DataTableDate, DataTableMoney, DataTableStatus, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { SegmentedWindow, WindowFields, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Text } from "@/components/ui/text";
import type { AiUsage } from "@/features/ai/summary";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { cancelSubscriptionAction, confirmPaymentMethodAction, resumeSubscriptionAction, startPaymentMethodUpdateAction } from "../actions";
import { chargeCents, cycleMonths, formatMoney, formatPrice, plans, type BillingCycle } from "../plans";
import type { BillingSeats } from "../queries";
import type { SubscriptionStatus } from "../schemas";
import type { BillingState, Invoice } from "../service";
import { PaymentForm } from "./payment-form";
import { PlanDialog } from "./plan-dialog";
import styles from "./plan-settings.module.css";

type PlanSettingsProps = {
  /** O agora de quem pediu a página, em ISO, para a régua do ciclo não divergir entre o servidor e o navegador. */
  now: string;
  state: BillingState;
  invoices: Invoice[];
  seats: BillingSeats;
  ai: AiUsage;
};

const statusLabels: Record<SubscriptionStatus, { label: string; tone: BadgeTone }> = {
  trialing: { label: "Em teste gratuito", tone: "success" },
  active: { label: "Ativa", tone: "success" },
  past_due: { label: "Pagamento pendente", tone: "warning" },
  incomplete: { label: "Aguardando pagamento", tone: "warning" },
  incomplete_expired: { label: "Expirada", tone: "neutral" },
  unpaid: { label: "Em atraso", tone: "danger" },
  canceled: { label: "Cancelada", tone: "neutral" },
  paused: { label: "Pausada", tone: "neutral" },
};

const invoiceLabels: Record<string, { label: string; tone: BadgeTone }> = {
  paid: { label: "Paga", tone: "success" },
  open: { label: "Em aberto", tone: "warning" },
  draft: { label: "Rascunho", tone: "neutral" },
  void: { label: "Anulada", tone: "neutral" },
  uncollectible: { label: "Não recebida", tone: "danger" },
};

const cycleNames: Record<BillingCycle, string> = { monthly: "Mensal", yearly: "Anual" };

const UNREACHABLE = "Não foi possível falar com o servidor. Confira a conexão e tente de novo.";

const TIMEZONE = "America/Sao_Paulo";

/** Quantos rostos a pilha do plano mostra antes do "+N". */
const FACES = 8;

// Fuso fixo, e não o do processo: este componente é cliente mas também renderiza no servidor, e um
// servidor em UTC escreveria um dia diferente do navegador em Brasília, quebrando a hidratação.
const longDate = (value: string) => format(new Date(value), "d 'de' MMMM 'de' yyyy", { locale: ptBR, in: tz(TIMEZONE) });

/**
 * O plano e a assinatura (2026-09-15; refeita em 2026-10-29; reorganizada em 2026-12-06 em várias rodadas, a pedido).
 * No alto, a faixa discreta de acesso rebaixado, de ponta a ponta e colada no topo; no topo fixo, trocar o cartão e
 * trocar de plano (o `PlanDialog` da casa). Depois duas partes com título solto: a **Assinatura**, em informação com
 * desenho próprio na moldura fina da tabela (o plano com a marca, os selos e o preço grande, a régua do ciclo pago e a
 * faixa dos dados, com o leque de mudar de plano, trocar o cartão e cancelar ou retomar), e as **Faturas**, com a busca,
 * o filtro de situação e a tabela, cuja linha abre o detalhe na janela em segmentos. Trocar o cartão abre a janela do
 * formulário do Stripe.
 */
export function PlanSettings({ now, state, invoices, seats, ai }: PlanSettingsProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [working, setWorking] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [cardSetup, setCardSetup] = useState<{ clientSecret: string; setupIntentId: string } | null>(null);
  const [openedInvoice, setOpenedInvoice] = useState<Invoice | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todas");
  const [view, setView] = useState<"table" | "cards">("table");
  const mobile = useMediaQuery(MOBILE_QUERY);
  const asTable = view === "table" && !mobile;

  const status = statusLabels[state.status];

  // O título mostra o plano CONTRATADO enquanto existir assinatura no Stripe: em atraso ou pausada o
  // plano em vigor volta a ser o gratuito, e escrever "Gratuito" ali esconderia que há uma assinatura
  // para regularizar. A etiqueta de situação ao lado é quem conta que o acesso não está liberado.
  const shownPlan = state.hasSubscription ? state.plan : state.effectivePlan;
  const currentPlan = plans.find((plan) => plan.id === shownPlan) ?? plans[0];
  const downgraded = state.hasSubscription && state.effectivePlan !== state.plan;
  const scheduled = state.cancelAtPeriodEnd && state.status !== "canceled";
  const paidCycle = state.cycle ?? "monthly";
  const monthly = state.hasSubscription ? Math.round((state.amountCents ?? chargeCents(state.plan, paidCycle)) / cycleMonths[paidCycle]) : currentPlan.price[paidCycle];
  const periodLabel = state.status === "canceled" ? "Encerrou em" : scheduled ? "Acesso até" : "Próxima cobrança";
  const used = seats.members.length;
  const extra = Math.max(0, used - FACES);

  const fail = (description: string) => toast({ title: "Não foi possível concluir", description, tone: "danger" });

  // `finally` em todos: Server Action que rejeita (rede caindo no meio) não pode deixar o painel
  // inteiro travado em loading, sem nenhum caminho de volta a não ser recarregar a página.
  const cancel = async () => {
    if (working) return;
    setWorking("cancel");
    try {
      const result = await cancelSubscriptionAction({ organizationId: state.organizationId });
      if (!result.ok) return fail(result.error);
      setCancelling(false);
      toast({ title: "Assinatura cancelada", description: "Você continua com o plano até o fim do período já pago", tone: "info" });
      router.refresh();
    } catch {
      fail(UNREACHABLE);
    } finally {
      setWorking(null);
    }
  };

  const resume = async () => {
    if (working) return;
    setWorking("resume");
    try {
      const result = await resumeSubscriptionAction({ organizationId: state.organizationId });
      if (!result.ok) return fail(result.error);
      toast({ title: "Assinatura retomada", description: "A renovação volta a acontecer normalmente", tone: "success" });
      router.refresh();
    } catch {
      fail(UNREACHABLE);
    } finally {
      setWorking(null);
    }
  };

  const openCardUpdate = async () => {
    if (working) return;
    setWorking("card");
    try {
      const result = await startPaymentMethodUpdateAction({ organizationId: state.organizationId });
      if (!result.ok) return fail(result.error);
      setCardSetup(result.data);
    } catch {
      fail(UNREACHABLE);
    } finally {
      setWorking(null);
    }
  };

  const confirmCard = async () => {
    if (!cardSetup) return "Recomece a troca do cartão.";
    try {
      const result = await confirmPaymentMethodAction({ organizationId: state.organizationId, setupIntentId: cardSetup.setupIntentId });
      if (!result.ok) return result.error;
      setCardSetup(null);
      toast({ title: "Cartão atualizado", description: "As próximas cobranças usam o novo cartão", tone: "success" });
      router.refresh();
      return null;
    } catch {
      return UNREACHABLE;
    }
  };

  /* As faturas na tabela da casa, no padrão das outras listas: a fatura com o mês, a data da cobrança, o valor, a
     situação e, na ponta, o leque de sempre com baixar o PDF e ver a fatura online. */
  const columns: DataTableColumn<Invoice>[] = [
    {
      id: "invoice",
      header: "Fatura",
      sortable: true,
      sortValue: (invoice) => invoice.number ?? "",
      cell: (invoice) => (
        <DataTableTitle title={`Fatura ${invoice.number ?? "sem número"}`} caption={reasonOf(invoice.reason)} onClick={() => setOpenedInvoice(invoice)} />
      ),
    },
    {
      id: "period",
      header: "Período",
      sortable: true,
      sortValue: (invoice) => invoice.periodStart ?? "",
      cell: (invoice) => (
        <Text as="span" variant="footnote" tone="secondary">
          {periodOf(invoice)}
        </Text>
      ),
    },
    { id: "date", header: "Emitida em", sortable: true, sortValue: (invoice) => invoice.createdAt, cell: (invoice) => <DataTableDate iso={invoice.createdAt} /> },
    {
      id: "paid",
      header: "Paga em",
      sortable: true,
      sortValue: (invoice) => invoice.paidAt ?? "",
      cell: (invoice) =>
        invoice.paidAt ? (
          <DataTableDate iso={invoice.paidAt} />
        ) : (
          <Text as="span" variant="footnote" tone="tertiary">
            Não paga
          </Text>
        ),
    },
    {
      id: "amount",
      header: "Valor",
      align: "end",
      sortable: true,
      sortValue: (invoice) => invoice.totalCents,
      cell: (invoice) => <InvoiceMoney cents={invoice.totalCents} currency={invoice.currency} />,
    },
    {
      id: "status",
      header: "Situação",
      sortable: true,
      sortValue: (invoice) => invoice.status ?? "",
      cell: (invoice) => {
        const meta = invoiceMeta(invoice);
        return <DataTableStatus tone={meta.tone}>{meta.label}</DataTableStatus>;
      },
    },
  ];

  const invoiceActions = (invoice: Invoice) => {
    const items = [
      { id: "details", label: "Ver detalhes", icon: EyeIcon, onSelect: () => setOpenedInvoice(invoice) },
      ...(invoice.pdfUrl ? [{ id: "pdf", label: "Baixar o PDF", icon: DownloadSimpleIcon, onSelect: () => window.open(invoice.pdfUrl ?? "", "_blank", "noopener") }] : []),
      ...(invoice.hostedUrl ? [{ id: "online", label: "Ver a fatura online", icon: LinkIcon, onSelect: () => window.open(invoice.hostedUrl ?? "", "_blank", "noopener") }] : []),
    ];
    return (
      <DropdownMenu
        label={`Ações da fatura ${invoice.number ?? ""}`}
        triggerLabel={`Abrir ações da fatura ${invoice.number ?? ""}`}
        icon={<DotsThreeIcon weight="bold" />}
        size="sm"
        searchable={false}
        sections={[{ id: "actions", items }]}
      />
    );
  };

  const invoicesEmpty =
    invoices.length > 0 ? (
      <Text variant="footnote" tone="secondary">
        Nenhuma fatura com essa busca ou situação.
      </Text>
    ) : (
      <EmptyState icon={ReceiptIcon} size="sm" title="Nenhuma fatura por enquanto" description="As faturas aparecem aqui a cada cobrança da assinatura, com o PDF para baixar." />
    );

  const term = slugify(query.trim(), 80);
  const shownInvoices = invoices.filter((invoice) => {
    if (statusFilter !== "todas" && invoice.status !== statusFilter) return false;
    if (!term) return true;
    return slugify(`${invoice.number ?? ""} ${reasonOf(invoice.reason)} ${invoiceMeta(invoice).label} ${periodOf(invoice)}`, 400).includes(term);
  });

  const presentStatuses = [...new Set(invoices.map((invoice) => invoice.status ?? ""))].filter(Boolean);
  const filterSections: DropdownSection[] = [
    {
      id: "situacao",
      label: "Situação",
      items: [
        { id: "todas", label: "Todas", selected: statusFilter === "todas", keepOpen: true, onSelect: () => setStatusFilter("todas") },
        ...presentStatuses.map((status) => ({
          id: status,
          label: invoiceLabels[status]?.label ?? status,
          count: invoices.filter((invoice) => invoice.status === status).length,
          selected: statusFilter === status,
          keepOpen: true,
          onSelect: () => setStatusFilter(status),
        })),
      ],
    },
  ];

  const subscriptionMenu = (
    <DropdownMenu
      label="Ações da assinatura"
      triggerLabel="Abrir ações da assinatura"
      icon={<DotsThreeIcon weight="bold" />}
      size="sm"
      searchable={false}
      sections={[
        {
          id: "plano",
          items: [
            { id: "plano", label: shownPlan === "alliance" ? "Ver planos" : "Fazer upgrade", icon: RocketLaunchIcon, onSelect: () => setChoosing(true) },
            ...(state.hasPaymentMethod ? [{ id: "cartao", label: "Trocar cartão", icon: CreditCardIcon, onSelect: () => void openCardUpdate() }] : []),
          ],
        },
        ...(state.hasSubscription
          ? [
              {
                id: "assinatura",
                items: [
                  state.cancelAtPeriodEnd
                    ? { id: "retomar", label: "Retomar assinatura", icon: ArrowCounterClockwiseIcon, onSelect: () => void resume() }
                    : { id: "cancelar", label: "Cancelar assinatura", icon: ProhibitIcon, tone: "danger" as const, onSelect: () => setCancelling(true) },
                ],
              },
            ]
          : []),
      ]}
    />
  );

  /* A régua do ciclo pago: do começo (o fim menos os meses do ciclo) ao fim, com quanto já passou contado do agora que
     a página recebeu, para o servidor e o navegador desenharem o mesmo dia. */
  const cycleWindow = state.currentPeriodEnd
    ? (() => {
        const end = state.currentPeriodEnd;
        const start = subMonths(new Date(end), cycleMonths[paidCycle]).toISOString();
        const total = Math.max(1, differenceInCalendarDays(new Date(end), new Date(start)));
        const passed = Math.min(total, Math.max(0, differenceInCalendarDays(new Date(now), new Date(start))));
        return { start, end, total, passed, left: total - passed };
      })()
    : null;

  const people = (
    <span className={styles.seats}>
      <AvatarGroup>
        {seats.members.slice(0, FACES).map((member, index) => (
          <Avatar key={`${member.name}-${index}`} name={member.name} src={member.avatarUrl ?? undefined} size="xs" />
        ))}
      </AvatarGroup>
      <span>
        {seats.limit === null ? `${used} ${used === 1 ? "pessoa" : "pessoas"}` : `${used} de ${seats.limit}`}
        {extra > 0 ? `, ${extra} fora da foto` : ""}
      </span>
    </span>
  );

  return (
    <SettingsPage ai={ai}>
      {/* O acesso rebaixado numa faixa discreta de ponta a ponta, grudada no topo, acima do título (a pedido, 2026-12-06). */}
      {downgraded && (
        <p className={styles.notice} role="status">
          <WarningCircleIcon aria-hidden="true" />
          O acesso está no plano gratuito até o pagamento ser regularizado.
        </p>
      )}

      {/* As ações no topo fixo, no padrão do site (2026-12-06, a pedido): trocar o cartão na variante secundária e o
          plano, a principal. Cancelar e retomar ficam no pé do cartão da assinatura, discretos. */}
      {state.canManage && (
        <HeaderSlot position="action">
          {state.hasPaymentMethod && !cardSetup && <HeaderAction variant="secondary" label="Trocar cartão" full icon={CreditCardIcon} loading={working === "card"} onClick={() => void openCardUpdate()} />}
          <HeaderAction label={shownPlan === "alliance" ? "Ver planos" : "Fazer upgrade"} full icon={RocketLaunchIcon} onClick={() => setChoosing(true)} />
        </HeaderSlot>
      )}

      {/* A assinatura em informação, e não em tabela (a pedido, 2026-12-06: "deixe em informação mesmo, mas tenta fugir
          do genérico"), na moldura fina da tabela de faturas para as duas lerem juntas: o plano com a marca, os selos
          e o preço grande; a régua do ciclo pago, com quanto já passou e quanto falta; e a faixa dos dados. */}
      <section className={styles.invoices} aria-labelledby="plano-assinatura">
        <Text as="h2" id="plano-assinatura" variant="headline" weight="semibold">
          Assinatura
        </Text>
        <div className={styles.plan}>
          <div className={styles.planTop}>
            <span className={styles.planMark}>
              <Logo variant="icon" height={40} label="Specular" />
            </span>
            <div className={styles.planName}>
              <span className={styles.planNameRow}>
                <Text as="span" variant="headline" weight="semibold">
                  {currentPlan.name}
                </Text>
                <DataTableStatus tone={status.tone}>{status.label}</DataTableStatus>
                {scheduled && <DataTableStatus tone="warning">Cancelamento agendado</DataTableStatus>}
              </span>
              <Text as="p" variant="footnote" tone="secondary">
                {currentPlan.description}
              </Text>
            </div>
            <p className={styles.planPrice}>
              <span className={styles.planAmount}>
                <strong>{`R$ ${formatPrice(monthly)}`}</strong>
                <span>/mês</span>
              </span>
            </p>
            {state.canManage && <span className={styles.planMenu}>{subscriptionMenu}</span>}
          </div>

          {cycleWindow && (
            <div className={styles.cycle}>
              <div className={styles.cycleLabels}>
                <Text as="span" variant="caption1" tone="secondary">
                  {shortDate(cycleWindow.start)}
                </Text>
                <Text as="span" variant="caption1" tone="secondary">
                  {shortDate(cycleWindow.end)}
                </Text>
              </div>
              <Progress value={cycleWindow.passed} max={cycleWindow.total} size="xs" tone={scheduled ? "warning" : "accent"} aria-label={`${cycleWindow.passed} de ${cycleWindow.total} dias do ciclo`} />
            </div>
          )}

          <dl className={styles.stats}>
            <div>
              <dt>Ciclo</dt>
              <dd>{state.cycle ? cycleNames[state.cycle] : "Sem ciclo"}</dd>
            </div>
            <div>
              <dt>{state.status === "trialing" && state.trialEnd ? "Teste termina em" : periodLabel}</dt>
              <dd>{state.status === "trialing" && state.trialEnd ? longDate(state.trialEnd) : state.currentPeriodEnd ? longDate(state.currentPeriodEnd) : "Sem data"}</dd>
            </div>
            <div>
              <dt>Cartão</dt>
              <dd>
                {state.hasPaymentMethod ? (
                  <>
                    <Image src={`/brands/cards/${brandFile(state.paymentBrand)}.svg`} alt={brandName(state.paymentBrand)} width={32} height={20} unoptimized className={styles.cardBrand} />
                    <span className={styles.cardDigits}>•••• {state.paymentLast4 ?? ""}</span>
                  </>
                ) : (
                  "Nenhum cartão"
                )}
              </dd>
            </div>
            <div>
              <dt>{seats.limit === null ? "Pessoas no time" : "Pessoas do plano"}</dt>
              <dd>{people}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* As faturas direto na tabela, sem cartão em volta: a tabela já tem a moldura dela. O título solto em cima
          organiza a página (a pedido, 2026-12-06). */}
      <section className={styles.invoices} aria-labelledby="plano-faturas">
        <Text as="h2" id="plano-faturas" variant="headline" weight="semibold">
          Faturas
        </Text>
        {invoices.length > 0 && (
          <PageToolbar
            search={{ value: query, onChange: setQuery, placeholder: "Buscar por número, motivo ou período", label: "Buscar nas faturas" }}
            filters={filterSections}
            activeFilters={statusFilter === "todas" ? [] : [{ id: "situacao", label: invoiceLabels[statusFilter]?.label ?? statusFilter, icon: ReceiptIcon, onClear: () => setStatusFilter("todas") }]}
            view={{ value: view, onChange: (next) => setView(next === "cards" ? "cards" : "table"), label: "Jeito de ver as faturas", options: [{ value: "table", label: "Tabela", icon: <TableIcon /> }, { value: "cards", label: "Cartões", icon: <CardsIcon /> }] }}
          />
        )}
        {asTable ? (
          <DataTable label="Faturas da assinatura" rows={shownInvoices} rowKey={(invoice) => invoice.id} columns={columns} actions={invoiceActions} onRowClick={setOpenedInvoice} empty={invoicesEmpty} />
        ) : shownInvoices.length === 0 ? (
          invoicesEmpty
        ) : (
          <ul className={styles.invoiceGrid}>
            {shownInvoices.map((invoice) => {
              const meta = invoiceMeta(invoice);
              return (
                <li key={invoice.id}>
                  <Card
                    as="article"
                    flush
                    heading="h3"
                    title={`Fatura ${invoice.number ?? "sem número"}`}
                    icon={
                      <span className={styles.invoiceSwatch}>
                        <ReceiptIcon weight="fill" />
                      </span>
                    }
                    action={invoiceActions(invoice)}
                  >
                    <button type="button" className={styles.invoiceButton} onClick={() => setOpenedInvoice(invoice)} aria-label={`Ver os detalhes da fatura ${invoice.number ?? "sem número"}`}>
                      <Text as="span" variant="title3" weight="semibold">
                        {formatMoney(invoice.totalCents, invoice.currency)}
                      </Text>
                      <span className={styles.invoiceFacts}>
                        <span>{reasonOf(invoice.reason)}</span>
                        <span>{periodOf(invoice)}</span>
                      </span>
                      <span className={styles.invoiceFoot}>
                        <span className={styles.invoiceDates}>
                          Emitida em {shortDate(invoice.createdAt)}
                          {invoice.paidAt ? `, paga em ${shortDate(invoice.paidAt)}` : ", não paga"}
                        </span>
                        <Badge tone={meta.tone} size="sm">
                          {meta.label}
                        </Badge>
                      </span>
                    </button>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Trocar o cartão numa janela (a pedido, 2026-12-06), e não aberto dentro do cartão da assinatura. */}
      <Dialog open={cardSetup !== null} onClose={() => setCardSetup(null)} label="Trocar cartão" size="sm" surface="solid" focusOnOpen={false}>
        <DialogHeader title="Trocar cartão" description="As próximas cobranças da assinatura passam a usar o cartão novo." onClose={() => setCardSetup(null)} />
        {cardSetup && (
          <div className={styles.cardBody}>
            <PaymentForm
              clientSecret={cardSetup.clientSecret}
              mode="setup"
              submitLabel="Salvar cartão"
              pendingLabel="Salvando"
              onConfirmed={confirmCard}
            />
          </div>
        )}
      </Dialog>

      {openedInvoice && <InvoiceDetails invoice={openedInvoice} planName={currentPlan.name} onClose={() => setOpenedInvoice(null)} />}

      <PlanDialog
        open={choosing}
        state={state}
        onClose={() => setChoosing(false)}
        onSubscribed={() => {
          setChoosing(false);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={cancelling}
        pending={working === "cancel"}
        tone="danger"
        title="Cancelar a assinatura?"
        description={`Você continua com o ${currentPlan.name} até ${state.currentPeriodEnd ? longDate(state.currentPeriodEnd) : "o fim do período já pago"}, e depois a conta volta ao plano gratuito. Dá para retomar até lá.`}
        confirmLabel="Cancelar assinatura"
        pendingLabel="Cancelando"
        cancelLabel="Manter assinatura"
        onClose={() => setCancelling(false)}
        onConfirm={() => void cancel()}
      />
    </SettingsPage>
  );
}

const reasonLabels: Record<string, string> = {
  subscription_create: "Início da assinatura",
  subscription_cycle: "Renovação do ciclo",
  subscription_update: "Mudança de plano",
  subscription_threshold: "Limite da assinatura",
  manual: "Cobrança avulsa",
  upcoming: "Próxima cobrança",
};

/** Por que a fatura saiu, em palavras. */
const reasonOf = (reason: string | null) => (reason ? (reasonLabels[reason] ?? "Cobrança da assinatura") : "Cobrança da assinatura");

const shortDate = (value: string) => format(new Date(value), "d MMM. yyyy", { locale: ptBR, in: tz(TIMEZONE) });

/** O período coberto, como "23 nov. 2026 a 23 dez. 2026". */
const periodOf = (invoice: Pick<Invoice, "periodStart" | "periodEnd">) =>
  invoice.periodStart && invoice.periodEnd ? `${shortDate(invoice.periodStart)} a ${shortDate(invoice.periodEnd)}` : "Sem período";

function invoiceMeta(invoice: Invoice) {
  return invoiceLabels[invoice.status ?? ""] ?? { label: invoice.status ?? "Desconhecida", tone: "neutral" as const };
}

function InvoiceMoney({ cents, currency }: { cents: number; currency: string }) {
  return currency.toUpperCase() === "BRL" ? (
    <DataTableMoney cents={cents} />
  ) : (
    <Text as="span" variant="footnote" weight="semibold">
      {formatMoney(cents, currency)}
    </Text>
  );
}

/**
 * O detalhe de uma fatura na janela em segmentos (2026-12-06, a pedido: "fatura precisa abrir modal de detalhes"), a
 * mesma da chave de API, do webhook e do domínio: a identidade com o número, o total, o período, quando saiu e quando
 * foi paga, e a situação; o **Resumo** com os valores, as datas, o motivo e para quem saiu; e os **Itens**, o que foi
 * cobrado. Baixar o PDF e ver a fatura online moram no pé da coluna.
 */
function InvoiceDetails({ invoice, planName, onClose }: { invoice: Invoice; planName: string; onClose: () => void }) {
  const meta = invoiceMeta(invoice);
  const money = (cents: number) => formatMoney(cents, invoice.currency);
  const title = `Fatura ${invoice.number ?? "sem número"}`;

  const summary = (
    <WindowFields
      sections={[
        {
          title: "Valores",
          fields: [
            { label: "Subtotal", value: money(invoice.subtotalCents) },
            { label: "Impostos", value: money(invoice.taxCents) },
            { label: "Total", value: money(invoice.totalCents), strong: true },
            { label: "Pago", value: money(invoice.paidCents) },
            ...(invoice.remainingCents > 0 ? [{ label: "Em aberto", value: money(invoice.remainingCents), span: 2 as const }] : []),
          ],
        },
        {
          title: "Datas",
          fields: [
            { label: "Período", value: periodOf(invoice), span: 2 },
            { label: "Emitida em", value: longDate(invoice.createdAt), span: 2 },
            { label: "Paga em", value: invoice.paidAt ? longDate(invoice.paidAt) : "Não paga", span: 2 },
            ...(invoice.dueAt ? [{ label: "Vencimento", value: longDate(invoice.dueAt), span: 2 as const }] : []),
          ],
        },
        {
          title: "Cobrança",
          fields: [
            { label: "Motivo", value: reasonOf(invoice.reason), span: 2 },
            { label: "Plano", value: planName, span: 2 },
            { label: "Tentativas de cobrança", value: String(invoice.attempts), span: 2 },
            ...(invoice.customerName || invoice.customerEmail ? [{ label: "Para", value: [invoice.customerName, invoice.customerEmail].filter(Boolean).join(", "), span: 2 as const }] : []),
            { label: "Identificador", value: <code>{invoice.id}</code>, span: "total" },
          ],
        },
      ]}
    />
  );

  const lines = (
    <DataTable
      label={`Itens da ${title}`}
      rows={invoice.lines}
      rowKey={(line) => line.id}
      columns={[
        { id: "description", header: "Item", cell: (line) => <DataTableTitle title={line.description ?? planName} caption={periodOf(line)} /> },
        { id: "quantity", header: "Qtd.", align: "end", cell: (line) => <Text as="span" variant="footnote">{line.quantity ?? 1}</Text> },
        { id: "amount", header: "Valor", align: "end", cell: (line) => <InvoiceMoney cents={line.amountCents} currency={invoice.currency} /> },
      ]}
      empty={
        <Text variant="footnote" tone="secondary">
          Nenhum item nesta fatura.
        </Text>
      }
    />
  );

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Fatura"
      title={title}
      identity={
        <WindowIdentity
          media={<ReceiptIcon />}
          title={title}
          pills={
            <WindowPill tone="value" icon={WalletIcon}>
              {money(invoice.totalCents)}
            </WindowPill>
          }
          lines={[
            { icon: CalendarBlankIcon, label: periodOf(invoice) },
            { icon: ReceiptIcon, label: `Emitida em ${shortDate(invoice.createdAt)}` },
            { icon: CheckCircleIcon, label: invoice.paidAt ? `Paga em ${shortDate(invoice.paidAt)}` : "Ainda não paga" },
          ]}
          badges={<DataTableStatus tone={meta.tone}>{meta.label}</DataTableStatus>}
        />
      }
      segments={[
        { id: "summary", label: "Resumo", icon: InfoIcon, content: summary },
        { id: "lines", label: "Itens", icon: ListBulletsIcon, count: invoice.lines.length, content: lines },
      ]}
      actions={[
        ...(invoice.pdfUrl ? [{ label: "Baixar o PDF", icon: DownloadSimpleIcon, onClick: () => window.open(invoice.pdfUrl ?? "", "_blank", "noopener") }] : []),
        ...(invoice.hostedUrl ? [{ label: "Ver a fatura online", icon: LinkIcon, onClick: () => window.open(invoice.hostedUrl ?? "", "_blank", "noopener") }] : []),
      ]}
    />
  );
}

/* As bandeiras que o Stripe devolve e que têm selo em `public/brands/cards` (baixados em 2026-12-06 do pacote
   aaronfagan/svg-credit-card-payment-icons, Apache 2.0, a pedido); as outras caem no selo genérico. */
const cardBrands: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  american_express: "American Express",
  discover: "Discover",
  diners: "Diners Club",
  diners_club: "Diners Club",
  jcb: "JCB",
  unionpay: "UnionPay",
  elo: "Elo",
  hipercard: "Hipercard",
};

const brandFiles: Record<string, string> = { american_express: "amex", diners_club: "diners" };

const brandKey = (brand: string | null) => (brand ?? "").toLowerCase().replace(/\s+/g, "_");

/** O arquivo do selo da bandeira, ou o genérico quando a bandeira não tem selo. */
const brandFile = (brand: string | null) => {
  const key = brandKey(brand);
  return cardBrands[key] ? (brandFiles[key] ?? key) : "generic";
};

/** O nome da bandeira como ela se escreve, para o texto alternativo do selo. */
const brandName = (brand: string | null) => cardBrands[brandKey(brand)] ?? "Cartão";
