"use client";

import { ArrowDownLeftIcon, ArrowSquareOutIcon, ArrowUpRightIcon, CalendarBlankIcon, FileTextIcon, InfoIcon, UserIcon } from "@/components/ui/icon";
import { SegmentedWindow, WindowFields, WindowIdentity, WindowPill, type WindowAction } from "@/components/ui/segmented-window";
import { CatalogArtwork } from "@/features/catalog/components/catalog-artwork";
import { unitQuantityLabels } from "@/features/catalog/units";
import { longDate } from "@/features/finance/labels";
import { formatMoney } from "@/lib/utils/format";
import { movementLabels, reasonLabels, type StockEntry } from "../types";

export type StockEntryWindowProps = {
  entry: StockEntry;
  onClose: () => void;
  onOpenProduct: () => void;
  onOpenOrigin?: () => void;
};

/**
 * Um movimento de estoque na janela de detalhe da casa (2026-12-10): o produto e a quantidade com sinal na identidade, e
 * um segmento com o tipo, o motivo, o dia, quem fez, o fornecedor, o custo e o documento. Movimento não se edita nem se
 * apaga: corrige-se com outro, como num razão. As ações levam à ficha do produto e ao pedido ou à nota de origem.
 */
export function StockEntryWindow({ entry, onClose, onOpenProduct, onOpenOrigin }: StockEntryWindowProps) {
  const incoming = entry.quantity > 0;
  const unit = unitQuantityLabels[entry.item.unit];
  const amount = `${incoming ? "+" : ""}${entry.quantity.toLocaleString("pt-BR")} ${unit}`;

  const actions: WindowAction[] = [
    { label: "Abrir o produto", icon: ArrowSquareOutIcon, onClick: onOpenProduct },
    ...(entry.origin && onOpenOrigin ? [{ label: entry.origin.kind === "pedido" ? "Abrir o pedido" : "Abrir a nota", icon: FileTextIcon, onClick: onOpenOrigin }] : []),
  ];

  const summary = (
    <WindowFields
      sections={[
        {
          title: "Movimento",
          fields: [
            { label: "Tipo", value: movementLabels[entry.kind] },
            { label: "Quantidade", value: amount, strong: true },
            { label: "Motivo", value: entry.reason ? reasonLabels[entry.reason] : entry.origin ? `Documento ${entry.origin.number}` : "Não informado", span: 2 },
            { label: "Dia", value: `${longDate(entry.day)} às ${entry.time}`, span: 2 },
            { label: "Por", value: entry.createdBy, span: 2 },
          ],
        },
        {
          title: "Compra",
          fields: [
            ...(entry.supplier ? [{ label: "Fornecedor", value: entry.supplier.name, span: 2 as const }] : []),
            ...(entry.unitCost !== null ? [{ label: "Custo unitário", value: formatMoney(entry.unitCost) }, { label: "Total", value: formatMoney(entry.unitCost * Math.abs(entry.quantity)), strong: true }] : []),
            ...(entry.documentNumber ? [{ label: "Documento", value: entry.documentNumber, span: 2 as const }] : []),
          ],
        },
        { fields: entry.note ? [{ label: "Observação", value: entry.note, span: "total" as const }] : [] },
      ]}
    />
  );

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Movimento de estoque"
      title={movementLabels[entry.kind]}
      actions={actions}
      identity={
        <WindowIdentity
          media={<CatalogArtwork item={entry.item} size="md" />}
          title={entry.item.name}
          pills={
            <>
              {entry.item.sku && <WindowPill>{entry.item.sku}</WindowPill>}
              <WindowPill tone="value" icon={incoming ? ArrowDownLeftIcon : ArrowUpRightIcon}>
                {amount}
              </WindowPill>
            </>
          }
          lines={[
            { icon: InfoIcon, label: entry.reason ? reasonLabels[entry.reason] : (entry.origin?.number ?? movementLabels[entry.kind]) },
            { icon: CalendarBlankIcon, label: `${longDate(entry.day)} às ${entry.time}` },
            { icon: UserIcon, label: entry.createdBy },
          ]}
        />
      }
      segments={[{ id: "summary", label: "Resumo", icon: InfoIcon, content: summary }]}
    />
  );
}
