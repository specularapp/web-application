"use client";

import { ArrowsClockwiseIcon, BankIcon, BuildingsIcon, CalendarBlankIcon, CheckIcon, CoinsIcon, CreditCardIcon, ListNumbersIcon, ReceiptIcon, TagIcon } from "@/components/ui/icon";
import { addDays, addMonths, format, parseISO } from "date-fns";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { createChargeAction } from "../actions";
import { chargeMethods, recurrenceLabels } from "../labels";
import { chargeLimits, chargeMethodValues, chargeRecurrenceValues } from "../schemas";
import type { ChargeLookups } from "../service";
import { type Charge, type ChargeDirection, type ChargeMethod, type ChargeRecurrence } from "../summary";
import { callAction } from "@/lib/action";
import { AccountMark } from "./account-mark";
import { ChargePreview } from "./charge-preview";
import { dateBr } from "./money";
import { emptyOptionMedia, installmentsMedia, methodOption, OptionIcon, optionGlyphs, recurrenceMedia } from "./option-icon";

export type NewChargeDialogProps = {
  open: boolean;
  lookups: ChargeLookups;
  /** De quem é a cobrança, quando ela nasce da ficha de um cliente: o campo já vem escolhido. */
  clientId?: string;
  /** Em que lado ela abre: o da lista que está à vista, para o "+" de "A pagar" não abrir uma cobrança. */
  direction?: ChargeDirection;
  onClose: () => void;
  onCreated: (charge: Charge) => void;
};

type Values = { direction: ChargeDirection; partyName: string; quoteId: string | null; clientId: string | null; title: string; description: string; amount: string; installments: number; firstDueDate: string; method: ChargeMethod; paymentInfo: string; notes: string; recurrence: ChargeRecurrence; categoryId: string; accountId: string };

const blank = (clientId: string | null = null, direction: ChargeDirection = "incoming"): Values => ({ direction, partyName: "", quoteId: null, clientId, title: "", description: "", amount: "", installments: 1, firstDueDate: format(addDays(new Date(), 7), "yyyy-MM-dd"), method: "pix", paymentInfo: "", notes: "", recurrence: "none", categoryId: NO_CATEGORY, accountId: DEFAULT_ACCOUNT });

const NO_CATEGORY = "none";
const DEFAULT_ACCOUNT = "padrao";

const installmentOptions = Array.from({ length: chargeLimits.installments }, (_, index) => ({ value: index + 1, label: index === 0 ? "À vista" : `${index + 1} parcelas`, media: installmentsMedia(index + 1) }));

const methodOptions = chargeMethodValues.map(methodOption);

const NO_QUOTE = "__none__";

/* A cobrança avulsa: não é de ninguém da base. Entra como a primeira opção do seletor de quem paga, e não
   como um interruptor à parte, porque é a mesma pergunta ("de quem é esta cobrança?") com uma resposta a
   mais, e não uma segunda decisão. */
const NO_CLIENT = "__avulsa__";

const recurrenceOptions = chargeRecurrenceValues.map((value) => ({ value, label: recurrenceLabels[value], media: recurrenceMedia(value) }));

/* Os segmentos: a cobrança (de onde vem, do que é e de quem), valor e vencimento, o pagamento e, com mais de
   uma parcela, as parcelas como vão ficar, só de leitura. */
type Step = "charge" | "amount" | "payment" | "installments";

/* Onde mora cada campo: um erro do servidor nele leva a pessoa para o segmento certo e aparece no campo. */
const fieldSteps: Record<string, Step> = { quoteId: "charge", title: "charge", clientId: "charge", categoryId: "charge", partyName: "charge", amount: "amount", installments: "amount", firstDueDate: "amount", recurrence: "amount", method: "payment", accountId: "payment", paymentInfo: "payment" };

/**
 * A nova cobrança ou despesa (2026-09-15): nasce de um orçamento aprovado, que já traz o cliente, o título, o
 * valor e as parcelas, ou do zero. Segue a janela em segmentos da casa no modo formulário (2026-12-08, a pedido:
 * "precisa usar o mesmo modelo que temos para adicionar [...] igual tem do adicionar WhatsApp"): à esquerda os
 * segmentos, no alto do quadro a identidade vestida com o rascunho (o valor, quem paga, o vencimento, a forma e a
 * conta), que muda enquanto se digita e substitui a prévia da direita, e embaixo cancelar e criar. Salva no
 * servidor e abre a ficha.
 *
 * Só existe aberta, e cada abertura monta o formulário de novo: ele nasce limpo, no lado e com o cliente pedidos.
 */
