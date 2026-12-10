"use client";

import { ArrowDownLeftIcon, ArrowUpRightIcon } from "@/components/ui/icon";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Text } from "@/components/ui/text";
import { CatalogArtwork } from "@/features/catalog/components/catalog-artwork";
import { unitQuantityLabels } from "@/features/catalog/units";
import { FinanceCard, financeCard as card } from "@/features/finance/components/finance-card";
import { shortDate } from "@/features/finance/labels";
import { movementLabels, reasonLabels, type StockEntry } from "../types";
import styles from "./stock.module.css";

export type StockMovementCardProps = { entry: StockEntry; menu: ReactNode; onOpen: () => void };

/**
 * Um movimento de estoque em cartão (2026-12-10), no molde do cartão de movimentação do financeiro: entrada ou saída e o
 * tipo com o leque em cima; o produto com a arte; a quantidade com sinal e o motivo ou o documento; e no pé o dia, a
 * hora e quem fez. O cartão inteiro abre o detalhe.
 */
export function StockMovementCard({ entry, menu, onOpen }: StockMovementCardProps) {
  const incoming = entry.quantity > 0;
  const unit = unitQuantityLabels[entry.item.unit];
  const detail = entry.origin?.number ?? (entry.reason ? reasonLabels[entry.reason] : entry.note || "Sem motivo");
  const label = [`Ver o movimento de ${entry.item.name}`, movementLabels[entry.kind], `${incoming ? "Entrou" : "Saiu"} ${Math.abs(entry.quantity)} ${unit}`, shortDate(entry.day)].join(". ");

  return (
    <FinanceCard label={label} onOpen={onOpen}>
      <header className={card.head}>
        <Badge tone={incoming ? "success" : "danger"} variant="soft" size="sm" icon={incoming ? <ArrowDownLeftIcon /> : <ArrowUpRightIcon />}>
          {incoming ? "Entrou" : "Saiu"}
        </Badge>
        <Badge size="sm">{movementLabels[entry.kind]}</Badge>
        {menu}
      </header>

      <div className={card.client}>
        <CatalogArtwork item={entry.item} size="md" />
        <span className={card.clientCopy}>
          <Text as="h2" variant="headline" weight="semibold" truncate>
            {entry.item.name}
          </Text>
          <Text as="span" variant="caption1" tone="secondary" truncate>
            {entry.item.sku ?? "Sem código interno"}
          </Text>
        </span>
      </div>

      <div className={card.amount}>
        <Text as="span" variant="title3" weight="semibold" className={styles.number} data-tone={incoming ? "in" : "out"}>
          {incoming ? "+" : ""}
          {entry.quantity.toLocaleString("pt-BR")} {unit}
        </Text>
        <Text as="span" variant="caption1" tone="secondary" truncate>
          {detail}
          {entry.supplier ? `, ${entry.supplier.name}` : ""}
        </Text>
      </div>

      <footer className={card.foot}>
        <Text as="span" variant="caption1" tone="secondary" truncate>
          {shortDate(entry.day)} às {entry.time}
        </Text>
        <Text as="span" variant="caption1" tone="secondary" truncate>
          {entry.createdBy}
        </Text>
      </footer>
    </FinanceCard>
  );
}
