"use client";

import { CalendarBlankIcon, CheckIcon, CoinsIcon, CreditCardIcon, FileTextIcon, InfoIcon, ListBulletsIcon, ShoppingCartIcon, UserIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { installmentsMedia, methodOption } from "@/features/finance/components/option-icon";
import { callAction } from "@/lib/action";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { orderFromQuoteAction, saveOrderAction } from "../actions";
import { paymentMethodValues, salesLimits } from "../schemas";
import type { SalesDocument, SalesLookups } from "../types";
import { blankLine, draftLineTotal, LineEditor, TotalsSummary, type DraftLine } from "./form-parts";

type Step = "order" | "items" | "payment";
type Method = (typeof paymentMethodValues)[number];

const BLANK = "__branco__";
const methodOptions = paymentMethodValues.map(methodOption);
const installmentOptions = Array.from({ length: 24 }, (_, index) => ({ value: index + 1, label: index === 0 ? "À vista" : `${index + 1} parcelas`, media: installmentsMedia(index + 1) }));

/* O campo que o servidor recusou abre o segmento onde ele mora. */
const fieldSteps: Record<string, Step> = { title: "order", clientId: "order", deliveryDate: "order", notes: "order", quoteId: "order", lines: "items", discount: "payment", installments: "payment", paymentMethod: "payment" };

export type OrderFormWindowProps = { lookups: SalesLookups; order: SalesDocument | null; onClose: () => void };

/**
 * Novo pedido, pedido gerado de um orçamento aprovado ou edição de um pedido ainda intocado (2026-12-09), na janela em
 * segmentos da casa no modo formulário. **Pedido** diz de quem e de onde ele começa; **Itens** é o editor de linhas,
 * com o estoque disponível de cada item; **Pagamento** é a forma, as parcelas e o desconto. Começar de um orçamento é
 * o "copiar para" do B1: as linhas, o desconto e o pagamento vêm dele, e o pedido nasce pronto.
 */
export function OrderFormWindow({ lookups, order, onClose }: OrderFormWindowProps) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<Step>("order");
  const [quoteId, setQuoteId] = useState(BLANK);
  const [clientId, setClientId] = useState(order?.client.id ?? "");
  const [title, setTitle] = useState(order?.title ?? "");
  const [deliveryDate, setDeliveryDate] = useState<string | null>(order?.keyDate ?? null);
  const [notes, setNotes] = useState(order?.notes ?? "");
  const [lines, setLines] = useState<DraftLine[]>(
    order
      ? order.lines.map((line) => ({ key: line.id, catalogItemId: line.catalogItemId, name: line.name, unit: line.unit, quantity: line.quantity, unitPrice: String(line.unitPrice) }))
      : [blankLine()],
  );
  const [method, setMethod] = useState<Method>(order?.paymentMethod ?? "pix");
  const [installments, setInstallments] = useState(order?.installments ?? 1);
  const [discount, setDiscount] = useState(order && order.discount > 0 ? String(order.discount) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const fromQuote = quoteId !== BLANK ? (lookups.quotes.find((quote) => quote.id === quoteId) ?? null) : null;
  const client = lookups.clients.find((candidate) => candidate.id === clientId) ?? null;
  const subtotal = lines.reduce((sum, line) => sum + draftLineTotal(line), 0);
  const discountCents = Number(discount || 0);
  const total = Math.max(0, subtotal - discountCents);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = fromQuote
      ? await callAction(orderFromQuoteAction({ quoteId: fromQuote.id }))
      : await callAction(
          saveOrderAction({
            id: order?.id ?? null,
            title,
            clientId,
            deliveryDate,
            discount: discountCents,
            installments,
            paymentMethod: method,
            notes,
            lines: lines.map((line) => ({ catalogItemId: line.catalogItemId, name: line.name, description: "", unit: line.unit, quantity: line.quantity, unitPrice: Number(line.unitPrice || 0) })),
          }),
        );
    setSaving(false);
    if (!result.ok) {
      setError({ message: result.error, field: result.field });
      const target = result.field ? fieldSteps[result.field.split(".")[0] ?? ""] : undefined;
      if (target) setStep(target);
      return;
    }
    toast({ title: order ? "Pedido salvo" : "Pedido criado", description: fromQuote ? `Gerado do orçamento ${fromQuote.number}.` : "Ele segue pela entrega e pela nota até o recebimento.", tone: "success" });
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

  const action = order ? "Salvar pedido" : fromQuote ? "Gerar pedido" : "Criar pedido";
  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : action, icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };

  const errorOf = (field: string) => (error?.field === field ? error.message : undefined);
  const known = Boolean(error?.field && error.field.split(".")[0]! in fieldSteps && error.field !== "lines");

  const quoteOptions = [{ value: BLANK, label: "Pedido em branco", caption: "Escolher cliente e itens aqui" }, ...lookups.quotes.map((quote) => ({ value: quote.id, label: `${quote.number}, ${quote.title}`, caption: quote.clientName }))];
  const clientOptions = lookups.clients.map((candidate) => ({ value: candidate.id, label: candidate.company ?? candidate.name, caption: candidate.company ? candidate.name : undefined, media: <Avatar name={candidate.name} src={candidate.avatarUrl ?? undefined} size="xs" /> }));

  const orderSegment = (
    <WindowForm>
      {!order && lookups.quotes.length > 0 && (
        <WindowFormSection title="Origem">
          <Field label="Começar de" revealError error={errorOf("quoteId")}>
            <Select<string> label="Começar de" options={quoteOptions} value={quoteId} searchable searchPlaceholder="Buscar orçamento" disabled={saving} onChange={setQuoteId} />
          </Field>
        </WindowFormSection>
      )}
      {fromQuote ? (
        <WindowFormSection>
          <WindowFormAlert>As linhas, o desconto, as parcelas e a forma de pagamento vêm do orçamento {fromQuote.number}. Depois de gerado, o pedido pode ser editado enquanto nada for entregue nem faturado.</WindowFormAlert>
        </WindowFormSection>
      ) : (
        <WindowFormSection title="Pedido">
          <Field label="Cliente" required revealError error={errorOf("clientId")}>
            <Select<string> label="Cliente" options={clientOptions} value={clientId || undefined} placeholder="Escolha o cliente" searchable searchPlaceholder="Buscar cliente" disabled={saving} onChange={setClientId} />
          </Field>
          <Field label="Título" required revealError error={errorOf("title")}>
            <Input type="text" name="title" value={title} maxLength={salesLimits.title} placeholder="Do que é o pedido" disabled={saving} onChange={(event) => setTitle(event.target.value)} />
          </Field>
          <Field label="Data de entrega" revealError error={errorOf("deliveryDate")}>
            <DatePicker value={deliveryDate ? parseISO(deliveryDate) : undefined} disabled={saving} onChange={(value) => setDeliveryDate(value ? format(value, "yyyy-MM-dd") : null)} />
          </Field>
          <Field label="Observações" revealError error={errorOf("notes")}>
            <Textarea name="notes" rows={3} value={notes} maxLength={salesLimits.notes} placeholder="O que a equipe precisa saber para produzir e entregar" disabled={saving} onChange={(event) => setNotes(event.target.value)} />
          </Field>
        </WindowFormSection>
      )}
    </WindowForm>
  );

  const itemsSegment = (
    <WindowForm>
      <WindowFormSection>
        <LineEditor lines={lines} catalog={lookups.catalog} disabled={saving} onChange={setLines} />
      </WindowFormSection>
    </WindowForm>
  );

  const paymentSegment = (
    <WindowForm>
      <WindowFormSection title="Pagamento">
        <WindowFormRow>
          <Field label="Forma" required revealError error={errorOf("paymentMethod")}>
            <Select<Method> label="Forma de pagamento" options={methodOptions} value={method} disabled={saving} onChange={setMethod} />
          </Field>
          <Field label="Parcelas" required revealError error={errorOf("installments")}>
            <Select<number> label="Parcelas" options={installmentOptions} value={installments} disabled={saving} onChange={setInstallments} />
          </Field>
        </WindowFormRow>
        <Field label="Desconto" revealError error={errorOf("discount")}>
          <Input type="text" name="discount" mask="currency" inputMode="numeric" value={discount} placeholder="0,00" disabled={saving} onChange={(event) => setDiscount(onlyDigits(event.target.value))} />
        </Field>
      </WindowFormSection>
      <WindowFormSection title="Fechamento">
        <TotalsSummary subtotal={subtotal} discount={discountCents} extra={installments > 1 ? [{ label: "Parcelas", value: `${installments}x de ${formatMoney(Math.round(total / installments))}` }] : undefined} />
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow="Pedido de venda"
      title={order ? `Editar ${order.number}` : "Novo pedido"}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      segment={fromQuote ? "order" : step}
      onSegmentChange={(id) => setStep(id as Step)}
      identity={
        <WindowIdentity
          media={<Avatar name={fromQuote?.clientName ?? client?.name ?? "Cliente"} src={client?.avatarUrl ?? undefined} size="md" />}
          title={fromQuote ? fromQuote.title : title || "Pedido sem título"}
          pills={
            <>
              {order && <WindowPill>{order.number}</WindowPill>}
              {fromQuote && <WindowPill icon={FileTextIcon}>{fromQuote.number}</WindowPill>}
              {!fromQuote && (
                <WindowPill tone="value" icon={CoinsIcon}>
                  {formatMoney(total)}
                </WindowPill>
              )}
            </>
          }
          lines={[
            { icon: UserIcon, label: fromQuote?.clientName ?? client?.company ?? client?.name ?? "Escolha o cliente" },
            ...(fromQuote
              ? []
              : [
                  { icon: ListBulletsIcon, label: `${lines.length} ${lines.length === 1 ? "item" : "itens"}` },
                  { icon: CreditCardIcon, label: installments > 1 ? `Em ${installments}x` : "À vista" },
                  ...(deliveryDate ? [{ icon: CalendarBlankIcon, label: `Entrega em ${format(parseISO(deliveryDate), "dd/MM/yyyy")}` }] : []),
                ]),
          ]}
        />
      }
      segments={
        fromQuote
          ? [{ id: "order", label: "Pedido", icon: InfoIcon, content: orderSegment }]
          : [
              { id: "order", label: "Pedido", icon: InfoIcon, content: orderSegment },
              { id: "items", label: "Itens", icon: ShoppingCartIcon, count: lines.length, content: itemsSegment },
              { id: "payment", label: "Pagamento", icon: CoinsIcon, content: paymentSegment },
            ]
      }
      footer={
        <>
          {error && !known && <WindowFormAlert>{error.message}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={!fromQuote && !clientId}>
            {saving ? "Salvando" : action}
          </Button>
        </>
      }
    />
  );
}
