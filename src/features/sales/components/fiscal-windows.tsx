"use client";

import { CalendarBlankIcon, CheckIcon, CoinsIcon, NotePencilIcon, ReceiptIcon, SealCheckIcon, UserIcon } from "@/components/ui/icon";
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
import { Textarea } from "@/components/ui/textarea";
import { callAction } from "@/lib/action";
import { houseDay } from "@/lib/utils/day";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { cancelInvoiceAction, orderStepAction, reconcileInvoiceAction, rejectInvoiceAction } from "../actions";
import type { SalesDocument } from "../types";

const fieldLabels: Record<string, string> = { fiscalNumber: "número", fiscalSeries: "série", accessKey: "chave", verificationCode: "código", protocol: "protocolo", authorizedAt: "data" };

function Identity({ document, icon }: { document: SalesDocument; icon: typeof ReceiptIcon }) {
  return (
    <WindowIdentity
      media={<Avatar name={document.client.name} src={document.client.avatarUrl ?? undefined} size="md" />}
      title={document.title}
      pills={
        <>
          <WindowPill icon={icon}>{document.number}</WindowPill>
          <WindowPill tone="value" icon={CoinsIcon}>
            {formatMoney(document.total)}
          </WindowPill>
        </>
      }
      lines={[
        { icon: UserIcon, label: document.client.company ?? document.client.name },
        { icon: CalendarBlankIcon, label: `Emitido em ${format(parseISO(document.issuedAt), "dd/MM/yyyy")}` },
      ]}
    />
  );
}

/**
 * A conciliação fiscal da nota (2026-12-09): o que a prefeitura ou a Sefaz devolveram (número, série, chave de acesso,
 * código de verificação, protocolo e data) entra na nota, e ela passa a autorizada. Na NF-e a chave de 44 dígitos é
 * obrigatória; na NFS-e manda o número e, quando a prefeitura dá, o código de verificação.
 */
