"use client";

import { BankIcon, CalendarBlankIcon, CheckIcon, CoinsIcon, CurrencyCircleDollarIcon, HashIcon, PlusIcon, StarIcon, TrashIcon } from "@/components/ui/icon";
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
import { accountKinds, accountKindValues, bankKeys, bankOf, banks, pixKeyLabels, pixKeyMasks, type AccountHue, type AccountKind, type AccountPixKey, type FinanceAccount } from "../accounts";
import type { PixKeyType } from "@/lib/pix";
import { accountLimits } from "../schemas";
import styles from "./account-editor.module.css";
import { AccountMark } from "./account-mark";
import { dayYear, type Opened } from "./money";

const kindOptions = accountKindValues.map((value) => ({ value, label: accountKinds[value].label }));

const NO_BANK = "outro";

const pixTypeOptions = (Object.keys(pixKeyLabels) as PixKeyType[]).map((value) => ({ value, label: pixKeyLabels[value] }));

const pixPlaceholders: Record<PixKeyType, string> = { CPF: "000.000.000-00", CNPJ: "00.000.000/0000-00", EMAIL: "financeiro@empresa.com.br", PHONE: "(11) 99999-9999", EVP: "A chave aleatória do banco" };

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
  const [pixHolder, setPixHolder] = useState(account?.pix.holder ?? "");
  const [pixCity, setPixCity] = useState(account?.pix.city ?? "");
  const [pixKeys, setPixKeys] = useState<AccountPixKey[]>(account?.pix.keys ?? []);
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
        pix: { holder: pixHolder.trim() || null, city: pixCity.trim() || null, keys: pixKeys.filter((entry) => entry.key.trim()) },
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

  const changeKey = (index: number, patch: Partial<AccountPixKey>) => setPixKeys((current) => current.map((entry, at) => (at === index ? { ...entry, ...patch } : entry)));

  /* O Pix da conta (2026-12-15): quem recebe e a cidade, que o código do Pix exige, e as chaves. A janela do Pix da
     conversa oferece estas chaves prontas, para ninguém digitar a chave a cada cobrança. */
  const pixSegment = (
    <WindowForm>
      <WindowFormSection>
        <WindowFormRow>
          <Field label="Quem recebe">
            <Input size="sm" value={pixHolder} maxLength={25} placeholder="Nome da empresa" disabled={saving} onChange={(event) => setPixHolder(event.target.value)} />
          </Field>
          <Field label="Cidade">
            <Input size="sm" value={pixCity} maxLength={15} placeholder="São Paulo" disabled={saving} onChange={(event) => setPixCity(event.target.value)} />
          </Field>
        </WindowFormRow>
        <Text as="p" variant="footnote" tone="secondary">
          O nome e a cidade que aparecem no app do banco de quem paga.
        </Text>
      </WindowFormSection>
      <WindowFormSection title="Chaves">
        {pixKeys.map((entry, index) => (
          <div key={index} className={styles.pixKey}>
            <Field label="Tipo">
              <Select<string> label="Tipo da chave" size="sm" options={pixTypeOptions} value={entry.type} disabled={saving} onChange={(value) => changeKey(index, { type: value as PixKeyType, key: "" })} />
            </Field>
            <Field label="Chave">
              {pixKeyMasks[entry.type] ? (
                <Input key={entry.type} size="sm" type="text" mask={pixKeyMasks[entry.type]} value={entry.key} placeholder={pixPlaceholders[entry.type]} disabled={saving} onChange={(event) => changeKey(index, { key: onlyDigits(event.target.value) })} />
              ) : (
                <Input key={entry.type} size="sm" type={entry.type === "EMAIL" ? "email" : "text"} value={entry.key} maxLength={77} placeholder={pixPlaceholders[entry.type]} disabled={saving} onChange={(event) => changeKey(index, { key: entry.type === "EMAIL" ? event.target.value.replace(/\s/g, "").toLowerCase() : event.target.value.trim() })} />
              )}
            </Field>
            <Button variant="ghost" size="sm" radius="md" iconOnly aria-label="Tirar esta chave" disabled={saving} onClick={() => setPixKeys((current) => current.filter((_, at) => at !== index))}>
              <TrashIcon />
            </Button>
          </div>
        ))}
        {pixKeys.length < 5 && (
          <div>
            <Button variant="outline" size="sm" radius="md" iconStart={<PlusIcon />} disabled={saving} onClick={() => setPixKeys((current) => [...current, { type: current.length === 0 ? "CNPJ" : "EVP", key: "" }])}>
              Adicionar chave
            </Button>
          </div>
        )}
      </WindowFormSection>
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
        ...(cash ? [] : [{ id: "pix", label: "Pix", icon: CurrencyCircleDollarIcon, content: pixSegment }]),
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
