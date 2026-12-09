"use client";

import styled from "@emotion/styled";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { memo, type KeyboardEvent, type MouseEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Text } from "@/components/ui/text";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import cardStyles from "@/features/quotes/components/quote-card.module.css";
import styles from "@/features/quotes/components/quotes-funnel.module.css";
import { paymentMethods } from "@/features/quotes/labels";
import { rounded, roundedAuto } from "@/lib/corners";
import { compactMoney, formatMoney } from "@/lib/utils/format";
import { statusLook, type DocumentActionId, type DocumentKind } from "../kinds";
import type { SalesDocument } from "../types";
import { DocumentMenu } from "./document-menu";

const shortDate = (iso: string) => format(parseISO(iso), "d MMM.", { locale: ptBR });

/* Quantos itens o cartão nomeia antes de resumir o resto em "+N". */
const SHOWN_LINES = 2;

/* Controles com ação própria dentro do cartão: clique que nasce neles não abre a ficha. */
const INTERACTIVE = "button, a, input, label, [role='button'], [role='menuitem']";

/* A cor da etapa entra por classe gerada, e não por atributo de estilo, que a política de conteúdo barra. */
const Column = styled.section<{ $hue: string }>`
  --stage-hue: ${({ $hue }) => $hue};
`;

type CardProps = { kind: DocumentKind; document: SalesDocument; onOpen: () => void; onAction: (action: DocumentActionId) => void };

/* O cartão, no desenho do cartão de orçamento: o código com a emissão e o leque em cima, o título, o cliente, os
   itens pelo nome e, depois do fio, o valor com o pagamento, a data que manda e quem responde. */
function DocumentCard({ kind, document, onOpen, onAction }: CardProps) {
  const total = document.total;
  const payment = document.installments > 1 ? `${document.installments}x de ${formatMoney(Math.round(total / document.installments))}` : paymentMethods[document.paymentMethod].label;
  const shown = document.lines.slice(0, SHOWN_LINES);
  const extra = document.lines.length - shown.length;
  const look = statusLook(kind, document.status);

  const onClick = (event: MouseEvent<HTMLElement>) => {
    const control = (event.target as HTMLElement).closest(INTERACTIVE);
    if (control && control !== event.currentTarget) return;
    onOpen();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <li className={cardStyles.card} {...rounded("xl", { clip: true })}>
      <div
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        aria-label={`Abrir ${document.number}, ${document.title}, ${look.label}`}
        className={cardStyles.inner}
        onClick={onClick}
        onKeyDown={onKeyDown}
        {...roundedAuto({ clip: true })}
      >
        <div className={cardStyles.head}>
          <Text as="span" variant="caption1" tone="secondary" truncate className={cardStyles.reference}>
            <span className={cardStyles.number}>{document.number}</span>, {shortDate(document.issuedAt)}
          </Text>
          <span className={cardStyles.menu}>
            <DocumentMenu kind={kind} document={document} onOpen={onOpen} onAction={onAction} />
          </span>
        </div>

        <div className={cardStyles.body}>
          <Text as="h3" variant="subheadline" weight="semibold" className={cardStyles.title}>
            {document.title}
          </Text>
          <span className={cardStyles.client}>
            <Avatar name={document.client.name} src={document.client.avatarUrl ?? undefined} size="xs" />
            <Text as="span" variant="footnote" tone="secondary" truncate>
              {document.client.company ? `${document.client.company}, ${document.client.name}` : document.client.name}
            </Text>
          </span>
          <Text as="p" variant="caption1" tone="tertiary" truncate className={cardStyles.lines}>
            {shown.map((line) => line.name).join(", ")}
            {extra > 0 ? ` +${extra}` : ""}
          </Text>
        </div>

        <div className={cardStyles.foot}>
          <p className={cardStyles.amount}>
            <Text as="span" variant="headline" weight="semibold" className={cardStyles.total}>
              {formatMoney(total)}
            </Text>
            <Text as="span" variant="caption1" tone="secondary" truncate>
              {payment}
            </Text>
          </p>
          <span className={cardStyles.signals}>
            {document.keyDate && (
              <Text as="span" variant="caption1" tone="secondary">
                {kind.keyDateLabel} {shortDate(document.keyDate)}
              </Text>
            )}
            <span className={cardStyles.owner} title={`Responsável: ${document.owner.name}`}>
              <Avatar name={document.owner.name} src={document.owner.avatarUrl ?? undefined} size="xs" />
              <VisuallyHidden>Responsável: {document.owner.name}</VisuallyHidden>
            </span>
          </span>
        </div>
      </div>
    </li>
  );
}

export type DocumentsFunnelProps = {
  kind: DocumentKind;
  documents: SalesDocument[];
  onOpen: (document: SalesDocument) => void;
  onAction: (document: SalesDocument, action: DocumentActionId) => void;
};

/* O funil por situação, no desenho do funil de orçamentos: uma coluna por etapa, na ordem do caminho, com a
   contagem e o total dela, e os cartões embaixo. A situação anda pelos passos da ficha e do leque. */
function DocumentsFunnelBase({ kind, documents, onOpen, onAction }: DocumentsFunnelProps) {
  return (
    <div className={styles.rail}>
      {kind.stages.map((stage) => {
        const look = statusLook(kind, stage);
        const Glyph = look.icon;
        const items = documents.filter((document) => document.status === stage);
        const total = items.reduce((sum, document) => sum + document.total, 0);
        const counted = `${items.length} ${items.length === 1 ? kind.singular : kind.plural}`;
        return (
          <Column key={stage} className={styles.column} $hue={look.hue} aria-label={`${look.label}, ${counted}`}>
            <header className={styles.head}>
              <h2 className={styles.stage} {...rounded("md", { clip: true })}>
                <Glyph aria-hidden="true" className={styles.glyph} weight="bold" />
                <span className={styles.name}>{look.label}</span>
                <span className={styles.count} aria-hidden="true" {...rounded("sm", { clip: true })}>
                  {items.length}
                </span>
                <VisuallyHidden>{counted}</VisuallyHidden>
              </h2>
              {items.length > 0 && <span className={styles.total}>{compactMoney(total)}</span>}
            </header>
            <div className={styles.body}>
              {items.length === 0 ? (
                <p className={styles.empty}>{kind.none}</p>
              ) : (
                <ul className={styles.list}>
                  {items.map((document) => (
                    <DocumentCard key={document.id} kind={kind} document={document} onOpen={() => onOpen(document)} onAction={(action) => onAction(document, action)} />
                  ))}
                </ul>
              )}
            </div>
          </Column>
        );
      })}
    </div>
  );
}

export const DocumentsFunnel = memo(DocumentsFunnelBase);
