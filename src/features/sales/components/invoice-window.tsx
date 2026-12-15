"use client";

import { AccountMark } from "@/features/finance/components/account-mark";
import { BankIcon, CalendarBlankIcon, CheckIcon, CoinsIcon, CreditCardIcon, InfoIcon, ListBulletsIcon, ReceiptIcon, ShoppingCartIcon, UserIcon } from "@/components/ui/icon";
import { addDays, addMonths, format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { emptyOptionMedia, installmentsMedia, methodOption } from "@/features/finance/components/option-icon";
import { callAction } from "@/lib/action";
import { houseDay } from "@/lib/utils/day";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { createInvoiceAction } from "../actions";
import { paymentMethodValues, salesLimits } from "../schemas";
import { quantityLabel, toInvoice, type CatalogKind, type InvoiceKind, type SalesDocument, type SalesLookups } from "../types";
import { unitKind } from "@/features/catalog/units";
import { blankLine, CopyLines, draftLineTotal, LineEditor, TotalsSummary, type CopyLine, type DraftLine } from "./form-parts";

type Step = "invoice" | "items" | "billing";
type Method = (typeof paymentMethodValues)[number];

const methodOptions = paymentMethodValues.map(methodOption);
const installmentOptions = Array.from({ length: 24 }, (_, index) => ({ value: index + 1, label: index === 0 ? "À vista" : `${index + 1} parcelas`, media: installmentsMedia(index + 1) }));
const kindOptions = [
  { value: "nfse" as const, label: "NFS-e, serviço" },
  { value: "nfe" as const, label: "NF-e, produto" },
];
const NO_CATEGORY = "__sem__";
const fieldSteps: Record<string, Step> = { clientId: "invoice", title: "invoice", kind: "invoice", issuedOn: "invoice", notes: "invoice", lines: "items", discount: "billing", firstDueDate: "billing", installments: "billing", paymentMethod: "billing", accountId: "billing", categoryId: "billing" };

/** NF-e é de produto e NFS-e é de serviço (2026-12-10): o banco recusa a linha do outro tipo. */
const lineKindOf = (kind: InvoiceKind): CatalogKind => (kind === "nfe" ? "product" : "service");

/** A nota do pedido começa pelo que ainda falta faturar: produto primeiro, porque é ele que sai na entrega. */
const guessKind = (order: SalesDocument): InvoiceKind => (order.lines.some((line) => line.kind === "product" && toInvoice(line) > 0) ? "nfe" : "nfse");

/** As parcelas previstas: o total repartido, com a sobra dos centavos na última, como o banco faz. */
function plan(total: number, count: number, firstDue: string) {
  const base = Math.floor(total / count);
  return Array.from({ length: count }, (_, index) => ({ number: index + 1, amount: base + (index === count - 1 ? total - base * count : 0), due: format(addMonths(parseISO(firstDue), index), "dd/MM/yyyy") }));
}

export type InvoiceWindowProps = { lookups: SalesLookups; order: SalesDocument | null; onClose: () => void };

/**
 * Faturar (a nota do pedido) ou a nota avulsa (2026-12-09), na janela em segmentos da casa. A nota é registrada aqui e
 * espera a conciliação fiscal; o título a receber nasce junto, com as parcelas que o segmento **Cobrança** mostra.
 * Do pedido, os itens partem do que falta faturar e o desconto do pedido é repartido pelo banco na proporção.
 */
export function InvoiceWindow({ lookups, order, onClose }: InvoiceWindowProps) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const today = houseDay();
  const defaultAccount = lookups.accounts.find((account) => account.isDefault) ?? lookups.accounts[0];
  const allRows: CopyLine[] = (order?.lines ?? []).map((line) => ({ line, max: toInvoice(line), hint: `Falta faturar ${quantityLabel(toInvoice(line))} de ${quantityLabel(line.quantity)}, entregue ${quantityLabel(line.delivered)}` }));

  const [step, setStep] = useState<Step>("invoice");
  const [kind, setKind] = useState<InvoiceKind>(order ? guessKind(order) : "nfse");
  const lineKind = lineKindOf(kind);
  /* Do pedido, só as linhas do tipo da nota: o pedido mistura produto e serviço, e cada um vai na nota dele. */
  const rows = allRows.filter((row) => row.line.kind === lineKind);
  const [clientId, setClientId] = useState(order?.client.id ?? "");
  const [title, setTitle] = useState(order?.title ?? "");
  const [issuedOn, setIssuedOn] = useState(today);
  const [firstDue, setFirstDue] = useState(format(addDays(new Date(), 7), "yyyy-MM-dd"));
  const [installments, setInstallments] = useState(order?.installments ?? 1);
  const [method, setMethod] = useState<Method>(order?.paymentMethod ?? "pix");
  const [accountId, setAccountId] = useState(defaultAccount?.id ?? "");
  const [categoryId, setCategoryId] = useState(NO_CATEGORY);
  const [notes, setNotes] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>(() => Object.fromEntries(allRows.map((row) => [row.line.id, row.max])));
  const [lines, setLines] = useState<DraftLine[]>(() => [blankLine(lineKind)]);

  /* Trocar o tipo da nota avulsa tira as linhas do outro tipo, e sobra ao menos uma em branco do tipo novo. */
  const changeKind = (next: InvoiceKind) => {
    setKind(next);
    if (order) return;
    const kept = lines.filter((line) => unitKind(line.unit) === lineKindOf(next));
    setLines(kept.length > 0 ? kept : [blankLine(lineKindOf(next))]);
  };
  const [discount, setDiscount] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const client = order ? null : (lookups.clients.find((candidate) => candidate.id === clientId) ?? null);
  const subtotal = order ? rows.reduce((sum, row) => sum + Math.round((quantities[row.line.id] ?? 0) * row.line.unitPrice), 0) : lines.reduce((sum, line) => sum + draftLineTotal(line), 0);
  /* Uma prévia: o banco reparte o desconto do pedido na proporção, e a nota que fecha o pedido leva o resto. */
  const discountCents = order ? (order.subtotal > 0 ? Math.round((order.discount * subtotal) / order.subtotal) : 0) : Number(discount || 0);
  const total = Math.max(0, subtotal - discountCents);
  const parcels = plan(total, installments, firstDue);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const common = { kind, issuedOn, firstDueDate: firstDue, installments, paymentMethod: method, accountId: accountId || null, categoryId: categoryId === NO_CATEGORY ? null : categoryId, notes };
    const result = order
      ? await callAction(createInvoiceAction({ source: "order", orderId: order.id, lines: rows.map((row) => ({ lineId: row.line.id, quantity: quantities[row.line.id] ?? 0 })), ...common }))
      : await callAction(
          createInvoiceAction({
            source: "free",
            clientId,
            title,
            discount: Number(discount || 0),
            lines: lines.map((line) => ({ catalogItemId: line.catalogItemId, name: line.name, description: "", unit: line.unit, quantity: line.quantity, unitPrice: Number(line.unitPrice || 0) })),
            ...common,
          }),
        );
    setSaving(false);
    if (!result.ok) {
      setError({ message: result.error, field: result.field });
      const target = result.field ? fieldSteps[result.field.split(".")[0] ?? ""] : undefined;
      if (target) setStep(target);
      return;
    }
    toast({ title: "Nota registrada", description: "O título a receber nasceu junto. A nota espera a conciliação com o número oficial.", tone: "success" });
    onClose();
    router.refresh();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void save();
  };

  const close = () => {
    if (!saving) onClose();
  };

  const action = order ? "Faturar" : "Registrar nota";
  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : action, icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };

  const errorOf = (field: string) => (error?.field === field ? error.message : undefined);
  const known = Boolean(error?.field && error.field.split(".")[0]! in fieldSteps && !error.field.startsWith("lines"));
  const clientOptions = lookups.clients.map((candidate) => ({ value: candidate.id, label: candidate.company ?? candidate.name, caption: candidate.company ? candidate.name : undefined, media: <Avatar name={candidate.name} src={candidate.avatarUrl ?? undefined} size="xs" /> }));

  const invoiceSegment = (
    <WindowForm>
      <WindowFormSection title="Nota">
        <SegmentedControl<InvoiceKind> label="Tipo da nota" options={kindOptions} value={kind} onChange={changeKind} />
        {!order && (
          <>
            <Field label="Cliente" required revealError error={errorOf("clientId")}>
              <Select<string> label="Cliente" options={clientOptions} value={clientId || undefined} placeholder="Escolha o cliente" searchable searchPlaceholder="Buscar cliente" disabled={saving} onChange={setClientId} />
            </Field>
            <Field label="Título" required revealError error={errorOf("title")}>
              <Input type="text" value={title} maxLength={salesLimits.title} placeholder="Do que é a venda" disabled={saving} onChange={(event) => setTitle(event.target.value)} />
            </Field>
          </>
        )}
        <Field label="Emissão" required revealError error={errorOf("issuedOn")}>
          <DatePicker value={parseISO(issuedOn)} max={parseISO(today)} disabled={saving} onChange={(next) => setIssuedOn(next ? format(next, "yyyy-MM-dd") : today)} />
        </Field>
        <Field label="Observações" revealError error={errorOf("notes")}>
          <Textarea rows={3} value={notes} maxLength={salesLimits.notes} placeholder="Informações complementares da nota" disabled={saving} onChange={(event) => setNotes(event.target.value)} />
        </Field>
      </WindowFormSection>
    </WindowForm>
  );

  const itemsSegment = (
    <WindowForm>
      <WindowFormSection>
        {order ? (
          rows.length > 0 ? (
            <CopyLines rows={rows} values={quantities} disabled={saving} onChange={setQuantities} />
          ) : (
            <WindowFormAlert>{kind === "nfe" ? "Este pedido não tem produto. Os serviços dele vão numa NFS-e." : "Este pedido não tem serviço. Os produtos dele vão numa NF-e."}</WindowFormAlert>
          )
        ) : (
          <LineEditor lines={lines} catalog={lookups.catalog} only={lineKind} disabled={saving} onChange={setLines} />
        )}
      </WindowFormSection>
    </WindowForm>
  );

  const billingSegment = (
    <WindowForm>
      <WindowFormSection title="Título a receber">
        <WindowFormRow>
          <Field label="Forma" required revealError error={errorOf("paymentMethod")}>
            <Select<Method> label="Forma de pagamento" options={methodOptions} value={method} disabled={saving} onChange={setMethod} />
          </Field>
          <Field label="Parcelas" required revealError error={errorOf("installments")}>
            <Select<number> label="Parcelas" options={installmentOptions} value={installments} disabled={saving} onChange={setInstallments} />
          </Field>
        </WindowFormRow>
        <WindowFormRow>
          <Field label="Primeiro vencimento" required revealError error={errorOf("firstDueDate")}>
            <DatePicker value={parseISO(firstDue)} min={parseISO(issuedOn)} disabled={saving} onChange={(next) => setFirstDue(next ? format(next, "yyyy-MM-dd") : firstDue)} />
          </Field>
          {!order && (
            <Field label="Desconto" revealError error={errorOf("discount")}>
              <Input type="text" mask="currency" inputMode="numeric" value={discount} placeholder="0,00" disabled={saving} onChange={(event) => setDiscount(onlyDigits(event.target.value))} />
            </Field>
          )}
        </WindowFormRow>
        <WindowFormRow>
          <Field label="Conta de entrada" revealError error={errorOf("accountId")}>
            <Select<string> label="Conta" options={lookups.accounts.map((account) => ({ value: account.id, label: account.name, media: <AccountMark account={account} /> }))} value={accountId || undefined} disabled={saving} onChange={setAccountId} />
          </Field>
          <Field label="Categoria" revealError error={errorOf("categoryId")}>
            <Select<string> label="Categoria" options={[{ value: NO_CATEGORY, label: "Sem categoria", media: emptyOptionMedia() }, ...lookups.categories.map((category) => ({ value: category.id, label: category.name }))]} value={categoryId} disabled={saving} onChange={setCategoryId} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>
      <WindowFormSection title="Fechamento">
        <TotalsSummary subtotal={subtotal} discount={discountCents} extra={parcels.length > 1 ? parcels.map((parcel) => ({ label: `Parcela ${parcel.number}, ${parcel.due}`, value: formatMoney(parcel.amount) })) : [{ label: `Vencimento ${parcels[0]?.due ?? ""}`, value: "À vista" }]} />
      </WindowFormSection>
    </WindowForm>
  );

  const who = order ? order.client : client ? { name: client.name, company: client.company ?? undefined, avatarUrl: client.avatarUrl } : null;

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow="Nota fiscal"
      title={order ? `Faturar ${order.number}` : "Nova nota"}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      segment={step}
      onSegmentChange={(id) => setStep(id as Step)}
      identity={
        <WindowIdentity
          media={<Avatar name={who?.name ?? "Cliente"} src={who?.avatarUrl ?? undefined} size="md" />}
          title={order ? order.title : title || "Nota sem título"}
          pills={
            <>
              <WindowPill icon={ReceiptIcon}>{kind === "nfe" ? "NF-e" : "NFS-e"}</WindowPill>
              <WindowPill tone="value" icon={CoinsIcon}>
                {formatMoney(total)}
              </WindowPill>
            </>
          }
          lines={[
            { icon: UserIcon, label: who ? (who.company ?? who.name) : "Escolha o cliente" },
            ...(order ? [{ icon: ShoppingCartIcon, label: `Do pedido ${order.number}` }] : []),
            { icon: CreditCardIcon, label: installments > 1 ? `Em ${installments}x` : "À vista" },
            { icon: CalendarBlankIcon, label: `Primeiro vencimento ${format(parseISO(firstDue), "dd/MM/yyyy")}` },
            { icon: BankIcon, label: lookups.accounts.find((account) => account.id === accountId)?.name ?? "Conta padrão" },
          ]}
        />
      }
      segments={[
        { id: "invoice", label: "Nota", icon: InfoIcon, content: invoiceSegment },
        { id: "items", label: "Itens", icon: ListBulletsIcon, count: order ? rows.filter((row) => (quantities[row.line.id] ?? 0) > 0).length : lines.length, content: itemsSegment },
        { id: "billing", label: "Cobrança", icon: CoinsIcon, content: billingSegment },
      ]}
      footer={
        <>
          {error && !known && <WindowFormAlert>{error.message}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={total <= 0 || (!order && !clientId)}>
            {saving ? "Salvando" : action}
          </Button>
        </>
      }
    />
  );
}
