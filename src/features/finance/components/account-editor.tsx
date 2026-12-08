"use client";

import { BankIcon, CalendarBlankIcon, CheckIcon, CoinsIcon, HashIcon, StarIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { stageColorOptions } from "@/features/tasks/components/stages-dialog";
import { callAction } from "@/lib/action";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { saveAccountAction } from "../accounts-actions";
import { accountKinds, accountKindValues, bankKeys, bankOf, banks, type AccountHue, type AccountKind, type FinanceAccount } from "../accounts";
import { accountLimits } from "../schemas";
import { AccountMark } from "./account-mark";
import { dayYear, type Opened } from "./money";

const kindOptions = accountKindValues.map((value) => ({ value, label: accountKinds[value].label }));

const NO_BANK = "outro";

const bankOptions = [
  ...bankKeys.map((key) => ({ value: key as string, label: banks[key].label, media: <AccountMark account={{ bank: key, kind: "checking", hue: banks[key].hue }} /> })),
  { value: NO_BANK, label: "Outro banco ou sem banco" },
];

/**
 * Criar e editar uma conta (2026-10-27, da Le Ange): o nome, o tipo, o banco com agência e o fim do número, a cor
 * do cartão, a abertura e se é a conta padrão. O saldo de hoje não se digita aqui: para acertá-lo há o "Ajustar
 * saldo", que deixa o rastro no extrato.
 *
 * Na janela em segmentos desde 2026-12-08 (a pedido: "precisa usar o mesmo modelo que temos para adicionar [...] igual
 * tem do adicionar WhatsApp"): a conta, com o banco e o cartão, e a abertura, com o saldo, a data e a conta padrão; a
 * identidade no alto mostra o cartão vestido com o rascunho.
 */
export function AccountEditor({ opened, today, onClose }: { opened: Opened<FinanceAccount | null>; today: string; onClose: () => void }) {
  if (!opened) return null;
  return <AccountForm key={opened.key} account={opened.value ?? null} today={today} onClose={onClose} />;
}

function AccountForm({ account, today, onClose }: { account: FinanceAccount | null; today: string; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(account?.name ?? "");
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? "checking");
  const [bank, setBank] = useState(account?.bank ?? NO_BANK);
  const [agency, setAgency] = useState(account?.agency ?? "");
  const [lastDigits, setLastDigits] = useState(account?.lastDigits ?? "");
  const [hue, setHue] = useState<AccountHue>(account?.hue ?? "blue");
  const [opening, setOpening] = useState(account ? String(Math.abs(account.openingBalance)) : "");
  const [openingDate, setOpeningDate] = useState(account?.openingDate ?? today);
  const [isDefault, setIsDefault] = useState(account?.isDefault ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cash = kind === "cash";
  const close = () => {
    if (!saving) onClose();
  };

  /* O banco escolhido traz a cor dele, para o cartão nascer reconhecível; a pessoa ainda pode trocar. */
  const chooseBank = (value: string) => {
    setBank(value);
    const known = bankOf(value);
    if (known) setHue(known.hue);
  };

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await callAction(
      saveAccountAction({
        id: account?.id ?? null,
        name,
        kind,
        bank: cash || bank === NO_BANK ? null : bank,
        agency: cash || !agency.trim() ? null : agency.trim(),
        lastDigits: cash || !lastDigits.trim() ? null : lastDigits.trim(),
        hue,
        openingBalance: Number(opening || 0) * (account && account.openingBalance < 0 ? -1 : 1),
        openingDate,
        isDefault,
      }),
    );
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast({ title: account ? "Conta atualizada" : "Conta criada", description: name, tone: "success" });
    onClose();
    router.refresh();
  };

  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : account ? "Salvar conta" : "Criar conta", icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };

  const bankLabel = cash ? "Dinheiro em caixa" : (bankOf(bank)?.label ?? "Outro banco ou sem banco");
  const number = [agency.trim() && `Ag. ${agency.trim()}`, lastDigits.trim() && `final ${lastDigits.trim()}`].filter(Boolean).join(", ");

  const accountSegment = (
    <WindowForm>
      <WindowFormSection>
        <Field label="Nome da conta" required>
          <Input size="sm" value={name} maxLength={accountLimits.name} placeholder="Ex.: Itaú da empresa" disabled={saving} onChange={(event) => setName(event.target.value)} />
        </Field>
        <WindowFormRow>
          <Field label="Tipo" required>
            <Select<AccountKind> label="Tipo da conta" size="sm" options={kindOptions} value={kind} disabled={saving} onChange={setKind} />
          </Field>
          <Field label="Cor do cartão">
            <Select<string> label="Cor do cartão" size="sm" options={stageColorOptions} value={hue} disabled={saving} onChange={(value) => setHue(value as AccountHue)} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>
      {!cash && (
        <WindowFormSection title="Banco">
          <Field label="Banco ou operadora">
            <Select<string> label="Banco ou operadora" size="sm" searchable options={bankOptions} value={bank} disabled={saving} onChange={chooseBank} />
          </Field>
          <WindowFormRow>
            <Field label="Agência">
              <Input size="sm" inputMode="numeric" value={agency} maxLength={10} placeholder="0000" disabled={saving} onChange={(event) => setAgency(event.target.value.replace(/[^0-9-]/g, ""))} />
            </Field>
            <Field label="Fim do número da conta">
              <Input size="sm" inputMode="numeric" value={lastDigits} maxLength={6} placeholder="Os últimos 4 dígitos" disabled={saving} onChange={(event) => setLastDigits(onlyDigits(event.target.value))} />
            </Field>
          </WindowFormRow>
        </WindowFormSection>
      )}
    </WindowForm>
  );

  const openingSegment = (
    <WindowForm>
      <WindowFormSection>
        <WindowFormRow>
          <Field label="Saldo de abertura" required>
            <Input size="sm" mask="currency" inputMode="numeric" value={opening} placeholder="0,00" disabled={saving} onChange={(event) => setOpening(onlyDigits(event.target.value))} />
          </Field>
          <Field label="Data da abertura" required>
            <DatePicker size="sm" value={parseISO(openingDate)} max={parseISO(today)} disabled={saving} onChange={(date) => setOpeningDate(date ? format(date, "yyyy-MM-dd") : today)} />
          </Field>
        </WindowFormRow>
        <Text as="p" variant="footnote" tone="secondary">
          {account
            ? `A abertura é de onde o extrato parte; o saldo de hoje é ${formatMoney(account.balance)}. Para acertar o de hoje, use "Ajustar saldo".`
            : "O saldo da conta no dia em que ela entra no sistema. Dali em diante, o saldo é sempre o que entrou menos o que saiu."}
        </Text>
      </WindowFormSection>
      {!account?.isDefault && (
        <WindowFormSection title="Situação">
          <Switch checked={isDefault} disabled={saving} onChange={(event) => setIsDefault(event.target.checked)}>
            Conta padrão: recebe o que for lançado sem dizer a conta
          </Switch>
        </WindowFormSection>
      )}
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow="Conta"
      title={account ? `Editar ${account.name}` : "Nova conta"}
      formRef={form}
      floating={floating}
      onSubmit={(event) => void save(event)}
      identity={
        <WindowIdentity
          media={<AccountMark account={{ bank: cash || bank === NO_BANK ? null : bank, kind, hue }} size="md" />}
          title={name.trim() || "Nome da conta"}
          pills={
            <WindowPill tone="value" icon={CoinsIcon}>
              {formatMoney(account ? account.balance : Number(opening || 0))}
            </WindowPill>
          }
          lines={[
            { icon: BankIcon, label: bankLabel },
            ...(cash ? [] : [{ icon: HashIcon, label: number || "Sem agência e número" }]),
            { icon: CalendarBlankIcon, label: `Aberta em ${dayYear(openingDate)}` },
          ]}
          badges={
            <>
              <Badge tone={accountKinds[kind].tone} size="sm">
                {accountKinds[kind].label}
              </Badge>
              {(isDefault || account?.isDefault) && (
                <Badge tone="warning" size="sm" icon={<StarIcon weight="fill" />}>
                  Padrão
                </Badge>
              )}
            </>
          }
        />
      }
      segments={[
        { id: "account", label: "Conta", icon: BankIcon, content: accountSegment },
        { id: "opening", label: "Abertura", icon: CalendarBlankIcon, content: openingSegment },
      ]}
      footer={
        <>
          {error && <WindowFormAlert>{error}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving}>
            {account ? "Salvar conta" : "Criar conta"}
          </Button>
        </>
      }
    />
  );
}
