"use client";

import { ArrowDownLeftIcon, ArrowUpRightIcon, CheckIcon, InfoIcon, NotePencilIcon, PackageIcon, ScalesIcon, TruckIcon, WarningIcon } from "@/components/ui/icon";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NumberStep } from "@/components/ui/number-step";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CatalogArtwork } from "@/features/catalog/components/catalog-artwork";
import { unitNouns, unitQuantityLabels } from "@/features/catalog/units";
import { callAction } from "@/lib/action";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { registerStockMovementAction } from "../actions";
import { stockLimits } from "../schemas";
import { operationLabels, operationReasons, reasonLabels, statusLooks, stockStatusOf, type StockLevel, type StockOperation, type StockReason, type StockSupplierOption } from "../types";

type Step = "movement" | "details";

const NO_SUPPLIER = "__sem__";

/* A arte neutra enquanto nenhum produto foi escolhido. */
const PLACEHOLDER = { id: "estoque", name: "Produto", imageUrl: null, hue: "gray" as const };

const operationOptions = (["entry", "exit", "adjustment"] as const).map((value) => ({ value, label: operationLabels[value] }));

/* O campo que o servidor recusou abre o segmento onde ele mora. */
const fieldSteps: Record<string, Step> = { itemId: "movement", quantity: "movement", counted: "movement", reason: "movement", kind: "movement", supplierId: "details", unitCost: "details", documentNumber: "details", note: "details" };

export type StockMovementWindowProps = {
  levels: StockLevel[];
  suppliers: StockSupplierOption[];
  /** O produto já escolhido, quando a janela abre do leque de um saldo. */
  itemId?: string | null;
  /** A operação já escolhida: entrada, saída ou ajuste. */
  operation?: StockOperation;
  onClose: () => void;
  /** Depois de registrar, além de fechar. */
  onDone: () => void;
};

const quantityText = (value: number, unit: StockLevel["unit"]) => `${value.toLocaleString("pt-BR")} ${unitQuantityLabels[unit]}`;

/**
 * Entrada, saída ou ajuste de estoque (2026-12-10, a pedido: "faça também a parte para controle de estoque"), na janela
 * em segmentos da casa no modo formulário. **Movimento** escolhe a operação, o produto, a quantidade (ou a contagem, no
 * ajuste) e o motivo; **Detalhes** traz o fornecedor, o custo unitário e o documento da compra na entrada, e a
 * observação em todas. A identidade mostra o saldo de agora e o que fica depois, para a pessoa ver o efeito antes de
 * gravar. A regra é a do banco: a saída não passa do saldo, a contagem precisa diferir dele, e a entrada com custo
 * recalcula o custo médio do produto.
 */