export function NewChargeDialog({ open, lookups, clientId, direction = "incoming", onClose, onCreated }: NewChargeDialogProps) {
  if (!open) return null;
  return <ChargeForm key={`${direction}-${clientId ?? ""}`} lookups={lookups} clientId={clientId} direction={direction} onClose={onClose} onCreated={onCreated} />;
}

function ChargeForm({ lookups, clientId, direction = "incoming", onClose, onCreated }: Omit<NewChargeDialogProps, "open">) {
  const { toast } = useToast();
  const [values, setValues] = useState<Values>(() => blank(clientId ?? null, direction));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [step, setStep] = useState<Step>("charge");
  const savingRef = useRef(false);
  const form = useRef<HTMLFormElement>(null);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (error?.field === key) setError(null);
  };

  /* Uma linha por opção, sem a segunda embaixo (2026-10-27, a pedido: "tudo precisa ter o mesmo tamanho"): o
     seletor fechado fica da altura dos outros campos. */
  const quoteOptions = [
    { value: NO_QUOTE, label: "Sem orçamento", media: emptyOptionMedia(optionGlyphs.noQuote) },
    ...lookups.quotes.map((quote) => ({ value: quote.id, label: `${quote.title} (${quote.number})`, media: <OptionIcon icon={optionGlyphs.quote} hue="orange" /> })),
  ];
  const outgoing = values.direction === "outgoing";
  const availableClients = outgoing ? lookups.suppliers : lookups.customers;
  const selectedClient = availableClients.find((client) => client.id === values.clientId);
  const clientOptions = availableClients.map((client) => ({
    value: client.id,
    label: client.company ?? client.name,
    media: <Avatar name={client.name} src={client.avatarUrl ?? undefined} size="xs" shape="rounded" />,
  }));
  const category = lookups.categories.find((entry) => entry.id === values.categoryId) ?? null;
  const account = values.accountId === DEFAULT_ACCOUNT ? null : (lookups.accounts.find((entry) => entry.id === values.accountId) ?? null);

  /* Escolher o orçamento preenche o que ele sabe; trocar para "sem orçamento" só solta o vínculo. */
  const chooseQuote = (value: string) => {
    if (value === NO_QUOTE) {
      set("quoteId", null);
      return;
    }
    const quote = lookups.quotes.find((entry) => entry.id === value);
    if (!quote) return;
    setValues((current) => ({ ...current, quoteId: quote.id, clientId: quote.clientId ?? current.clientId, title: current.title || quote.title, amount: String(quote.amount), installments: quote.installments }));
  };

  const amount = Number(values.amount || 0);
  const perInstallment = values.installments > 0 ? Math.floor(amount / values.installments) : 0;
  const preview = Array.from({ length: values.installments }, (_, index) => ({
    number: index + 1,
    amount: index === values.installments - 1 ? amount - perInstallment * (values.installments - 1) : perInstallment,
    dueDate: format(addMonths(parseISO(values.firstDueDate), index), "yyyy-MM-dd"),
  }));
  const many = values.installments > 1;

  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    const result = await callAction(
      createChargeAction({
        direction: values.direction,
        partyName: values.clientId ? "" : values.partyName,
        clientId: values.clientId,
        recurrence: values.recurrence,
        title: values.title,
        description: values.description,
        amount,
        installments: values.installments,
        firstDueDate: values.firstDueDate,
        method: values.method,
        paymentInfo: values.paymentInfo,
        notes: values.notes,
        quoteId: values.quoteId,
        categoryId: values.categoryId === NO_CATEGORY ? null : values.categoryId,
        accountId: values.accountId === DEFAULT_ACCOUNT ? null : values.accountId,
      }),
    );
    if (!result.ok) {
      savingRef.current = false;
      setSaving(false);
      setError({ message: result.error, field: result.field });
      /* O erro de campo abre o segmento onde o campo mora, para a pessoa ver o que corrigir. */
      const target = result.field ? fieldSteps[result.field] : undefined;
      if (target) setStep(target);
      return;
    }
    savingRef.current = false;
    setSaving(false);
    toast({
      title: `${outgoing ? "Despesa" : "Cobrança"} criada`,
      description: outgoing ? `${result.charge.reference} já está no controle de contas a pagar.` : `${result.charge.reference} nasceu em aberto. Envie por e-mail quando quiser.`,
      tone: "success",
      feedback: selectedClient
        ? {
            visual: <Avatar name={selectedClient.name} src={selectedClient.avatarUrl ?? undefined} size="lg" shape="rounded" />,
            confetti: true,
          }
        : undefined,
    });
    onCreated(result.charge);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void save();
  };

  const close = () => {
    if (!savingRef.current) onClose();
  };

  // No celular criar e sair moram na barra flutuante do menu, e o pé some. O disparo é o mesmo envio do formulário.
  const floating: FloatingActions = {
    primary: { label: saving ? "Criando" : `Criar ${outgoing ? "despesa" : "cobrança"}`, icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };

  /* O erro aparece no próprio campo; o que não é de um campo à vista vai para o recado do pé. */
  const errorOf = (field: string) => (error?.field === field ? error.message : undefined);
  const known = Boolean(error?.field && error.field in fieldSteps);

  const party = selectedClient ? (selectedClient.company ?? selectedClient.name) : values.partyName.trim() || (outgoing ? "Despesa avulsa" : "Cobrança avulsa");
  const title = values.title.trim() || (outgoing ? "Do que é a despesa" : "Do que é a cobrança");
  const method = chargeMethods[values.method];

  const chargeSegment = (
    <WindowForm>
      <WindowFormSection>
        {/* Despesa não nasce de orçamento: orçamento é o que a equipe cobra. */}
        {!outgoing && (
          <Field label="Orçamento aprovado" revealError error={errorOf("quoteId")}>
            <Select<string> label="Orçamento de origem" options={quoteOptions} value={values.quoteId ?? NO_QUOTE} searchable searchPlaceholder="Buscar orçamento" disabled={saving} onChange={chooseQuote} />
          </Field>
        )}
        <Field label="Título" required revealError error={errorOf("title")}>
          <Input type="text" name="title" value={values.title} maxLength={chargeLimits.title} placeholder={outgoing ? "Do que é a despesa" : "Do que é a cobrança"} disabled={saving} onChange={(event) => set("title", event.target.value)} />
        </Field>
        <WindowFormRow>
          <Field label={outgoing ? "Fornecedor" : "Quem paga"} revealError error={errorOf("clientId")}>
            <Select<string>
              label={outgoing ? "Fornecedor" : "Quem paga"}
              options={[{ value: NO_CLIENT, label: outgoing ? "Despesa avulsa" : "Cobrança avulsa", media: emptyOptionMedia(optionGlyphs.standalone) }, ...clientOptions]}
              value={values.clientId ?? NO_CLIENT}
              searchable
              searchPlaceholder={outgoing ? "Buscar fornecedor" : "Buscar cliente"}
              disabled={saving}
              onChange={(value) => {
                setValues((current) => ({ ...current, clientId: value === NO_CLIENT ? null : value, partyName: value === NO_CLIENT ? current.partyName : "" }));
                if (error?.field === "clientId") setError(null);
              }}
            />
          </Field>
          <Field label="Categoria" revealError error={errorOf("categoryId")}>
            <Select<string>
              label="Categoria"
              options={[
                { value: NO_CATEGORY, label: "Sem categoria", media: emptyOptionMedia() },
                ...lookups.categories.filter((entry) => entry.kind === (outgoing ? "expense" : "income")).map((entry) => ({ value: entry.id, label: entry.name, media: <OptionIcon icon={optionGlyphs.category} hue={entry.hue} /> })),
              ]}
              value={values.categoryId}
              disabled={saving}
              onChange={(value) => set("categoryId", value)}
            />
          </Field>
        </WindowFormRow>
        {outgoing && !values.clientId && (
          <Field label="Nome do fornecedor" revealError error={errorOf("partyName")}>
            <Input type="text" name="partyName" value={values.partyName} maxLength={80} placeholder="Para quem a equipe paga" disabled={saving} onChange={(event) => set("partyName", event.target.value)} />
          </Field>
        )}
      </WindowFormSection>
    </WindowForm>
  );

  const amountSegment = (
    <WindowForm>
      <WindowFormSection title="Valor">
        <WindowFormRow>
          <Field label="Valor total" required revealError error={errorOf("amount")}>
            <Input type="text" name="amount" mask="currency" inputMode="numeric" value={values.amount} placeholder="0,00" disabled={saving} onChange={(event) => set("amount", onlyDigits(event.target.value))} />
          </Field>
          <Field label="Parcelas" revealError error={errorOf("installments")}>
            <Select<number> label="Quantas parcelas" options={installmentOptions} value={values.installments} disabled={saving} onChange={(installments) => set("installments", installments)} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>

      <WindowFormSection title="Vencimento">
        <WindowFormRow>
          <Field label={many ? "Primeiro vencimento" : "Vencimento"} required revealError error={errorOf("firstDueDate")}>
            <DatePicker value={parseISO(values.firstDueDate)} disabled={saving} onChange={(date) => set("firstDueDate", format(date ?? new Date(), "yyyy-MM-dd"))} />
          </Field>
          {/* Repetir: a próxima nasce quando esta fecha, e não por relógio. Assim ninguém acumula doze
              cobranças abertas de uma assinatura que o pagador parou de pagar. */}
          <Field label="Repetir" revealError error={errorOf("recurrence")}>
            <Select<ChargeRecurrence> label="Com que frequência se repete" options={recurrenceOptions} value={values.recurrence} disabled={saving} onChange={(value) => set("recurrence", value)} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>
    </WindowForm>
  );

  const paymentSegment = (
    <WindowForm>
      {/* A forma e a conta onde o dinheiro cai ou de onde sai (2026-10-27): a baixa de cada parcela herda a
          conta, e é o que alimenta o extrato. As instruções só na cobrança, que tem o link do cliente. */}
      <WindowFormSection>
        <WindowFormRow>
          <Field label="Forma" revealError error={errorOf("method")}>
            <Select<ChargeMethod> label="Forma de pagamento" options={methodOptions} value={values.method} disabled={saving} onChange={(value) => set("method", value)} />
          </Field>
          <Field label={outgoing ? "Conta de saída" : "Conta de entrada"} revealError error={errorOf("accountId")}>
            <Select<string>
              label="Conta"
              options={[
                { value: DEFAULT_ACCOUNT, label: "A conta padrão", media: <OptionIcon icon={optionGlyphs.account} hue="gray" /> },
                ...lookups.accounts.filter((entry) => entry.active).map((entry) => ({ value: entry.id, label: entry.name, media: <AccountMark account={entry} /> })),
              ]}
              value={values.accountId}
              disabled={saving}
              onChange={(value) => set("accountId", value)}
            />
          </Field>
        </WindowFormRow>
        {!outgoing && (
          <Field label="Instruções para o cliente" revealError error={errorOf("paymentInfo")}>
            <Input type="text" name="paymentInfo" value={values.paymentInfo} maxLength={chargeLimits.paymentInfo} placeholder={values.method === "pix" ? "Chave Pix: contato@empresa.com" : "O que o cliente precisa para pagar"} disabled={saving} onChange={(event) => set("paymentInfo", event.target.value)} />
          </Field>
        )}
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow={outgoing ? "Despesa" : "Cobrança"}
      title={outgoing ? "Nova despesa" : "Nova cobrança"}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      identity={
        <WindowIdentity
          media={selectedClient ? <Avatar name={selectedClient.name} src={selectedClient.avatarUrl ?? undefined} size="md" /> : <ReceiptIcon />}
          title={title}
          pills={
            <WindowPill tone="value" icon={CoinsIcon}>
              {many ? `${values.installments}x de ${formatMoney(preview[0]?.amount ?? 0)}` : formatMoney(amount)}
            </WindowPill>
          }
          lines={[
            { icon: BuildingsIcon, label: party },
            { icon: CalendarBlankIcon, label: `${many ? "Primeira vence" : "Vence"} em ${dateBr(values.firstDueDate)}` },
            { icon: method.icon, label: method.label },
            { icon: BankIcon, label: `${outgoing ? "Sai de" : "Cai em"} ${account?.name ?? "a conta padrão"}` },
            { icon: TagIcon, label: category?.name ?? "Sem categoria" },
          ]}
          badges={
            <>
              <Badge tone={outgoing ? "orange" : "blue"} size="sm">
                {outgoing ? "Despesa" : "Cobrança"}
              </Badge>
              <Badge tone={many ? "warning" : "success"} size="sm">
                {many ? `${values.installments} parcelas, ${formatMoney(amount)} no total` : "À vista"}
              </Badge>
              {values.recurrence !== "none" && (
                <Badge tone="purple" size="sm" icon={<ArrowsClockwiseIcon />}>
                  {recurrenceLabels[values.recurrence]}
                </Badge>
              )}
            </>
          }
        />
      }
      segments={[
        { id: "charge", label: outgoing ? "Despesa" : "Cobrança", icon: ReceiptIcon, content: chargeSegment },
        { id: "amount", label: "Valor e vencimento", icon: CalendarBlankIcon, content: amountSegment },
        { id: "payment", label: "Pagamento", icon: CreditCardIcon, content: paymentSegment },
        ...(many ? [{ id: "installments", label: "Parcelas", icon: ListNumbersIcon, count: values.installments, content: <ChargePreview draft={{ amount, installments: preview }} /> }] : []),
      ]}
      segment={step}
      onSegmentChange={(id) => setStep(id as Step)}
      footer={
        <>
          {error && !known && <WindowFormAlert>{error.message}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving}>
            {saving ? "Criando" : `Criar ${outgoing ? "despesa" : "cobrança"}`}
          </Button>
        </>
      }
    />
  );
}
