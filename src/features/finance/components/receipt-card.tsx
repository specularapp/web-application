"use client";

import styled from "@emotion/styled";
import { HandCoinsIcon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTableEmptyValue } from "@/components/ui/data-table";
import { Text } from "@/components/ui/text";
import { formatMoney } from "@/lib/utils/format";
import { chargeMethods, shortDate } from "../labels";
import { agingBuckets, creditAvailable, type ClientStatement, type FinanceReceipt } from "../receipts";
import { FinanceCard, financeCard as styles } from "./finance-card";
import receiptStyles from "./receipts.module.css";

/* A fatia da barra de idade: a largura é dado, e estilo em atributo é barrado pela CSP, então entra por classe gerada. */
const Slice = styled("span", { shouldForwardProp: (prop) => prop !== "share" })<{ share: number }>`
  width: ${({ share }) => share}%;
`;

/** A idade do que o cliente deve, numa barra dividida pelas faixas; a legenda conta o valor de cada uma. */
export function Aging({ statement }: { statement: ClientStatement }) {
  const total = agingBuckets.reduce((sum, bucket) => sum + statement.aging[bucket.id], 0);
  if (total === 0) return <DataTableEmptyValue />;
  const parts = agingBuckets.filter((bucket) => statement.aging[bucket.id] > 0);
  return (
    <span className={receiptStyles.cell}>
      <span className={receiptStyles.aging} role="img" aria-label={parts.map((bucket) => `${bucket.label}: ${formatMoney(statement.aging[bucket.id])}`).join(", ")}>
        {parts.map((bucket) => (
          <Slice key={bucket.id} data-bucket={bucket.id} share={(statement.aging[bucket.id] / total) * 100} />
        ))}
      </span>
      <Text as="span" variant="caption1" tone="tertiary" truncate>
        {parts.map((bucket) => `${bucket.label} ${formatMoney(statement.aging[bucket.id])}`).join(", ")}
      </Text>
    </span>
  );
}

/**
 * Um recebimento em cartão (2026-12-10), no molde dos cartões do financeiro: a entrada e a situação em cima; o número
 * com as parcelas que ele quitou; o cliente com o rosto; o valor com a forma e a conta; e no pé o dia e o que virou
 * crédito. O estornado fica apagado. O cartão inteiro abre o recibo, como a linha da tabela.
 */
export function ReceiptCard({ receipt, accountName, onOpen }: { receipt: FinanceReceipt; accountName: string; onOpen: () => void }) {
  const method = chargeMethods[receipt.method];
  const party = receipt.clientCompany ?? receipt.clientName;
  const references = [...new Set(receipt.allocations.map((allocation) => allocation.reference))];
  const label = [`Ver o recibo ${receipt.number}`, party, `${formatMoney(receipt.amount)}, ${method.label}`, shortDate(receipt.date), receipt.cancelled ? "Estornado" : ""].filter(Boolean).join(". ");

  return (
    <FinanceCard label={label} cancelled={receipt.cancelled} onOpen={onOpen}>
      <header className={styles.head}>
        <Badge tone="success" variant="soft" size="sm" icon={<HandCoinsIcon />}>
          Recebimento
        </Badge>
        <Badge tone={receipt.cancelled ? "neutral" : "success"} size="sm">
          {receipt.cancelled ? "Estornado" : "Registrado"}
        </Badge>
      </header>

      <div className={styles.copy}>
        <Text as="h2" variant="headline" weight="semibold" className={styles.title}>
          {receipt.number}
        </Text>
        <Text as="p" variant="caption1" tone="secondary">
          {references.length > 0 ? references.join(", ") : "Sem parcela, tudo virou crédito"}
        </Text>
      </div>

      <div className={styles.client}>
        <Avatar name={receipt.clientName} src={receipt.avatarUrl ?? undefined} size="sm" shape="rounded" />
        <span className={styles.clientCopy}>
          <Text as="span" variant="footnote" weight="medium" truncate>
            {party}
          </Text>
          <Text as="span" variant="caption1" tone="secondary" truncate>
            {receipt.clientCompany ? receipt.clientName : "Cliente"}
          </Text>
        </span>
      </div>

      <div className={styles.amount}>
        <Text as="span" variant="title3" weight="semibold" tone={receipt.cancelled ? "tertiary" : undefined}>
          {formatMoney(receipt.amount)}
        </Text>
        <Text as="span" variant="caption1" tone="secondary" className={styles.terms}>
          <method.icon aria-hidden="true" />
          {method.label}, {accountName}
        </Text>
      </div>

      <footer className={styles.foot}>
        <Text as="span" variant="caption1" tone="secondary" truncate>
          Recebido em {shortDate(receipt.date)}
        </Text>
        {receipt.advance > 0 ? (
          <Badge tone="info" size="sm">
            Sobra de {formatMoney(receipt.advance)}
          </Badge>
        ) : receipt.creditUsed > 0 ? (
          <Badge tone="neutral" size="sm">
            Crédito de {formatMoney(receipt.creditUsed)}
          </Badge>
        ) : null}
      </footer>
    </FinanceCard>
  );
}

/**
 * A conta corrente de um cliente em cartão (2026-12-10): o cliente em cima, o que ele deve com o vencido, a idade do
 * que deve na barra das faixas, o crédito, o que falta faturar e o limite, e no pé o Receber, como na tabela. Não abre
 * nada no clique, porque a linha da tabela também não abre.
 */
export function StatementCard({ statement, onReceive }: { statement: ClientStatement; onReceive: () => void }) {
  const free = creditAvailable(statement);
  const canReceive = statement.openItems.length > 0 || statement.credit > 0;
  const owing = agingBuckets.some((bucket) => statement.aging[bucket.id] > 0);
  const facts = [
    statement.credit > 0 ? `Crédito de ${formatMoney(statement.credit)}` : null,
    statement.toInvoice > 0 ? `${formatMoney(statement.toInvoice)} a faturar` : null,
    free !== null ? `Limite disponível de ${formatMoney(free)} de ${formatMoney(statement.creditLimit ?? 0)}` : null,
  ].filter((fact): fact is string => fact !== null);

  return (
    <article className={styles.card}>
      <div className={`${styles.inner} ${receiptStyles.statement}`}>
        <div className={styles.client}>
          <Avatar name={statement.name} src={statement.avatarUrl ?? undefined} size="sm" shape="rounded" />
          <span className={styles.clientCopy}>
            <Text as="h2" variant="footnote" weight="medium" truncate>
              {statement.company ?? statement.name}
            </Text>
            <Text as="span" variant="caption1" tone="secondary" truncate>
              {statement.company ? statement.name : "Cliente"}
            </Text>
          </span>
        </div>

        <div className={styles.amount}>
          <Text as="span" variant="title3" weight="semibold">
            {formatMoney(statement.receivable)}
          </Text>
          <Text as="span" variant="caption1" tone={statement.overdue > 0 ? "danger" : "secondary"}>
            {statement.overdue > 0 ? `A receber, ${formatMoney(statement.overdue)} vencido` : "A receber, nada vencido"}
          </Text>
        </div>

        {owing && <Aging statement={statement} />}

        {facts.length > 0 && (
          <span className={receiptStyles.facts}>
            {facts.map((fact) => (
              <span key={fact}>{fact}</span>
            ))}
          </span>
        )}

        {canReceive && (
          <footer className={styles.foot}>
            <Button variant="outline" size="sm" radius="md" iconStart={<HandCoinsIcon />} onClick={onReceive}>
              Receber
            </Button>
          </footer>
        )}
      </div>
    </article>
  );
}
