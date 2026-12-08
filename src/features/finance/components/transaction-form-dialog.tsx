"use client";

import { ArrowDownLeftIcon, ArrowUpRightIcon, BankIcon, CalendarBlankIcon, CheckIcon, CoinsIcon, CreditCardIcon, NotePencilIcon, TagIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { callAction } from "@/lib/action";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { houseDay } from "@/lib/utils/day";
import { createTransactionAction } from "../actions";
import { loadFinanceLookupsAction, updateTransactionAction } from "../accounts-actions";
import { chargeMethods } from "../labels";
import type { FinanceLookups, MovementEntry } from "../movements";
import { transactionLimits } from "../schemas";
import type { ChargeMethod } from "../summary";
import { AccountMark } from "./account-mark";
import { dayYear } from "./money";
import { emptyOptionMedia, methodOption, OptionIcon, optionGlyphs } from "./option-icon";
import styles from "./transaction-form-dialog.module.css";

export type TransactionFormDialogProps = {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  /** A movimentação avulsa a editar (2026-10-27); sem ela, a janela lança uma nova. */
  editing?: MovementEntry | null;
};

type Kind = "income" | "expense";

type Values = { kind: Kind; title: string; description: string; amount: string; date: string; method: ChargeMethod | "none"; accountId: string; categoryId: string };

const NONE = "none";

const blank = (): Values => ({ kind: "expense", title: "", description: "", amount: "", date: houseDay(), method: NONE, accountId: "", categoryId: NONE });

const valuesOf = (entry: MovementEntry): Values => ({
  kind: entry.kind,
  title: entry.title,
  description: entry.description,
  amount: String(entry.amount),
  date: entry.date,
  method: entry.method ?? NONE,
  accountId: entry.accountId,
  categoryId: entry.categoryId ?? NONE,
});

const kindOptions = [
  { id: "income" as const, label: "Entrada" },
  { id: "expense" as const, label: "Saída" },
];

const methodOptions = [
  { value: NONE as ChargeMethod | "none", label: "Sem forma definida", media: emptyOptionMedia() },
  ...(Object.keys(chargeMethods) as ChargeMethod[]).map((value) => ({ ...methodOption(value), value: value as ChargeMethod | "none" })),
];

/* Os segmentos: o que foi (o lado, de quem ou para onde, a descrição e a categoria) e como foi (o valor, a data,
   a forma e a conta). */
type Step = "what" | "how";

/* Onde mora cada campo: um erro do servidor nele leva a pessoa para o segmento certo e aparece no campo. */
const fieldSteps: Record<string, Step> = { title: "what", description: "what", categoryId: "what", amount: "how", date: "how", method: "how", accountId: "how" };

/**
 * Lançar ou editar uma movimentação avulsa (2026-10-27). Segue a janela em segmentos da casa no modo formulário
 * (2026-12-08, a pedido: "precisa usar o mesmo modelo que temos para adicionar [...] igual tem do adicionar
 * WhatsApp"): à esquerda os segmentos, no alto do quadro a identidade vestida com o rascunho (a seta do lado, o
 * valor, a data, a conta e a forma), que acompanha cada campo e substitui o ticket do recibo que ficava à direita,
 * e embaixo cancelar e salvar.
 *
 * Só existe aberta, e cada abertura monta o formulário de novo, com a chave da movimentação: ele nasce limpo.
 */
export function TransactionFormDialog({ open, onClose, onCreated, editing = null }: TransactionFormDialogProps) {
  if (!open) return null;
  return <TransactionForm key={editing?.id ?? "nova"} onClose={onClose} onCreated={onCreated} editing={editing} />;
}

function TransactionForm({ onClose, onCreated, editing }: Omit<TransactionFormDialogProps, "open">) {
  const { toast } = useToast();
  const [values, setValues] = useState<Values>(() => (editing ? valuesOf(editing) : blank()));
  const [lookups, setLookups] = useState<FinanceLookups | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [step, setStep] = useState<Step>("what");
  const savingRef = useRef(false);
  const form = useRef<HTMLFormElement>(null);

  /* As contas e as categorias chegam ao abrir (2026-10-27): a janela mora em telas que não as carregam, e
     levar as duas para cada uma delas seria ler o banco sem ninguém ter pedido para lançar. */
  useEffect(() => {
    let alive = true;
    void callAction(loadFinanceLookupsAction()).then((result) => {
      if (!alive || !result.ok) return;
      setLookups(result.lookups);
      const fallback = result.lookups.accounts.find((account) => account.isDefault && account.active) ?? result.lookups.accounts.find((account) => account.active);
      setValues((current) => (current.accountId || !fallback ? current : { ...current, accountId: fallback.id }));
    });
    return () => {
      alive = false;
    };
  }, []);

  /* A movimentação lançada aqui é fato consumado: o servidor grava como confirmada e o caixa cai na hora.
     Por isso a data não passa de hoje, no fuso da casa, o mesmo dia que o banco usa (2026-09-22). */
  const today = houseDay();
  const income = values.kind === "income";
  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (error?.field === key) setError(null);
  };

  const accounts = lookups?.accounts ?? [];
  const account = accounts.find((candidate) => candidate.id === values.accountId) ?? null;
  const accountOptions = accounts
    .filter((candidate) => candidate.active || candidate.id === values.accountId)
    .map((candidate) => ({ value: candidate.id, label: candidate.name, media: <AccountMark account={candidate} /> }));
  const categories = (lookups?.categories ?? []).filter((category) => category.kind === values.kind);
  const categoryOptions = [{ value: NONE, label: "Sem categoria", media: emptyOptionMedia() }, ...categories.map((category) => ({ value: category.id, label: category.name, media: <OptionIcon icon={optionGlyphs.category} hue={category.hue} /> }))];
  const category = categories.find((candidate) => candidate.id === values.categoryId) ?? null;

  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    const input = {
      kind: values.kind,
      title: values.title,
      description: values.description,
      amount: Number(values.amount || 0),
      date: values.date,
      method: values.method === NONE ? null : values.method,
      accountId: values.accountId || null,
      categoryId: values.categoryId === NONE ? null : values.categoryId,
    };
    const result = await callAction(editing ? updateTransactionAction({ ...input, id: editing.id }) : createTransactionAction(input));
    savingRef.current = false;
    setSaving(false);
    if (!result.ok) {
      setError({ message: result.error, field: result.field });
      /* O erro de campo abre o segmento onde o campo mora, para a pessoa ver o que corrigir. */
      const target = result.field ? fieldSteps[result.field] : undefined;
      if (target) setStep(target);
      return;
    }
    toast({ title: editing ? "Movimentação atualizada" : income ? "Entrada lançada" : "Saída lançada", description: values.title, tone: "success" });
    onCreated();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void save();
  };

  const close = () => {
    if (!savingRef.current) onClose();
  };

  // No celular salvar e sair moram na barra flutuante do menu, e o pé some. O disparo é o mesmo envio do formulário.
  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : "Salvar", icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };

  /* O erro aparece no próprio campo; o que não é de um campo vai para o recado do pé. */
  const errorOf = (field: keyof Values) => (error?.field === field ? error.message : undefined);
  const known = Boolean(error?.field && error.field in fieldSteps);
  const method = values.method === NONE ? null : chargeMethods[values.method];
  const title = values.title.trim() || (income ? "De quem veio" : "Para onde foi");

  const whatSegment = (
    <WindowForm>
      <WindowFormSection>
        {/* O lado no segmento da casa, no alto e de ponta a ponta: é a primeira decisão, e muda as palavras e as
            categorias. O seletor de folhas da casa só existe no celular, por isso este é o segmento das listas. */}
        <div className={styles.sides} role="radiogroup" aria-label="Tipo da movimentação">
          {kindOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={values.kind === option.id}
              className={styles.side}
              disabled={saving}
              onClick={() => {
                setValues((current) => ({ ...current, kind: option.id, categoryId: NONE }));
              }}
            >
              <i className={styles.sideDot} data-kind={option.id} aria-hidden="true" />
              {option.label}
            </button>
          ))}
        </div>
        <Field label={income ? "De quem veio" : "Para onde foi"} required revealError error={errorOf("title")}>
          <Input type="text" name="title" value={values.title} maxLength={transactionLimits.title} placeholder={income ? "Nome do cliente ou origem" : "Serviço, fornecedor ou conta"} disabled={saving} onChange={(event) => set("title", event.target.value)} />
        </Field>
        <Field label="Descrição" revealError error={errorOf("description")}>
          <Input type="text" name="description" value={values.description} maxLength={transactionLimits.description} placeholder="Do que se trata, em uma frase" disabled={saving} onChange={(event) => set("description", event.target.value)} />
        </Field>
        <Field label="Categoria" revealError error={errorOf("categoryId")}>
          <Select<string> label="Categoria" options={categoryOptions} value={values.categoryId} disabled={saving} onChange={(categoryId) => set("categoryId", categoryId)} />
        </Field>
      </WindowFormSection>
    </WindowForm>
  );

  const howSegment = (
    <WindowForm>
      <WindowFormSection title="Valor e data">
        <WindowFormRow>
          <Field label="Valor" required revealError error={errorOf("amount")}>
            <Input type="text" name="amount" mask="currency" inputMode="numeric" value={values.amount} placeholder="0,00" disabled={saving} onChange={(event) => set("amount", onlyDigits(event.target.value))} />
          </Field>
          <Field label="Data" required revealError error={errorOf("date")}>
            <DatePicker value={parseISO(values.date)} max={parseISO(today)} disabled={saving} onChange={(date) => set("date", date ? format(date, "yyyy-MM-dd") : today)} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>

      <WindowFormSection title="Pagamento">
        <WindowFormRow>
          <Field label="Forma" revealError error={errorOf("method")}>
            <Select<ChargeMethod | "none"> label="Forma de pagamento" options={methodOptions} value={values.method} disabled={saving} onChange={(value) => set("method", value)} />
          </Field>
          <Field label={income ? "Conta de entrada" : "Conta de saída"} required revealError error={errorOf("accountId")}>
            <Select<string> label="Conta" options={accountOptions} value={values.accountId || undefined} placeholder={lookups ? "Escolha a conta" : "Carregando as contas"} disabled={saving} onChange={(accountId) => set("accountId", accountId)} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow="Movimentação"
      title={editing ? "Editar movimentação" : "Nova movimentação"}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      identity={
        <WindowIdentity
          media={income ? <ArrowDownLeftIcon /> : <ArrowUpRightIcon />}
          title={title}
          pills={
            <WindowPill tone="value" icon={CoinsIcon}>
              {formatMoney(Number(values.amount || 0))}
            </WindowPill>
          }
          lines={[
            { icon: CalendarBlankIcon, label: dayYear(values.date) },
            { icon: BankIcon, label: account ? `${income ? "Entra em" : "Sai de"} ${account.name}` : lookups ? "Escolha a conta" : "Carregando as contas" },
            { icon: method?.icon ?? CreditCardIcon, label: method?.label ?? "Sem forma definida" },
            { icon: TagIcon, label: category?.name ?? "Sem categoria" },
            ...(values.description.trim() ? [{ icon: NotePencilIcon, label: values.description.trim() }] : []),
          ]}
          badges={
            <>
              <Badge tone={income ? "success" : "orange"} size="sm">
                {income ? "Entrada" : "Saída"}
              </Badge>
              <Badge tone="neutral" size="sm">
                Lançamento avulso
              </Badge>
            </>
          }
        />
      }
      segments={[
        { id: "what", label: "O que foi", icon: NotePencilIcon, content: whatSegment },
        { id: "how", label: "Como foi", icon: CoinsIcon, content: howSegment },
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
            {saving ? "Salvando" : editing ? "Salvar" : income ? "Lançar entrada" : "Lançar saída"}
          </Button>
        </>
      }
    />
  );
}
