"use client";

import { PlusIcon, TrashIcon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { NumberStep } from "@/components/ui/number-step";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import { catalogUnits, defaultUnit, unitKind, unitNouns, unitsFor } from "@/features/catalog/units";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { lineKindLabels, quantityLabel, type CatalogKind, type CatalogUnit, type DocumentLine, type SalesCatalogOption } from "../types";
import styles from "./form-parts.module.css";

/* As peças que as janelas de pedido, entrega, nota e devolução dividem (2026-12-09). */

/** Uma linha livre em edição: o preço fica em dígitos de centavos, como o campo de moeda da casa guarda. */
export type DraftLine = { key: string; catalogItemId: string | null; name: string; unit: CatalogUnit; quantity: number; unitPrice: string };

export const draftLineTotal = (line: DraftLine) => Math.round(line.quantity * Number(line.unitPrice || 0));

export const blankLine = (kind: CatalogKind = "product"): DraftLine => ({ key: crypto.randomUUID(), catalogItemId: null, name: "", unit: defaultUnit[kind], quantity: 1, unitPrice: "" });


/** Quantos produtos e quantos serviços, em palavras: "2 produtos e 1 serviço". */
export function kindCount(lines: { unit: CatalogUnit }[]) {
  const products = lines.filter((line) => unitKind(line.unit) === "product").length;
  const services = lines.length - products;
  const part = (count: number, one: string, many: string) => (count === 1 ? `1 ${one}` : `${count} ${many}`);
  return [products > 0 ? part(products, "produto", "produtos") : "", services > 0 ? part(services, "serviço", "serviços") : ""].filter(Boolean).join(" e ") || "Nenhum item";
}

const FREE = "__livre__";

/** O que ainda dá para vender de um item com estoque: o que há menos o que os pedidos abertos já reservaram. */
export const available = (item: SalesCatalogOption) => item.onHand - item.committed;

type LineEditorProps = {
  lines: DraftLine[];
  catalog: SalesCatalogOption[];
  /** Só um tipo, como na nota avulsa: a NF-e leva só produto, e a NFS-e, só serviço. Sem ele, o pedido aceita os dois. */
  only?: CatalogKind;
  disabled?: boolean;
  onChange: (lines: DraftLine[]) => void;
};

/**
 * O editor de itens do pedido e da nota avulsa: cada linha escolhe um item do catálogo (que preenche nome, unidade e
 * preço) ou fica livre, e tem quantidade e preço. Item com estoque mostra quanto está disponível, em vermelho quando
 * a quantidade passa dele, para a pessoa ver antes de o banco recusar a entrega.
 */
export function LineEditor({ lines, catalog, only, disabled, onChange }: LineEditorProps) {
  /* O catálogo em dois blocos, produtos e depois serviços, cada item dizendo o tipo na legenda: é a mesma lista que o
     pedido mistura e que a nota separa. */
  const offered = catalog.filter((item) => !only || item.kind === only).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "product" ? -1 : 1));
  const options = [
    { value: FREE, label: "Item livre", caption: "Sem ligação com o cadastro" },
    ...offered.map((item) => ({
      value: item.id,
      label: item.name,
      caption: [lineKindLabels[item.kind], formatMoney(item.price), item.trackStock ? `${quantityLabel(available(item))} disponíveis` : ""].filter(Boolean).join(", "),
    })),
  ];
  const unitOptions = (only ? unitsFor(only) : catalogUnits).map((unit) => ({ value: unit, label: unitNouns[unit].charAt(0).toUpperCase() + unitNouns[unit].slice(1), caption: only ? undefined : lineKindLabels[unitKind(unit)] }));

  const update = (key: string, patch: Partial<DraftLine>) => onChange(lines.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  const pick = (key: string, value: string) => {
    if (value === FREE) return update(key, { catalogItemId: null });
    const item = catalog.find((candidate) => candidate.id === value);
    if (item) update(key, { catalogItemId: item.id, name: item.name, unit: item.unit, unitPrice: String(item.price) });
  };

  return (
    <>
      <ul className={styles.list} aria-label="Itens">
        {lines.map((line, index) => {
          const item = line.catalogItemId ? catalog.find((candidate) => candidate.id === line.catalogItemId) : undefined;
          const free = item ? available(item) : null;
          return (
            <li key={line.key} className={styles.row}>
              <div className={styles.rowHead}>
                <Select<string> label={`Item ${index + 1}`} options={options} value={line.catalogItemId ?? FREE} searchable disabled={disabled} onChange={(value) => pick(line.key, value)} />
                <IconButton label={`Tirar o item ${index + 1}`} variant="ghost" size="sm" disabled={disabled || lines.length === 1} onClick={() => onChange(lines.filter((candidate) => candidate.key !== line.key))}>
                  <TrashIcon />
                </IconButton>
              </div>
              {!line.catalogItemId && (
                <div className={styles.freeRow}>
                  <Input type="text" aria-label={`Nome do item ${index + 1}`} value={line.name} maxLength={120} placeholder="O que está sendo vendido" disabled={disabled} onChange={(event) => update(line.key, { name: event.target.value })} />
                  <Select<CatalogUnit> label={`Unidade do item ${index + 1}`} options={unitOptions} value={line.unit} disabled={disabled} onChange={(unit) => update(line.key, { unit })} />
                </div>
              )}
              <div className={styles.rowFields}>
                <Field label="Quantidade">
                  <NumberStep label={`Quantidade do item ${index + 1}`} value={line.quantity} min={item?.trackStock ? 1 : 0.001} max={1_000_000} step={1} decimals={item?.trackStock ? 0 : 3} disabled={disabled} onChange={(quantity) => update(line.key, { quantity })} unit={unitNouns[line.unit]} />
                </Field>
                <Field label="Preço unitário">
                  <Input type="text" mask="currency" inputMode="numeric" aria-label={`Preço do item ${index + 1}`} value={line.unitPrice} placeholder="0,00" disabled={disabled} onChange={(event) => update(line.key, { unitPrice: onlyDigits(event.target.value) })} />
                </Field>
                <span className={styles.rowTotal}>
                  <Text as="span" variant="subheadline" weight="semibold">
                    {formatMoney(draftLineTotal(line))}
                  </Text>
                  <Text as="span" variant="caption1" tone="secondary">
                    {lineKindLabels[unitKind(line.unit)]}
                  </Text>
                  {free !== null && (
                    <Text as="span" variant="caption1" tone="tertiary" className={styles.stock} data-low={line.quantity > free ? "" : undefined}>
                      {quantityLabel(free)} disponíveis
                    </Text>
                  )}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <Button className={styles.add} variant="outline" size="sm" radius="md" iconStart={<PlusIcon />} disabled={disabled} onClick={() => onChange([...lines, blankLine(only)])}>
        Adicionar item
      </Button>
    </>
  );
}

export type CopyLine = { line: DocumentLine; max: number; hint: string };

type CopyLinesProps = {
  rows: CopyLine[];
  values: Record<string, number>;
  disabled?: boolean;
  onChange: (values: Record<string, number>) => void;
};

/** As quantidades que o documento novo copia de cada linha do de origem, até o que ainda falta nela. */
export function CopyLines({ rows, values, disabled, onChange }: CopyLinesProps) {
  return (
    <ul className={styles.list} aria-label="Itens">
      {rows.map(({ line, max, hint }) => (
        <li key={line.id} className={`${styles.row} ${styles.copy}`}>
          <span className={styles.copyName}>
            <Text as="span" variant="subheadline" weight="medium" truncate>
              {line.name}
            </Text>
            <Text as="span" variant="caption1" tone="tertiary">
              {hint}
            </Text>
          </span>
          <NumberStep
            label={`Quantidade de ${line.name}`}
            value={values[line.id] ?? 0}
            min={0}
            max={max}
            step={1}
            decimals={line.trackStock ? 0 : 3}
            disabled={disabled || max === 0}
            onChange={(quantity) => onChange({ ...values, [line.id]: quantity })}
          />
        </li>
      ))}
    </ul>
  );
}

/** Subtotal, desconto e total, no pé do segmento de valores. */
export function TotalsSummary({ subtotal, discount, extra }: { subtotal: number; discount: number; extra?: { label: string; value: string }[] }) {
  return (
    <dl className={styles.summary}>
      <div>
        <dt>Itens</dt>
        <dd>{formatMoney(subtotal)}</dd>
      </div>
      {discount > 0 && (
        <div>
          <dt>Desconto</dt>
          <dd>{formatMoney(-discount)}</dd>
        </div>
      )}
      {extra?.map((entry) => (
        <div key={entry.label}>
          <dt>{entry.label}</dt>
          <dd>{entry.value}</dd>
        </div>
      ))}
      <div data-total="">
        <dt>Total</dt>
        <dd>{formatMoney(Math.max(0, subtotal - discount))}</dd>
      </div>
    </dl>
  );
}