export function ReconcileWindow({ document, onClose }: { document: SalesDocument; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const today = houseDay();
  const fiscal = document.invoice?.fiscal;
  const nfe = fiscal?.kind === "nfe";
  const [values, setValues] = useState({ fiscalNumber: fiscal?.number ?? "", fiscalSeries: fiscal?.series ?? "1", accessKey: fiscal?.accessKey ?? "", verificationCode: fiscal?.verificationCode ?? "", protocol: fiscal?.protocol ?? "", authorizedAt: today });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const set = (field: keyof typeof values, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setError(null);
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const result = await callAction(reconcileInvoiceAction({ id: document.id, ...values }));
    setSaving(false);
    if (!result.ok) return setError({ message: result.error, field: result.field });
    toast({ title: "Nota conciliada", description: `${document.number} está autorizada com o número ${values.fiscalNumber}.`, tone: "success" });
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
    primary: { label: saving ? "Salvando" : "Conciliar", icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };
  const errorOf = (field: string) => (error?.field === field ? error.message : undefined);

  const content = (
    <WindowForm>
      <WindowFormSection title={nfe ? "O que a Sefaz devolveu" : "O que a prefeitura devolveu"}>
        <WindowFormRow>
          <Field label="Número da nota" required revealError error={errorOf("fiscalNumber")}>
            <Input type="text" inputMode="numeric" value={values.fiscalNumber} maxLength={15} placeholder="000123" disabled={saving} onChange={(event) => set("fiscalNumber", onlyDigits(event.target.value))} />
          </Field>
          <Field label="Série" revealError error={errorOf("fiscalSeries")}>
            <Input type="text" value={values.fiscalSeries} maxLength={5} placeholder="1" disabled={saving} onChange={(event) => set("fiscalSeries", event.target.value.replace(/[^0-9A-Za-z]/g, ""))} />
          </Field>
        </WindowFormRow>
        <Field label="Chave de acesso" required={nfe} revealError error={errorOf("accessKey")}>
          <Input type="text" inputMode="numeric" value={values.accessKey} maxLength={44} placeholder={nfe ? "Os 44 dígitos da chave" : "Só na NF-e"} disabled={saving} onChange={(event) => set("accessKey", onlyDigits(event.target.value))} />
        </Field>
        <WindowFormRow>
          <Field label="Código de verificação" revealError error={errorOf("verificationCode")}>
            <Input type="text" value={values.verificationCode} maxLength={60} placeholder="Da NFS-e" disabled={saving} onChange={(event) => set("verificationCode", event.target.value)} />
          </Field>
          <Field label="Protocolo" revealError error={errorOf("protocol")}>
            <Input type="text" value={values.protocol} maxLength={60} placeholder="Da autorização" disabled={saving} onChange={(event) => set("protocol", event.target.value)} />
          </Field>
        </WindowFormRow>
        <Field label="Autorizada em" required revealError error={errorOf("authorizedAt")}>
          <DatePicker value={parseISO(values.authorizedAt)} max={parseISO(today)} disabled={saving} onChange={(next) => set("authorizedAt", next ? format(next, "yyyy-MM-dd") : today)} />
        </Field>
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow={nfe ? "NF-e" : "NFS-e"}
      title={`Conciliar ${document.number}`}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      identity={<Identity document={document} icon={ReceiptIcon} />}
      segments={[{ id: "fiscal", label: "Dados fiscais", icon: SealCheckIcon, content }]}
      footer={
        <>
          {error && !(error.field && error.field in fieldLabels) && <WindowFormAlert>{error.message}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={!values.fiscalNumber || (nfe && values.accessKey.length !== 44)}>
            {saving ? "Salvando" : "Conciliar nota"}
          </Button>
        </>
      }
    />
  );
}

export type ReasonKind = "reject" | "cancelInvoice" | "cancelOrder";

const reasonCopy: Record<ReasonKind, { eyebrow: string; title: string; button: string; done: string; placeholder: string }> = {
  reject: { eyebrow: "Nota fiscal", title: "Marcar como rejeitada", button: "Marcar rejeitada", done: "Nota marcada como rejeitada", placeholder: "O que a prefeitura ou a Sefaz recusou" },
  cancelInvoice: { eyebrow: "Nota fiscal", title: "Cancelar nota", button: "Cancelar nota", done: "Nota cancelada", placeholder: "Por que a nota está sendo cancelada" },
  cancelOrder: { eyebrow: "Pedido de venda", title: "Cancelar pedido", button: "Cancelar pedido", done: "Pedido cancelado", placeholder: "Por que o pedido não segue" },
};

/**
 * O motivo do que não tem volta (rejeitar a nota, cancelar a nota, cancelar o pedido), pedido numa janela curta antes
 * de gravar: o motivo fica no documento, e é o que alguém vai ler depois para entender o que houve.
 */
export function ReasonWindow({ kind, document, onClose }: { kind: ReasonKind; document: SalesDocument; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const copy = reasonCopy[kind];
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const result =
      kind === "reject"
        ? await callAction(rejectInvoiceAction({ id: document.id, reason }))
        : kind === "cancelInvoice"
          ? await callAction(cancelInvoiceAction({ id: document.id, reason }))
          : await callAction(orderStepAction({ id: document.id, operation: "cancel", reason }));
    setSaving(false);
    if (!result.ok) return setError(result.error);
    toast({ title: copy.done, description: document.number, tone: "success" });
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
    primary: { label: saving ? "Salvando" : copy.button, icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };

  const content = (
    <WindowForm>
      <WindowFormSection>
        <Field label="Motivo" required>
          <Textarea rows={3} value={reason} maxLength={300} placeholder={copy.placeholder} disabled={saving} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow={copy.eyebrow}
      title={copy.title}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      identity={<Identity document={document} icon={ReceiptIcon} />}
      segments={[{ id: "reason", label: "Motivo", icon: NotePencilIcon, content }]}
      footer={
        <>
          {error && <WindowFormAlert>{error}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Voltar
          </Button>
          <Button type="submit" variant="danger" size="sm" radius="md" loading={saving} disabled={reason.trim().length < 2}>
            {saving ? "Salvando" : copy.button}
          </Button>
        </>
      }
    />
  );
}
