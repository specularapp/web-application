"use client";

import { ArrowUUpLeftIcon, CalendarBlankIcon, CheckIcon, CoinsIcon, PackageIcon, ReceiptIcon, TruckIcon, UserIcon } from "@/components/ui/icon";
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
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Switch } from "@/components/ui/switch";
import { callAction } from "@/lib/action";
import { houseDay } from "@/lib/utils/day";
import { formatMoney } from "@/lib/utils/format";
import { createCreditNoteAction, createDeliveryAction } from "../actions";
import { quantityLabel, toCredit, toDeliver, type SalesDocument, type SalesLookups } from "../types";
import { CopyLines, type CopyLine } from "./form-parts";

type Mode = "delivery" | "credit";

export type CopyWindowProps = { mode: Mode; document: SalesDocument; lookups: SalesLookups; onClose: () => void };

/**
 * A entrega de um pedido e a devolução de uma nota (2026-12-09), as duas janelas que copiam quantidades do documento
 * de origem, na janela em segmentos da casa. A entrega parte do que falta entregar de cada linha e avisa o estoque
 * disponível; a devolução parte de zero (devolver é exceção), pede o motivo e diz se a mercadoria voltou ao estoque.
 */
export function CopyWindow({ mode, document, lookups, onClose }: CopyWindowProps) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const today = houseDay();
  const delivery = mode === "delivery";

  const rows: CopyLine[] = document.lines.map((line) => {
    if (delivery) {
      const item = line.catalogItemId ? lookups.catalog.find((candidate) => candidate.id === line.catalogItemId) : undefined;
      const stock = item?.trackStock ? `, ${quantityLabel(item.onHand)} em estoque` : "";
      return { line, max: toDeliver(line), hint: `Falta entregar ${quantityLabel(toDeliver(line))} de ${quantityLabel(line.quantity)}${stock}` };
    }
    return { line, max: toCredit(line), hint: `Faturado ${quantityLabel(line.quantity)}, já devolvido ${quantityLabel(line.credited)}` };
  });

  const [values, setValues] = useState<Record<string, number>>(() => Object.fromEntries(rows.map((row) => [row.line.id, delivery ? row.max : 0])));
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [returnStock, setReturnStock] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chosen = rows.filter((row) => (values[row.line.id] ?? 0) > 0);
  const gross = chosen.reduce((sum, row) => sum + Math.round((values[row.line.id] ?? 0) * row.line.unitPrice), 0);
  /* A devolução tem a mesma proporção de desconto da nota, como a função do banco calcula. */
  const value = delivery || document.subtotal === 0 ? gross : Math.round((gross * document.total) / document.subtotal);
  const short = delivery
    ? chosen.find((row) => {
        const item = row.line.catalogItemId ? lookups.catalog.find((candidate) => candidate.id === row.line.catalogItemId) : undefined;
        return item?.trackStock && (values[row.line.id] ?? 0) > item.onHand;
      })
    : undefined;
  const hasStock = !delivery && document.lines.some((line) => line.trackStock);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const lines = rows.map((row) => ({ lineId: row.line.id, quantity: values[row.line.id] ?? 0 }));
    const result = delivery
      ? await callAction(createDeliveryAction({ orderId: document.id, deliveredOn: date, note, lines }))
      : await callAction(createCreditNoteAction({ invoiceId: document.id, issuedOn: date, reason: note, returnStock: hasStock && returnStock, lines }));
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast({
      title: delivery ? "Entrega registrada" : "Devolução registrada",
      description: delivery ? "O estoque saiu e o pedido marcou o que foi entregue." : `${formatMoney(value)} abatidos do que a nota deve, e o que passar vira crédito do cliente.`,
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

  const label = delivery ? "Registrar entrega" : "Registrar devolução";
  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : label, icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };

  const content = (
    <WindowForm>
      <WindowFormSection title={delivery ? "O que saiu" : "O que voltou"}>
        <CopyLines rows={rows} values={values} disabled={saving} onChange={setValues} />
        {short && <WindowFormAlert>O estoque de {short.line.name} não cobre essa quantidade. Ajuste a entrega ou dê entrada no estoque pelo catálogo.</WindowFormAlert>}
      </WindowFormSection>
      <WindowFormSection title={delivery ? "Entrega" : "Devolução"}>
        <Field label={delivery ? "Data da entrega" : "Data da devolução"} required>
          <DatePicker value={parseISO(date)} max={parseISO(today)} disabled={saving} onChange={(next) => setDate(next ? format(next, "yyyy-MM-dd") : today)} />
        </Field>
        <Field label={delivery ? "Observação" : "Motivo"} required={!delivery}>
          <Input type="text" value={note} maxLength={300} placeholder={delivery ? "Quem recebeu, transportadora, romaneio" : "Por que o cliente devolveu"} disabled={saving} onChange={(event) => setNote(event.target.value)} />
        </Field>
        {hasStock && (
          <Switch checked={returnStock} disabled={saving} onChange={(event) => setReturnStock(event.target.checked)}>
            A mercadoria voltou ao estoque
          </Switch>
        )}
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow={delivery ? "Entrega" : "Devolução"}
      title={`${delivery ? "Entrega" : "Devolução"} de ${document.number}`}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      identity={
        <WindowIdentity
          media={<Avatar name={document.client.name} src={document.client.avatarUrl ?? undefined} size="md" />}
          title={document.title}
          pills={
            <>
              <WindowPill icon={delivery ? TruckIcon : ReceiptIcon}>{document.number}</WindowPill>
              {!delivery && (
                <WindowPill tone="value" icon={CoinsIcon}>
                  {formatMoney(value)}
                </WindowPill>
              )}
            </>
          }
          lines={[
            { icon: UserIcon, label: document.client.company ?? document.client.name },
            { icon: PackageIcon, label: `${chosen.length} de ${rows.length} ${rows.length === 1 ? "item" : "itens"}` },
            { icon: CalendarBlankIcon, label: format(parseISO(date), "dd/MM/yyyy") },
          ]}
        />
      }
      segments={[{ id: "copy", label: delivery ? "Entrega" : "Devolução", icon: delivery ? TruckIcon : ArrowUUpLeftIcon, content }]}
      footer={
        <>
          {error && <WindowFormAlert>{error}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={chosen.length === 0 || (!delivery && note.trim().length < 2)}>
            {saving ? "Salvando" : label}
          </Button>
        </>
      }
    />
  );
}
