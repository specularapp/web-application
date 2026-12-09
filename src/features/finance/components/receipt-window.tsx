"use client";

import { ArrowUUpLeftIcon, BankIcon, CalendarBlankIcon, CheckIcon, CoinsIcon, InfoIcon, ListChecksIcon, NotePencilIcon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SegmentedWindow, WindowFields, WindowForm, WindowFormAlert, WindowFormSection, WindowIdentity, WindowPill, type WindowField } from "@/components/ui/segmented-window";
import { Textarea } from "@/components/ui/textarea";
import { callAction } from "@/lib/action";
import { formatMoney } from "@/lib/utils/format";
import { cancelReceiptAction } from "../receipts-actions";
import type { FinanceReceipt } from "../receipts";
import { chargeMethods, shortDate } from "../labels";

type Props = { receipt: FinanceReceipt; accountName: string; onClose: () => void };

function identity(receipt: FinanceReceipt, accountName: string) {
  const method = chargeMethods[receipt.method];
  return (
    <WindowIdentity
      media={<Avatar name={receipt.clientName} src={receipt.avatarUrl ?? undefined} size="lg" shape="rounded" />}
      title={receipt.clientCompany ?? receipt.clientName}
      pills={
        <>
          <WindowPill>{receipt.number}</WindowPill>
          <WindowPill tone="value" icon={CoinsIcon}>
            {formatMoney(receipt.amount)}
          </WindowPill>
        </>
      }
      lines={[
        { icon: CalendarBlankIcon, label: `Recebido em ${shortDate(receipt.date)}` },
        { icon: method.icon, label: method.label },
        { icon: BankIcon, label: `Entrou em ${accountName}` },
      ]}
      badges={
        receipt.cancelled ? (
          <Badge tone="neutral" size="sm">
            Estornado
          </Badge>
        ) : (
          <Badge tone="success" size="sm">
            Registrado
          </Badge>
        )
      }
    />
  );
}

/**
 * A ficha de um recebimento (2026-12-09): o que entrou, o crédito usado e a sobra, e cada parcela que ele baixou com o
 * desconto e os juros. Estornar pede o motivo e desfaz tudo de uma vez pela função do banco: as parcelas voltam a
 * dever, a movimentação é cancelada e o crédito que ele mexeu some.
 */
export function ReceiptWindow({ receipt, accountName, onClose }: Props) {
  const [undoing, setUndoing] = useState(false);
  if (undoing) return <UndoReceiptWindow receipt={receipt} accountName={accountName} onClose={onClose} onBack={() => setUndoing(false)} />;

  const fields: WindowField[] = [
    { label: "Cliente", value: receipt.clientCompany ?? receipt.clientName, span: 2, strong: true },
    { label: "Conta", value: accountName, span: 2 },
    { label: "Valor recebido", value: formatMoney(receipt.amount), span: 2, strong: true },
    { label: "Crédito usado", value: formatMoney(receipt.creditUsed), span: 2 },
    { label: "Sobra para crédito", value: formatMoney(receipt.advance), span: 2 },
    { label: "Forma", value: chargeMethods[receipt.method].label, span: 2 },
    ...(receipt.note ? [{ label: "Observação", value: receipt.note, span: "total" as const }] : []),
    ...(receipt.cancelReason ? [{ label: "Motivo do estorno", value: receipt.cancelReason, span: "total" as const }] : []),
  ];

  const allocations: WindowField[] = receipt.allocations.flatMap((allocation) => [
    { label: `${allocation.reference}, parcela ${allocation.number}`, value: allocation.chargeTitle, span: 2 as const },
    {
      label: "Baixado",
      value: `${formatMoney(allocation.amount)}${allocation.discount > 0 ? `, desconto ${formatMoney(allocation.discount)}` : ""}${allocation.interest > 0 ? `, juros ${formatMoney(allocation.interest)}` : ""}`,
      span: 2 as const,
    },
  ]);

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Recebimento"
      title={receipt.number}
      identity={identity(receipt, accountName)}
      segments={[
        { id: "summary", label: "Resumo", icon: InfoIcon, content: <WindowFields sections={[{ fields }]} /> },
        { id: "allocations", label: "Parcelas", icon: ListChecksIcon, count: receipt.allocations.length || undefined, content: <WindowFields sections={[{ fields: allocations.length > 0 ? allocations : [{ label: "Parcelas", value: "Nenhuma: o valor inteiro ficou de crédito para o cliente.", span: "total" }] }]} /> },
      ]}
      actions={receipt.cancelled ? undefined : [{ label: "Estornar", icon: ArrowUUpLeftIcon, tone: "danger", onClick: () => setUndoing(true) }]}
    />
  );
}

function UndoReceiptWindow({ receipt, accountName, onClose, onBack }: Props & { onBack: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const result = await callAction(cancelReceiptAction({ id: receipt.id, reason }));
    setSaving(false);
    if (!result.ok) return setError(result.error);
    toast({ title: "Recebimento estornado", description: "As parcelas voltaram a dever e a movimentação foi cancelada.", tone: "success" });
    onClose();
    router.refresh();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void save();
  };
  const back = () => {
    if (!saving) onBack();
  };
  const floating: FloatingActions = {
    primary: { label: saving ? "Estornando" : "Estornar", icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Voltar", onClick: back },
  };

  return (
    <SegmentedWindow
      open
      onClose={back}
      closeDisabled={saving}
      eyebrow="Recebimento"
      title={`Estornar ${receipt.number}`}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      identity={identity(receipt, accountName)}
      segments={[
        {
          id: "reason",
          label: "Motivo",
          icon: NotePencilIcon,
          content: (
            <WindowForm>
              <WindowFormSection>
                <Field label="Motivo do estorno" required>
                  <Textarea rows={3} value={reason} maxLength={300} placeholder="Por que o recebimento está sendo desfeito" disabled={saving} onChange={(event) => setReason(event.target.value)} />
                </Field>
              </WindowFormSection>
            </WindowForm>
          ),
        },
      ]}
      footer={
        <>
          {error && <WindowFormAlert>{error}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={back}>
            Voltar
          </Button>
          <Button type="submit" variant="danger" size="sm" radius="md" iconStart={<ArrowUUpLeftIcon />} loading={saving} disabled={reason.trim().length < 2}>
            {saving ? "Estornando" : "Estornar recebimento"}
          </Button>
        </>
      }
    />
  );
}