export function StockMovementWindow({ levels, suppliers, itemId = null, operation = "entry", onClose, onDone }: StockMovementWindowProps) {
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<Step>("movement");
  const [kind, setKind] = useState<StockOperation>(operation);
  const [selected, setSelected] = useState<string>(itemId ?? "");
  const [quantity, setQuantity] = useState(1);
  const [counted, setCounted] = useState<number | null>(null);
  const [reason, setReason] = useState<StockReason>(operationReasons[operation][0]);
  const [supplierId, setSupplierId] = useState(NO_SUPPLIER);
  const [unitCost, setUnitCost] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const level = levels.find((candidate) => candidate.id === selected) ?? null;
  const count = counted ?? level?.onHand ?? 0;
  const delta = !level ? 0 : kind === "entry" ? quantity : kind === "exit" ? -quantity : count - level.onHand;
  const after = level ? level.onHand + delta : 0;
  const afterStatus = level ? stockStatusOf({ onHand: after, available: after - level.committed, minimum: level.minimum }) : null;
  const tooMuch = Boolean(level && kind === "exit" && quantity > level.onHand);

  const changeKind = (next: StockOperation) => {
    setKind(next);
    setReason(operationReasons[next][0]);
    setError(null);
  };

  const pick = (id: string) => {
    setSelected(id);
    setCounted(null);
    setError(null);
  };

  const save = async () => {
    if (saving || !level) return;
    setSaving(true);
    setError(null);
    const base = { itemId: level.id, note };
    const input =
      kind === "entry"
        ? { ...base, kind, quantity, reason, supplierId: supplierId === NO_SUPPLIER ? null : supplierId, unitCost: unitCost === "" ? null : Number(unitCost), documentNumber }
        : kind === "exit"
          ? { ...base, kind, quantity, reason }
          : { ...base, kind, counted: count, reason };
    const result = await callAction(registerStockMovementAction(input));
    setSaving(false);
    if (!result.ok) {
      setError({ message: result.error, field: result.field });
      const target = result.field ? fieldSteps[result.field] : undefined;
      if (target) setStep(target);
      return;
    }
    toast({
      title: kind === "entry" ? "Entrada registrada" : kind === "exit" ? "Saída registrada" : "Estoque ajustado",
      description: `${level.name} fica com ${quantityText(after, level.unit)}.`,
      tone: "success",
    });
    onDone();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void save();
  };

  const close = () => {
    if (!saving) onClose();
  };

  const action = kind === "entry" ? "Registrar entrada" : kind === "exit" ? "Registrar saída" : "Ajustar saldo";
  const blocked = !level || tooMuch || (kind === "adjustment" && delta === 0);
  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : action, icon: <CheckIcon weight="bold" />, loading: saving, disabled: blocked, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };

  const errorOf = (field: string) => (error?.field === field ? error.message : undefined);
  const known = Boolean(error?.field && error.field in fieldSteps);

  const itemOptions = levels.map((candidate) => ({
    value: candidate.id,
    label: candidate.name,
    caption: [candidate.sku, `${quantityText(candidate.onHand, candidate.unit)} em estoque`].filter(Boolean).join(", "),
    media: <CatalogArtwork item={candidate} size="xs" />,
  }));
  const reasonOptions = operationReasons[kind].map((value) => ({ value, label: reasonLabels[value] }));
  const supplierOptions = [
    { value: NO_SUPPLIER, label: "Sem fornecedor" },
    ...suppliers.map((supplier) => ({ value: supplier.id, label: supplier.company ?? supplier.name, caption: supplier.company ? supplier.name : undefined, media: <Avatar name={supplier.name} src={supplier.avatarUrl ?? undefined} size="xs" /> })),
  ];
  const unit = level ? unitNouns[level.unit] : "unidade";

  const movementSegment = (
    <WindowForm>
      <WindowFormSection title="Operação">
        <SegmentedControl<StockOperation> label="Tipo do movimento" options={operationOptions} value={kind} onChange={changeKind} />
      </WindowFormSection>
      <WindowFormSection title="Produto">
        <Field label="Produto" required revealError error={errorOf("itemId")}>
          <Select<string> label="Produto" options={itemOptions} value={selected || undefined} placeholder="Escolha o produto" searchable searchPlaceholder="Buscar por nome ou código" disabled={saving} onChange={pick} />
        </Field>
        <WindowFormRow>
          {kind === "adjustment" ? (
            <Field label="Quantidade contada" required revealError error={errorOf("counted")}>
              <NumberStep label="Quantidade contada" value={count} min={0} max={stockLimits.quantity} step={1} decimals={0} unit={unit} disabled={saving || !level} onChange={setCounted} />
            </Field>
          ) : (
            <Field label={kind === "entry" ? "Quantidade que entrou" : "Quantidade que saiu"} required revealError error={errorOf("quantity")}>
              <NumberStep label="Quantidade" value={quantity} min={1} max={stockLimits.quantity} step={1} decimals={0} unit={unit} disabled={saving} onChange={setQuantity} />
            </Field>
          )}
          <Field label="Motivo" required revealError error={errorOf("reason")}>
            <Select<StockReason> label="Motivo" options={reasonOptions} value={reason} disabled={saving} onChange={setReason} />
          </Field>
        </WindowFormRow>
        {tooMuch && level && <WindowFormAlert>A saída passa do que há: {level.name} tem {quantityText(level.onHand, level.unit)}.</WindowFormAlert>}
        {kind === "adjustment" && level && delta === 0 && <WindowFormAlert>A contagem bate com o saldo. Mude a quantidade para ajustar.</WindowFormAlert>}
      </WindowFormSection>
    </WindowForm>
  );

  const detailsSegment = (
    <WindowForm>
      {kind === "entry" && (
        <WindowFormSection title="Compra">
          <Field label="Fornecedor" revealError error={errorOf("supplierId")}>
            <Select<string> label="Fornecedor" options={supplierOptions} value={supplierId} searchable searchPlaceholder="Buscar fornecedor" disabled={saving} onChange={setSupplierId} />
          </Field>
          <WindowFormRow>
            <Field label={`Custo por ${unit}`} revealError error={errorOf("unitCost")}>
              <Input type="text" name="unitCost" mask="currency" inputMode="numeric" value={unitCost} placeholder="0,00" disabled={saving} onChange={(event) => setUnitCost(onlyDigits(event.target.value))} />
            </Field>
            <Field label="Nota ou documento" revealError error={errorOf("documentNumber")}>
              <Input type="text" name="documentNumber" value={documentNumber} maxLength={stockLimits.document} placeholder="NF 12345" autoComplete="off" disabled={saving} onChange={(event) => setDocumentNumber(event.target.value)} />
            </Field>
          </WindowFormRow>
          {unitCost !== "" && level && <WindowFormAlert>O custo de {level.name} passa a ser o custo médio entre o que já havia e esta compra.</WindowFormAlert>}
        </WindowFormSection>
      )}
      <WindowFormSection title="Observação">
        <Field label={reason === "other" ? "O que aconteceu" : "Observação"} required={reason === "other"} revealError error={errorOf("note")}>
          <Textarea name="note" rows={3} value={note} maxLength={stockLimits.note} placeholder={kind === "exit" ? "Onde foi usado, o que quebrou" : kind === "adjustment" ? "Quem contou e o que explica a diferença" : "Lote, conferência do recebimento"} disabled={saving} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </WindowFormSection>
    </WindowForm>
  );

  const deltaLabel = delta === 0 ? "Sem mudança" : `${delta > 0 ? "+" : ""}${delta.toLocaleString("pt-BR")}`;

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow="Estoque"
      title={kind === "entry" ? "Nova entrada" : kind === "exit" ? "Nova saída" : "Ajuste de estoque"}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      segment={step}
      onSegmentChange={(id) => setStep(id as Step)}
      identity={
        <WindowIdentity
          media={<CatalogArtwork item={level ?? PLACEHOLDER} size="md" />}
          title={level?.name ?? "Escolha o produto"}
          pills={
            level ? (
              <>
                {level.sku && <WindowPill>{level.sku}</WindowPill>}
                <WindowPill tone="value" icon={kind === "entry" ? ArrowDownLeftIcon : kind === "exit" ? ArrowUpRightIcon : ScalesIcon}>
                  {deltaLabel}
                </WindowPill>
              </>
            ) : undefined
          }
          lines={
            level
              ? [
                  { icon: PackageIcon, label: `Agora ${quantityText(level.onHand, level.unit)}, depois ${quantityText(after, level.unit)}` },
                  { icon: InfoIcon, label: level.committed > 0 ? `${quantityText(level.committed, level.unit)} reservadas por pedidos` : "Nada reservado por pedidos" },
                  ...(afterStatus && afterStatus !== "normal" ? [{ icon: WarningIcon, label: `Depois: ${statusLooks[afterStatus].label.toLowerCase()}` }] : []),
                  ...(kind === "entry" && unitCost !== "" ? [{ icon: TruckIcon, label: `${formatMoney(Number(unitCost) * quantity)} nesta compra` }] : []),
                ]
              : [{ icon: InfoIcon, label: "O saldo e a reserva aparecem aqui" }]
          }
        />
      }
      segments={[
        { id: "movement", label: "Movimento", icon: kind === "entry" ? ArrowDownLeftIcon : kind === "exit" ? ArrowUpRightIcon : ScalesIcon, content: movementSegment },
        { id: "details", label: "Detalhes", icon: NotePencilIcon, content: detailsSegment },
      ]}
      footer={
        <>
          {error && !known && <WindowFormAlert>{error.message}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={blocked}>
            {saving ? "Salvando" : action}
          </Button>
        </>
      }
    />
  );
}
