"use client";

import { ArrowDownLeftIcon, ArrowSquareOutIcon, ArrowUpRightIcon, ArrowsDownUpIcon, CoinsIcon, InfoIcon, PackageIcon, ScalesIcon, ShoppingCartIcon, WarningIcon } from "@/components/ui/icon";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedWindow, WindowFields, WindowIdentity, WindowPill, type WindowAction } from "@/components/ui/segmented-window";
import { Spinner } from "@/components/ui/spinner";
import { Text } from "@/components/ui/text";
import { CatalogArtwork } from "@/features/catalog/components/catalog-artwork";
import { unitQuantityLabels } from "@/features/catalog/units";
import { shortDate } from "@/features/finance/labels";
import { formatMoney } from "@/lib/utils/format";
import { loadStockHistoryAction } from "../actions";
import { movementLabels, reasonLabels, statusLooks, stockValue, type StockEntry, type StockLevel, type StockOperation } from "../types";
import styles from "./stock.module.css";

export type StockLevelWindowProps = {
  level: StockLevel;
  onClose: () => void;
  onMove: (operation: StockOperation) => void;
  onOpenProduct: () => void;
  onOpenHistory: () => void;
};

/**
 * O estoque de um produto na janela de detalhe da casa (2026-12-10): a identidade com a situação e o disponível; o
 * segmento **Saldo** com o que há, o que está reservado, o que sobra, o aviso, o que cabe e o valor pelo custo médio; e
 * **Movimentos** com os últimos trinta, buscados quando a janela abre. As ações no pé da coluna são as três operações e
 * os atalhos para a ficha e para o histórico inteiro.
 */
export function StockLevelWindow({ level, onClose, onMove, onOpenProduct, onOpenHistory }: StockLevelWindowProps) {
  const [entries, setEntries] = useState<StockEntry[] | null>(null);
  const unit = unitQuantityLabels[level.unit];
  const quantity = (value: number) => `${value.toLocaleString("pt-BR")} ${unit}`;
  const look = statusLooks[level.status];
  const value = stockValue(level);

  useEffect(() => {
    let alive = true;
    void loadStockHistoryAction({ itemId: level.id }).then((found) => {
      if (alive) setEntries(found);
    });
    return () => {
      alive = false;
    };
  }, [level.id]);

  const actions: WindowAction[] = [
    { label: "Dar entrada", icon: ArrowDownLeftIcon, onClick: () => onMove("entry") },
    { label: "Dar saída", icon: ArrowUpRightIcon, onClick: () => onMove("exit"), disabled: level.onHand <= 0 },
    { label: "Ajustar pela contagem", icon: ScalesIcon, onClick: () => onMove("adjustment") },
    { label: "Abrir o produto", icon: ArrowSquareOutIcon, onClick: onOpenProduct },
  ];

  const balance = (
    <WindowFields
      sections={[
        {
          title: "Saldo",
          fields: [
            { label: "Em estoque", value: quantity(level.onHand), strong: true },
            { label: "Reservado", value: quantity(level.committed) },
            { label: "Disponível", value: quantity(level.available), strong: true },
            { label: "Avisar em", value: quantity(level.minimum) },
            { label: "Cabe", value: quantity(level.capacity) },
            { label: "Último movimento", value: level.lastMovementDay ? shortDate(level.lastMovementDay) : "Nenhum" },
          ],
        },
        {
          title: "Custo",
          fields: [
            { label: "Custo médio", value: level.cost === null ? "Não medido" : formatMoney(level.cost), span: 2 },
            { label: "Valor em estoque", value: value === null ? "Sem custo" : formatMoney(value), span: 2, strong: true },
          ],
        },
      ]}
    />
  );

  const history =
    entries === null ? (
      <Spinner label="Carregando os movimentos" />
    ) : entries.length === 0 ? (
      <EmptyState icon={ArrowsDownUpIcon} title="Nenhum movimento" description="As entradas, saídas, ajustes e entregas deste produto aparecem aqui." />
    ) : (
      <div className={styles.historyBlock}>
        <ul className={styles.history} aria-label="Últimos movimentos">
          {entries.map((entry) => {
            const tone = entry.quantity > 0 ? "in" : "out";
            return (
              <li key={entry.id} className={styles.historyRow}>
                <span className={styles.direction} data-tone={tone} aria-hidden="true">
                  {entry.quantity > 0 ? <ArrowDownLeftIcon /> : <ArrowUpRightIcon />}
                </span>
                <span className={styles.historyCopy}>
                  <Text as="span" variant="footnote" weight="medium" truncate>
                    {movementLabels[entry.kind]}
                    {entry.reason ? `, ${reasonLabels[entry.reason].toLowerCase()}` : ""}
                    {entry.origin ? `, ${entry.origin.number}` : ""}
                  </Text>
                  <Text as="span" variant="caption1" tone="secondary" truncate>
                    {[`${shortDate(entry.day)} às ${entry.time}`, entry.createdBy, entry.note].filter(Boolean).join(", ")}
                  </Text>
                </span>
                <Text as="span" variant="subheadline" weight="semibold" className={styles.number} data-tone={tone}>
                  {entry.quantity > 0 ? "+" : ""}
                  {entry.quantity.toLocaleString("pt-BR")}
                </Text>
              </li>
            );
          })}
        </ul>
        <Button className={styles.historyMore} variant="outline" size="sm" radius="md" iconStart={<ArrowsDownUpIcon />} onClick={onOpenHistory}>
          Ver o histórico inteiro
        </Button>
      </div>
    );

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Estoque"
      title={level.name}
      actions={actions}
      identity={
        <WindowIdentity
          media={<CatalogArtwork item={level} size="md" />}
          title={level.name}
          pills={
            <>
              {level.sku && <WindowPill>{level.sku}</WindowPill>}
              <WindowPill tone="value" icon={PackageIcon}>
                {quantity(level.available)} disponíveis
              </WindowPill>
            </>
          }
          lines={[
            { icon: level.status === "normal" ? InfoIcon : WarningIcon, label: look.label },
            { icon: ShoppingCartIcon, label: level.committed > 0 ? `${quantity(level.committed)} reservadas por pedidos` : "Nada reservado por pedidos" },
            { icon: CoinsIcon, label: value === null ? "Sem custo medido" : `${formatMoney(value)} em estoque` },
          ]}
        />
      }
      segments={[
        { id: "balance", label: "Saldo", icon: PackageIcon, content: balance },
        { id: "history", label: "Movimentos", icon: ArrowsDownUpIcon, count: entries?.length, content: history },
      ]}
    />
  );
}
