"use client";

import { ArrowDownLeftIcon, ArrowUpRightIcon, ArrowsLeftRightIcon, CalendarBlankIcon, CheckIcon, CoinsIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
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
import { createTransferAction } from "../accounts-actions";
import type { FinanceAccount } from "../accounts";
import { accountLimits } from "../schemas";
import { AccountMark } from "./account-mark";
import { dayYear, type Opened } from "./money";

const accountOptions = (accounts: FinanceAccount[]) =>
  accounts.map((account) => ({ value: account.id, label: account.name, caption: formatMoney(account.balance), media: <AccountMark account={account} /> }));

/**
 * Transferir entre contas (2026-10-27, da Le Ange). Segue a janela em segmentos da casa no modo formulário
 * (2026-12-08, a pedido: "precisa usar o mesmo modelo que temos para adicionar [...] igual tem do adicionar
 * WhatsApp"), num segmento só, porque são cinco campos: de onde sai e para onde vai, o valor e a data, e o motivo.
 * No alto do quadro a identidade vestida com o rascunho mostra o valor, a data e quanto cada conta fica depois,
 * que era o que o comprovante da direita dizia. O dinheiro só muda de lugar, e o fluxo de caixa não conta isso
 * como entrada nem saída.
 */
export function TransferDialog({ opened, accounts, today, onClose }: { opened: Opened<string | null>; accounts: FinanceAccount[]; today: string; onClose: () => void }) {
  if (!opened) return null;
  return <TransferForm key={opened.key} fromId={opened.value} accounts={accounts} today={today} onClose={onClose} />;
}

function TransferForm({ fromId, accounts, today, onClose }: { fromId: string | null; accounts: FinanceAccount[]; today: string; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const active = accounts.filter((account) => account.active);
  // Sem conta escolhida, sai da que tem mais dinheiro
  const initialFrom = fromId ?? active.toSorted((a, b) => b.balance - a.balance)[0]?.id ?? "";
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(() => active.find((account) => account.id !== initialFrom)?.id ?? "");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const source = active.find((account) => account.id === from) ?? null;
  const target = active.find((account) => account.id === to) ?? null;
  const cents = Number(amount || 0);
  const short = source !== null && cents > source.balance;

  const chooseFrom = (id: string) => {
    setFrom(id);
    setError(null);
    if (id === to) setTo(active.find((account) => account.id !== id)?.id ?? "");
  };

  const save = async () => {
    if (saving) return;
    if (cents <= 0) return setError("Informe o valor da transferência.");
    setSaving(true);
    setError(null);
    const result = await callAction(createTransferAction({ fromId: from, toId: to, amount: cents, date, note }));
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast({ title: "Transferência feita", description: `${formatMoney(cents)} de ${source?.name ?? "uma conta"} para ${target?.name ?? "outra"}. Código ${result.transfer.reference}.`, tone: "success" });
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

  // No celular transferir e sair moram na barra flutuante do menu, e o pé some. O disparo é o mesmo envio do formulário.
  const floating: FloatingActions = {
    primary: { label: saving ? "Transferindo" : "Transferir", icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };

  const content = (
    <WindowForm>
      <WindowFormSection title="Contas">
        <WindowFormRow>
          <Field label="Conta de origem" required>
            <Select<string> label="Conta de origem" options={accountOptions(active)} value={from} disabled={saving} onChange={chooseFrom} />
          </Field>
          <Field label="Conta de destino" required>
            <Select<string>
              label="Conta de destino"
              options={accountOptions(active.filter((account) => account.id !== from))}
              value={to}
              disabled={saving}
              onChange={(id) => {
                setTo(id);
                setError(null);
              }}
            />
          </Field>
        </WindowFormRow>
      </WindowFormSection>

      <WindowFormSection title="Valor e data">
        <WindowFormRow>
          {/* Passar do saldo é erro do próprio campo, e aparece nele enquanto se digita. */}
          <Field label="Valor" required revealError error={short && source ? `${source.name} tem ${formatMoney(source.balance)}: a transferência não pode passar do saldo.` : undefined}>
            <Input type="text" name="amount" mask="currency" inputMode="numeric" value={amount} placeholder="0,00" invalid={short} disabled={saving} onChange={(event) => setAmount(onlyDigits(event.target.value))} />
          </Field>
          <Field label="Data" required>
            <DatePicker value={parseISO(date)} max={parseISO(today)} disabled={saving} onChange={(value) => setDate(value ? format(value, "yyyy-MM-dd") : today)} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>

      <WindowFormSection>
        <Field label="Motivo">
          <Input type="text" name="note" value={note} maxLength={accountLimits.note} placeholder="Ex.: depósito do caixa da semana" disabled={saving} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow="Transferência"
      title="Nova transferência"
      formRef={form}
      floating={floating}
      onSubmit={submit}
      identity={
        <WindowIdentity
          media={<ArrowsLeftRightIcon />}
          title={note.trim() || "Entre contas"}
          pills={
            <WindowPill tone="value" icon={CoinsIcon}>
              {formatMoney(cents)}
            </WindowPill>
          }
          lines={[
            { icon: ArrowUpRightIcon, label: source ? `${source.name} fica com ${formatMoney(source.balance - cents)}` : "Escolha a origem" },
            { icon: ArrowDownLeftIcon, label: target ? `${target.name} fica com ${formatMoney(target.balance + cents)}` : "Escolha o destino" },
            { icon: CalendarBlankIcon, label: dayYear(date) },
          ]}
          badges={
            short ? (
              <Badge tone="danger" size="sm">
                Passa do saldo
              </Badge>
            ) : undefined
          }
        />
      }
      segments={[{ id: "transfer", label: "Transferência", icon: ArrowsLeftRightIcon, content }]}
      footer={
        <>
          {error && <WindowFormAlert>{error}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<ArrowsLeftRightIcon />} loading={saving} disabled={!from || !to || short}>
            {saving ? "Transferindo" : "Transferir"}
          </Button>
        </>
      }
    />
  );
}
