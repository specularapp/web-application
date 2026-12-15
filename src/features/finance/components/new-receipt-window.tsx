"use client";

import { AccountMark } from "./account-mark";
import { BankIcon, CalendarBlankIcon, CheckIcon, CoinsIcon, HandCoinsIcon, ListChecksIcon, ArrowsSplitIcon, UserIcon, WalletIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import { callAction } from "@/lib/action";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { createReceiptAction } from "../receipts-actions";
import type { ClientStatement, OpenItem, ReceiptsScreenData } from "../receipts";
import { chargeMethodValues } from "../schemas";
import type { ChargeMethod } from "../summary";
import { shortDate } from "../labels";
import { methodOption } from "./option-icon";
import styles from "./receipts.module.css";

type Step = "receipt" | "items";
/** O que a pessoa digitou numa parcela, em dígitos de centavos, como o campo de moeda guarda. */
type Allocation = { on: boolean; amount: string; discount: string; interest: string };

const methodOptions = chargeMethodValues.map(methodOption);
const cents = (digits: string) => Number(digits || 0);
const fieldSteps: Record<string, Step> = { clientId: "receipt", receivedOn: "receipt", accountId: "receipt", method: "receipt", amount: "receipt", creditUsed: "receipt", note: "receipt", allocations: "items" };

/** Reparte um valor pelas parcelas da mais antiga para a mais nova, quitando cada uma antes de passar à seguinte. */
function distribute(items: OpenItem[], total: number): Record<string, Allocation> {
  let left = total;
  return Object.fromEntries(
    items.map((item) => {
      const take = Math.min(left, item.open);
      left -= take;
      return [item.installmentId, { on: take > 0, amount: take > 0 ? String(take) : "", discount: "", interest: "" }];
    }),
  );
}

export type NewReceiptWindowProps = { data: ReceiptsScreenData; clientId: string | null; onClose: () => void };

/**
 * O recebimento por cliente (2026-12-09, no caminho do Contas a Receber do SAP B1), na janela em segmentos da casa.
 * **Recebimento** diz de quem, quando, em que conta, por que meio e quanto entrou, e se o crédito do cliente entra
 * junto. **Parcelas** são as em aberto desse cliente, da mais antiga para a mais nova, cada uma com quanto baixar, o
 * desconto e os juros; "Distribuir" reparte o valor pelas mais antigas. O que sobra vira crédito do cliente, e a
 * identidade mostra a conta inteira ao vivo.
 */
export function NewReceiptWindow({ data, clientId: initialClient, onClose }: NewReceiptWindowProps) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const defaultAccount = data.accounts.find((account) => account.isDefault) ?? data.accounts[0];
  const [step, setStep] = useState<Step>("receipt");
  const [clientId, setClientId] = useState(initialClient && data.statements.some((statement) => statement.clientId === initialClient) ? initialClient : "");
  const [date, setDate] = useState(data.today);
  const [accountId, setAccountId] = useState(defaultAccount?.id ?? "");
  const [method, setMethod] = useState<ChargeMethod>("pix");
  const [amount, setAmount] = useState("");
  const [useCredit, setUseCredit] = useState(false);
  const [note, setNote] = useState("");
  const [allocations, setAllocations] = useState<Record<string, Allocation>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const statement: ClientStatement | null = data.statements.find((candidate) => candidate.clientId === clientId) ?? null;
  const items = statement?.openItems ?? [];
  const chosen = items.filter((item) => allocations[item.installmentId]?.on);
  const settled = chosen.reduce((sum, item) => sum + cents(allocations[item.installmentId]!.amount), 0);
  const discounts = chosen.reduce((sum, item) => sum + cents(allocations[item.installmentId]!.discount), 0);
  const interest = chosen.reduce((sum, item) => sum + cents(allocations[item.installmentId]!.interest), 0);
  const needed = settled - discounts + interest;
  const paid = cents(amount);
  const creditAvailable = statement?.credit ?? 0;
  /* O crédito entra só no que o dinheiro não cobre, e nunca além do saldo do cliente. */
  const creditUsed = useCredit ? Math.min(creditAvailable, Math.max(0, needed - paid)) : 0;
  const leftover = paid + creditUsed - needed;

  const chooseClient = (id: string) => {
    setClientId(id);
    setAllocations({});
    setUseCredit(false);
    setError(null);
  };

  const emptyAllocation: Allocation = { on: true, amount: "", discount: "", interest: "" };
  const setAllocation = (id: string, patch: Partial<Allocation>) => setAllocations((current) => ({ ...current, [id]: { ...emptyAllocation, ...current[id], ...patch } }));

  const autoDistribute = () => setAllocations(distribute(items, paid + (useCredit ? creditAvailable : 0)));

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await callAction(
      createReceiptAction({
        clientId,
        receivedOn: date,
        accountId,
        method,
        amount: paid,
        creditUsed,
        note,
        allocations: chosen.map((item) => ({ installmentId: item.installmentId, amount: cents(allocations[item.installmentId]!.amount), discount: cents(allocations[item.installmentId]!.discount), interest: cents(allocations[item.installmentId]!.interest) })),
      }),
    );
    setSaving(false);
    if (!result.ok) {
      setError({ message: result.error, field: result.field });
      const target = result.field ? fieldSteps[result.field.split(".")[0] ?? ""] : undefined;
      if (target) setStep(target);
      return;
    }
    toast({
      title: "Recebimento registrado",
      description: leftover > 0 ? `${formatMoney(leftover)} ficaram de crédito para o cliente.` : `${chosen.length} ${chosen.length === 1 ? "parcela baixada" : "parcelas baixadas"}.`,
      tone: "success",
    });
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
  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : "Registrar", icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };
  const errorOf = (field: string) => (error?.field === field ? error.message : undefined);
  const known = Boolean(error?.field && error.field in fieldSteps);
  const clientOptions = data.statements.filter((candidate) => candidate.openItems.length > 0 || candidate.credit > 0).map((candidate) => ({ value: candidate.clientId, label: candidate.company ?? candidate.name, caption: `${formatMoney(candidate.receivable)} a receber${candidate.overdue > 0 ? `, ${formatMoney(candidate.overdue)} vencido` : ""}`, media: <Avatar name={candidate.name} src={candidate.avatarUrl ?? undefined} size="xs" /> }));

  const receiptSegment = (
    <WindowForm>
      <WindowFormSection title="Recebimento">
        <Field label="Cliente" required revealError error={errorOf("clientId")}>
          <Select<string> label="Cliente" options={clientOptions} value={clientId || undefined} placeholder="Quem pagou" searchable searchPlaceholder="Buscar cliente" emptyLabel="Nenhum cliente com valor em aberto" disabled={saving} onChange={chooseClient} />
        </Field>
        <WindowFormRow>
          <Field label="Valor recebido" required revealError error={errorOf("amount")}>
            <Input type="text" mask="currency" inputMode="numeric" value={amount} placeholder="0,00" disabled={saving} onChange={(event) => setAmount(onlyDigits(event.target.value))} />
          </Field>
          <Field label="Data" required revealError error={errorOf("receivedOn")}>
            <DatePicker value={parseISO(date)} max={parseISO(data.today)} disabled={saving} onChange={(next) => setDate(next ? format(next, "yyyy-MM-dd") : data.today)} />
          </Field>
        </WindowFormRow>
        <WindowFormRow>
          <Field label="Forma" required revealError error={errorOf("method")}>
            <Select<ChargeMethod> label="Forma de pagamento" options={methodOptions} value={method} disabled={saving} onChange={setMethod} />
          </Field>
          <Field label="Conta de entrada" required revealError error={errorOf("accountId")}>
            <Select<string> label="Conta" options={data.accounts.map((account) => ({ value: account.id, label: account.name, media: <AccountMark account={account} /> }))} value={accountId || undefined} disabled={saving} onChange={setAccountId} />
          </Field>
        </WindowFormRow>
        {creditAvailable > 0 && (
          <Checkbox checked={useCredit} disabled={saving} onChange={(event) => setUseCredit(event.target.checked)}>
            Usar o crédito do cliente ({formatMoney(creditAvailable)} disponíveis)
          </Checkbox>
        )}
        <Field label="Observação" revealError error={errorOf("note")}>
          <Input type="text" value={note} maxLength={300} placeholder="Comprovante, banco, quem confirmou" disabled={saving} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </WindowFormSection>
    </WindowForm>
  );

  const itemsSegment = (
    <WindowForm>
      <WindowFormSection>
        {items.length === 0 ? (
          <Text as="p" variant="footnote" tone="tertiary">
            {statement ? "Esse cliente não tem parcela em aberto. O valor inteiro fica de crédito para ele." : "Escolha o cliente para ver as parcelas em aberto."}
          </Text>
        ) : (
          <>
            <Button className={styles.distribute} variant="secondary" size="sm" radius="md" iconStart={<ArrowsSplitIcon />} disabled={saving || paid + (useCredit ? creditAvailable : 0) === 0} onClick={autoDistribute}>
              Distribuir pelas mais antigas
            </Button>
            <ul className={styles.allocations} aria-label="Parcelas em aberto">
              {items.map((item) => {
                const value = allocations[item.installmentId];
                const late = item.dueDate < data.today;
                return (
                  <li key={item.installmentId} className={styles.allocation} data-on={value?.on ? "" : undefined}>
                    <Checkbox
                      checked={Boolean(value?.on)}
                      disabled={saving}
                      onChange={(event) => setAllocation(item.installmentId, event.target.checked ? { on: true, amount: value?.amount || String(item.open) } : { on: false })}
                    >
                      <span className={styles.allocationCopy}>
                        <Text as="span" variant="subheadline" weight="medium" truncate>
                          {item.reference}, {item.count > 1 ? `parcela ${item.number} de ${item.count}` : "parcela única"}
                        </Text>
                        <Text as="span" variant="caption1" tone={late ? "danger" : "tertiary"}>
                          {late ? "Venceu" : "Vence"} em {shortDate(item.dueDate)}, falta {formatMoney(item.open)}
                          {item.received > 0 ? ` de ${formatMoney(item.amount)}` : ""}
                        </Text>
                      </span>
                    </Checkbox>
                    {value?.on && (
                      <WindowFormRow columns={3}>
                        <Field label="Baixar">
                          <Input type="text" mask="currency" inputMode="numeric" aria-label={`Quanto baixar de ${item.reference}`} value={value.amount} disabled={saving} onChange={(event) => setAllocation(item.installmentId, { amount: onlyDigits(event.target.value) })} />
                        </Field>
                        <Field label="Desconto">
                          <Input type="text" mask="currency" inputMode="numeric" aria-label={`Desconto em ${item.reference}`} value={value.discount} placeholder="0,00" disabled={saving} onChange={(event) => setAllocation(item.installmentId, { discount: onlyDigits(event.target.value) })} />
                        </Field>
                        <Field label="Juros">
                          <Input type="text" mask="currency" inputMode="numeric" aria-label={`Juros em ${item.reference}`} value={value.interest} placeholder="0,00" disabled={saving} onChange={(event) => setAllocation(item.installmentId, { interest: onlyDigits(event.target.value) })} />
                        </Field>
                      </WindowFormRow>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </WindowFormSection>
      <WindowFormSection title="Conta do recebimento">
        <dl className={styles.summary}>
          <div>
            <dt>Baixado nas parcelas</dt>
            <dd>{formatMoney(settled)}</dd>
          </div>
          {discounts > 0 && (
            <div>
              <dt>Desconto concedido</dt>
              <dd>{formatMoney(-discounts)}</dd>
            </div>
          )}
          {interest > 0 && (
            <div>
              <dt>Juros cobrados</dt>
              <dd>{formatMoney(interest)}</dd>
            </div>
          )}
          {creditUsed > 0 && (
            <div>
              <dt>Crédito usado</dt>
              <dd>{formatMoney(-creditUsed)}</dd>
            </div>
          )}
          <div data-total="">
            <dt>{leftover >= 0 ? "Sobra para crédito do cliente" : "Falta receber"}</dt>
            <dd data-short={leftover < 0 ? "" : undefined}>{formatMoney(Math.abs(leftover))}</dd>
          </div>
        </dl>
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow="Recebimento"
      title="Novo recebimento"
      formRef={form}
      floating={floating}
      onSubmit={submit}
      segment={step}
      onSegmentChange={(id) => setStep(id as Step)}
      identity={
        <WindowIdentity
          media={<Avatar name={statement?.name ?? "Cliente"} src={statement?.avatarUrl ?? undefined} size="md" />}
          title={statement ? (statement.company ?? statement.name) : "Escolha o cliente"}
          pills={
            <WindowPill tone="value" icon={CoinsIcon}>
              {formatMoney(paid)}
            </WindowPill>
          }
          lines={[
            ...(statement ? [{ icon: UserIcon, label: `${formatMoney(statement.receivable)} a receber${statement.overdue > 0 ? `, ${formatMoney(statement.overdue)} vencido` : ""}` }] : []),
            ...(statement && statement.credit > 0 ? [{ icon: WalletIcon, label: `${formatMoney(statement.credit)} de crédito` }] : []),
            { icon: ListChecksIcon, label: `${chosen.length} ${chosen.length === 1 ? "parcela" : "parcelas"}, ${formatMoney(settled)}` },
            { icon: CalendarBlankIcon, label: format(parseISO(date), "dd/MM/yyyy") },
            { icon: BankIcon, label: data.accounts.find((account) => account.id === accountId)?.name ?? "Escolha a conta" },
          ]}
        />
      }
      segments={[
        { id: "receipt", label: "Recebimento", icon: HandCoinsIcon, content: receiptSegment },
        { id: "items", label: "Parcelas", icon: ListChecksIcon, count: chosen.length || undefined, content: itemsSegment },
      ]}
      footer={
        <>
          {(error && !known && <WindowFormAlert>{error.message}</WindowFormAlert>) || (leftover < 0 && chosen.length > 0 && <WindowFormAlert>Faltam {formatMoney(-leftover)} para cobrir as baixas escolhidas.</WindowFormAlert>)}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={!clientId || !accountId || paid + creditUsed === 0 || leftover < 0}>
            {saving ? "Salvando" : "Registrar recebimento"}
          </Button>
        </>
      }
    />
  );
}
