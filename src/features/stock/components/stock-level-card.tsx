"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Text } from "@/components/ui/text";
import { CatalogArtwork } from "@/features/catalog/components/catalog-artwork";
import { unitQuantityLabels } from "@/features/catalog/units";
import { FinanceCard, financeCard as card } from "@/features/finance/components/finance-card";
import { formatMoney } from "@/lib/utils/format";
import { statusLooks, stockValue, type StockLevel } from "../types";
import styles from "./stock.module.css";

export type StockLevelCardProps = { level: StockLevel; menu: ReactNode; onOpen: () => void };

const progressTone = { esgotado: "danger", reservado: "danger", baixo: "warning", normal: "success" } as const;

/**
 * O saldo de um produto em cartão (2026-12-10), na casca dos cartões de lista do financeiro: a situação e o leque em
 * cima; a arte com o nome e o código; o disponível grande com a barra do que há sobre o que cabe; e no pé a reserva, o
 * aviso e o valor em estoque. O cartão inteiro abre a janela do produto.
 */
export function StockLevelCard({ level, menu, onOpen }: StockLevelCardProps) {
  const look = statusLooks[level.status];
  const unit = unitQuantityLabels[level.unit];
  const value = stockValue(level);
  const label = [`Ver o estoque de ${level.name}`, look.label, `${level.available} ${unit} disponíveis`].join(". ");

  return (
    <FinanceCard label={label} cancelled={!level.active} onOpen={onOpen}>
      <header className={card.head}>
        <Badge tone={look.tone} size="sm">
          {look.label}
        </Badge>
        {menu}
      </header>

      <div className={card.client}>
        <CatalogArtwork item={level} size="md" />
        <span className={card.clientCopy}>
          <Text as="h2" variant="headline" weight="semibold" truncate>
            {level.name}
          </Text>
          <Text as="span" variant="caption1" tone="secondary" truncate>
            {[level.sku, level.category].filter(Boolean).join(", ")}
          </Text>
        </span>
      </div>

      <div className={styles.level}>
        <div className={styles.levelLine}>
          <Text as="span" variant="title3" weight="semibold" className={styles.number}>
            {level.available.toLocaleString("pt-BR")} {unit}
          </Text>
          <Text as="span" variant="caption1" tone="secondary" className={styles.number}>
            de {level.onHand.toLocaleString("pt-BR")} em estoque
          </Text>
        </div>
        <Progress value={Math.max(0, level.onHand)} max={Math.max(level.capacity, level.onHand, 1)} tone={progressTone[level.status]} size="xs" variant="bar" aria-label={`${level.onHand} de ${level.capacity} que cabem`} />
      </div>

      <footer className={card.foot}>
        <Text as="span" variant="caption1" tone="secondary" truncate>
          {level.committed > 0 ? `${level.committed.toLocaleString("pt-BR")} reservadas` : "Nada reservado"}, aviso em {level.minimum.toLocaleString("pt-BR")}
        </Text>
        {value !== null && (
          <Text as="span" variant="caption1" weight="medium" className={styles.number}>
            {formatMoney(value)}
          </Text>
        )}
      </footer>
    </FinanceCard>
  );
}
