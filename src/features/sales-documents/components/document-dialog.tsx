"use client";

import { CalendarBlankIcon, CheckIcon, ClockCounterClockwiseIcon, InfoIcon, ListBulletsIcon, UserIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { SegmentedWindow, WindowFields, WindowIdentity, WindowPill, type WindowField } from "@/components/ui/segmented-window";
import { Text } from "@/components/ui/text";
import { paymentMethods } from "@/features/quotes/labels";
import { formatMoney } from "@/lib/utils/format";
import { statusLook, type DocumentKind } from "../kinds";
import { documentTotal, type SalesDocument } from "../types";
import styles from "./document-dialog.module.css";

const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMMM 'de' yyyy", { locale: ptBR });
const shortDate = (iso: string) => format(parseISO(iso), "d MMM. yyyy", { locale: ptBR });

export type DocumentDialogProps = {
  kind: DocumentKind;
  document: SalesDocument | null;
  onClose: () => void;
  onStep: (document: SalesDocument, to: SalesDocument["status"]) => void;
};

/**
 * A ficha de um pedido ou de uma nota na janela em segmentos da casa (2026-12-07, a pedido: "ajuste para pedido e
 * notas fiscais na visualização ficar igual temos em configuração, deixe completo"), a mesma do domínio, dos canais e
 * do projeto. No alto a identidade: o cliente, o título, o código e o total em pílulas, a emissão, a data que manda e
 * a situação. À esquerda os segmentos: **Resumo** (cliente, responsável, datas, origem, pagamento e, na nota, os dados
 * fiscais), **Itens** (as linhas com quantidade, unitário e total, e o fechamento) e **Andamento** (o caminho das
 * situações, com onde o documento está). No pé da coluna, os passos que a situação permite (produzir, faturar,
 * emitir, cancelar). Por enquanto é leitura dos dados de exemplo: os passos mudam a situação só na tela.
 */
export function DocumentDialog({ kind, document, onClose, onStep }: DocumentDialogProps) {
  const [segment, setSegment] = useState("summary");
  const [seen, setSeen] = useState(document?.id);
  if (document && document.id !== seen) {
    setSeen(document.id);
    setSegment("summary");
  }

  const label = kind.id === "notas" ? "Nota fiscal" : kind.singular.charAt(0).toUpperCase() + kind.singular.slice(1);
  if (!document) return <SegmentedWindow open={false} onClose={onClose} eyebrow={label} title="" segments={[]} />;

  const look = statusLook(kind, document.status);
  const steps = kind.steps(document.status);
  const subtotal = document.lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const total = documentTotal(document);
  const client = document.client;

  const fields: WindowField[] = [
    { label: "Cliente", value: client.company ?? client.name, span: 2, strong: true },
    { label: "Contato", value: client.company ? client.name : (client.email ?? "Sem contato"), span: 2 },
    ...(client.document ? [{ label: "CPF ou CNPJ", value: <code>{client.document}</code>, span: 2 as const }] : []),
    {
      label: "Responsável",
      span: 2,
      value: (
        <span className={styles.person}>
          <Avatar name={document.owner.name} src={document.owner.avatarUrl ?? undefined} size="xs" />
          {document.owner.name}
        </span>
      ),
    },
    { label: "Emissão", value: longDate(document.issuedAt), span: 2 },
    { label: kind.keyDateLabel, value: document.keyDate ? longDate(document.keyDate) : "Sem data", span: 2 },
    { label: kind.originLabel, value: document.origin ? <code>{document.origin}</code> : "Avulso", span: 2 },
    { label: "Pagamento", value: `${paymentMethods[document.paymentMethod].label}${document.installments > 1 ? `, em ${document.installments}x` : ", à vista"}`, span: 2 },
  ];

  const summary = (
    <WindowFields
      sections={[
        { fields },
        ...(document.facts && document.facts.length > 0 ? [{ title: "Dados fiscais", fields: document.facts.map((fact) => ({ label: fact.label, value: fact.value, span: 2 as const })) }] : []),
      ]}
    />
  );

  const items = (
    <div className={styles.items}>
      <div className={styles.table}>
        <div className={styles.head} aria-hidden="true">
          <span>Item</span>
          <span data-num="">Qtd.</span>
          <span data-num="">Unitário</span>
          <span data-num="">Total</span>
        </div>
        <ul className={styles.lines} aria-label="Itens">
          {document.lines.map((line) => (
            <li key={line.id} className={styles.line}>
              <Text as="span" variant="footnote" weight="medium" truncate>
                {line.name}
              </Text>
              <Text as="span" variant="footnote" tone="secondary" data-num="">
                {line.quantity}
              </Text>
              <Text as="span" variant="footnote" tone="secondary" data-num="">
                {formatMoney(line.unitPrice)}
              </Text>
              <Text as="span" variant="footnote" weight="semibold" data-num="">
                {formatMoney(line.quantity * line.unitPrice)}
              </Text>
            </li>
          ))}
        </ul>
      </div>
      <dl className={styles.totals}>
        {document.discount > 0 && (
          <>
            <div>
              <dt>Subtotal</dt>
              <dd>{formatMoney(subtotal)}</dd>
            </div>
            <div>
              <dt>Desconto</dt>
              <dd>{formatMoney(-document.discount)}</dd>
            </div>
          </>
        )}
        <div data-total="">
          <dt>Total</dt>
          <dd>{formatMoney(total)}</dd>
        </div>
      </dl>
    </div>
  );

  /* O caminho das situações: as de desfecho ruim (cancelado, rejeitada) só entram quando é nelas que o documento
     está, porque fora disso não são um passo do caminho. */
  const path = kind.stages.filter((stage) => stage === document.status || (statusLook(kind, stage).tone !== "danger" && stage !== "rejeitada"));
  const at = path.indexOf(document.status);
  const progress = (
    <ol className={styles.path} aria-label="Andamento">
      {path.map((stage, index) => {
        const stageLook = statusLook(kind, stage);
        const state = index < at ? "done" : index === at ? "current" : "next";
        return (
          <li key={stage} className={styles.step} data-state={state}>
            <span className={styles.stepMark} aria-hidden="true">
              {state === "done" ? <CheckIcon weight="bold" /> : <stageLook.icon />}
            </span>
            <span className={styles.stepCopy}>
              <Text as="span" variant="subheadline" weight={state === "current" ? "semibold" : "medium"} tone={state === "next" ? "secondary" : undefined}>
                {stageLook.label}
              </Text>
              <Text as="span" variant="caption1" tone="tertiary">
                {state === "done" ? "Concluída" : state === "current" ? "É onde está agora" : "A seguir"}
              </Text>
            </span>
          </li>
        );
      })}
    </ol>
  );

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow={label}
      title={document.number}
      segment={segment}
      onSegmentChange={setSegment}
      identity={
        <WindowIdentity
          media={<Avatar name={client.name} src={client.avatarUrl ?? undefined} size="lg" shape="rounded" />}
          title={document.title}
          pills={
            <>
              <WindowPill>{document.number}</WindowPill>
              <WindowPill tone="value">{formatMoney(total)}</WindowPill>
            </>
          }
          lines={[
            { icon: UserIcon, label: client.company ?? client.name },
            { icon: CalendarBlankIcon, label: document.keyDate ? `${kind.keyDateLabel} em ${shortDate(document.keyDate)}` : `Emitido em ${shortDate(document.issuedAt)}` },
          ]}
          badges={
            <Badge tone={look.tone} size="sm" icon={<look.icon />}>
              {look.label}
            </Badge>
          }
        />
      }
      segments={[
        { id: "summary", label: "Resumo", icon: InfoIcon, content: summary },
        { id: "items", label: "Itens", icon: ListBulletsIcon, count: document.lines.length, content: items },
        { id: "progress", label: "Andamento", icon: ClockCounterClockwiseIcon, content: progress },
      ]}
      actions={steps.length > 0 ? steps.map((step) => ({ label: step.label, icon: step.icon, tone: step.tone, onClick: () => onStep(document, step.to) })) : undefined}
    />
  );
}
