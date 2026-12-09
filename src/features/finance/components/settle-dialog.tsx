"use client";

import { BankIcon, CalendarBlankIcon, CheckIcon, CoinsIcon, HandCoinsIcon, ListNumbersIcon, ReceiptIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field } from "@/components/ui/field";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { callAction } from "@/lib/action";
import { formatMoney } from "@/lib/utils/format";
import { payInstallmentAction } from "../actions";
import type { FinanceAccount } from "../accounts";
import { installmentLabelOf, installmentOpen, installmentSides, type FinanceCategory, type InstallmentEntry } from "../installments";
import { chargeMethods, dueLabel, dueTone } from "../labels";
import { chargeMethodValues } from "../schemas";
import type { ChargeMethod } from "../summary";
import { AccountMark } from "./account-mark";
import { dayYear, type Opened } from "./money";
import { methodOption } from "./option-icon";

const methodOptions = chargeMethodValues.map(methodOption);

/**
 * Receber ou pagar uma parcela (2026-10-27, da Le Ange). Segue a janela em segmentos da casa no modo formulário
 * (2026-12-08, a pedido: "precisa usar o mesmo modelo que temos para adicionar [...] igual tem do adicionar
 * WhatsApp"), num segmento só, porque a baixa é curta: a forma, a data e a conta. No alto do quadro a identidade
 * diz o que está sendo baixado (quem, o código, a parcela, o prazo e o valor) e acompanha a forma, a conta e a
 * data, como o recibo da direita fazia. A conta parte da que a cobrança combinou, ou da padrão; a baixa cai nela
 * e entra no extrato.
 */
export function SettleDialog({ opened, accounts, categories, today, onClose }: { opened: Opened<InstallmentEntry>; accounts: FinanceAccount[]; categories: FinanceCategory[]; today: string; onClose: () => void }) {
  if (!opened) return null;
  return <SettleForm key={opened.key} entry={opened.value} accounts={accounts} categories={categories} today={today} onClose={onClose} />;
}

function SettleForm({ entry, accounts, categories, today, onClose }: { entry: InstallmentEntry; accounts: FinanceAccount[]; categories: FinanceCategory[]; today: string; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const side = installmentSides[entry.direction];
  const outgoing = entry.direction === "outgoing";
  const active = accounts.filter((account) => account.active);
  const planned = active.find((account) => account.id === entry.accountId) ?? null;
  const [method, setMethod] = useState<ChargeMethod>(entry.method);
  const [accountId, setAccountId] = useState(planned?.id ?? active.find((account) => account.isDefault)?.id ?? active[0]?.id ?? "");
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const account = active.find((candidate) => candidate.id === accountId) ?? null;
  const category = categories.find((candidate) => candidate.id === entry.categoryId) ?? null;
  const party = entry.party.standalone ? entry.title : (entry.party.company ?? entry.party.name);
  const chosenMethod = chargeMethods[method];

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await callAction(payInstallmentAction({ id: entry.chargeId, installmentId: entry.id, method, paidOn: date, accountId: accountId || null }));
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast({
      title: outgoing ? "Pagamento registrado" : "Recebimento registrado",
      description: `${formatMoney(installmentOpen(entry))} ${outgoing ? "saíram de" : "entraram em"} ${account?.name ?? "conta padrão"}.`,
      tone: "success",
    });
    if (result.warning) toast({ title: "Atenção", description: result.warning, tone: "warning" });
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

  // No celular confirmar e sair moram na barra flutuante do menu, e o pé some. O disparo é o mesmo envio do formulário.
  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : side.settle, icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };

  const content = (
    <WindowForm>
      <WindowFormSection title={outgoing ? "Como foi pago" : "Como foi recebido"}>
        <WindowFormRow>
          <Field label="Forma" required>
            <Select<ChargeMethod> label="Forma de pagamento" options={methodOptions} value={method} disabled={saving} onChange={setMethod} />
          </Field>
          <Field label={outgoing ? "Data do pagamento" : "Data do recebimento"} required>
            <DatePicker value={parseISO(date)} max={parseISO(today)} disabled={saving} onChange={(value) => setDate(value ? format(value, "yyyy-MM-dd") : today)} />
          </Field>
        </WindowFormRow>
        <Field label={outgoing ? "Conta de saída" : "Conta de entrada"} required>
          <Select<string>
            label="Conta"
            options={active.map((candidate) => ({ value: candidate.id, label: candidate.name, media: <AccountMark account={candidate} /> }))}
            value={accountId}
            disabled={saving}
            onChange={(id) => {
              setAccountId(id);
              setError(null);
            }}
          />
        </Field>
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow="Parcela"
      title={side.settleTitle}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      identity={
        <WindowIdentity
          media={<Avatar name={entry.party.name} src={entry.party.avatarUrl ?? undefined} size="md" />}
          title={party}
          pills={
            <>
              <WindowPill>{entry.reference}</WindowPill>
              <WindowPill tone="value" icon={CoinsIcon}>
                {formatMoney(installmentOpen(entry))}
              </WindowPill>
            </>
          }
          lines={[
            ...(entry.party.standalone ? [] : [{ icon: ReceiptIcon, label: entry.title }]),
            { icon: ListNumbersIcon, label: `${installmentLabelOf(entry)}${category ? `, ${category.name}` : ""}` },
            /* Com recebimento parcial antes, a baixa quita só o que falta (2026-12-09). */
            ...(entry.received > 0 ? [{ icon: CoinsIcon, label: `${formatMoney(entry.received)} de ${formatMoney(entry.amount)} já recebidos` }] : []),
            { icon: CalendarBlankIcon, label: `${side.paidLabel} em ${dayYear(date)}` },
            { icon: chosenMethod.icon, label: chosenMethod.label },
            { icon: BankIcon, label: account ? `${outgoing ? "Sai de" : "Entra em"} ${account.name}` : "Escolha a conta" },
            /* A conta combinada fica à vista quando a baixa vai para outra, para ninguém trocar sem perceber. */
            ...(planned && planned.id !== accountId ? [{ icon: BankIcon, label: `A conta combinada na ${outgoing ? "despesa" : "cobrança"} era ${planned.name}` }] : []),
          ]}
          badges={
            <>
              <Badge tone={entry.status === "overdue" ? "danger" : dueTone(entry.dueDate, today)} size="sm">
                {dueLabel(entry.dueDate, today)}
              </Badge>
              <Badge tone={outgoing ? "orange" : "blue"} size="sm">
                {outgoing ? "A pagar" : "A receber"}
              </Badge>
            </>
          }
        />
      }
      segments={[{ id: "settle", label: outgoing ? "Pagamento" : "Recebimento", icon: HandCoinsIcon, content }]}
      footer={
        <>
          {error && <WindowFormAlert>{error}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={!accountId}>
            {saving ? "Salvando" : `Confirmar ${outgoing ? "pagamento" : "recebimento"}`}
          </Button>
        </>
      }
    />
  );
}
