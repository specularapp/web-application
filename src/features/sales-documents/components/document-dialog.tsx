"use client";

import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Text } from "@/components/ui/text";
import { paymentMethods } from "@/features/quotes/labels";
import { formatMoney } from "@/lib/utils/format";
import { statusLook, type DocumentKind } from "../kinds";
import { documentTotal, type SalesDocument } from "../types";
import styles from "./document-dialog.module.css";

const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMMM 'de' yyyy", { locale: ptBR });

export type DocumentDialogProps = {
  kind: DocumentKind;
  document: SalesDocument | null;
  onClose: () => void;
  onStep: (document: SalesDocument, to: SalesDocument["status"]) => void;
};

/**
 * A ficha de um pedido ou de uma nota, numa janela sobre a lista como o orçamento: quem é o cliente, as datas, de
 * onde nasceu, os itens com o total e, no pé, os passos que a situação permite (produzir, faturar, emitir). Por
 * enquanto é leitura dos dados de exemplo: os passos mudam a situação só na tela.
 */
export function DocumentDialog({ kind, document, onClose, onStep }: DocumentDialogProps) {
  const look = document ? statusLook(kind, document.status) : null;
  const steps = document ? kind.steps(document.status) : [];
  const subtotal = document ? document.lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0) : 0;

  return (
    <Dialog open={document !== null} onClose={onClose} label={document ? `${document.number}, ${document.title}` : kind.title} size="lg">
      {document && look && (
        <>
          <DialogHeader
            title={document.number}
            description={document.title}
            onClose={onClose}
            actions={
              <Badge tone={look.tone} size="sm" icon={<look.icon />}>
                {look.label}
              </Badge>
            }
          />

          <div className={styles.body}>
            <dl className={styles.facts}>
              <div className={styles.fact}>
                <dt>Cliente</dt>
                <dd className={styles.person}>
                  <Avatar name={document.client.name} src={document.client.avatarUrl ?? undefined} size="sm" />
                  <span>
                    <Text as="span" variant="subheadline" weight="medium">
                      {document.client.company ?? document.client.name}
                    </Text>
                    <Text as="span" variant="caption1" tone="secondary">
                      {[document.client.company ? document.client.name : null, document.client.document].filter(Boolean).join(", ")}
                    </Text>
                  </span>
                </dd>
              </div>
              <div className={styles.fact}>
                <dt>Responsável</dt>
                <dd className={styles.person}>
                  <Avatar name={document.owner.name} src={document.owner.avatarUrl ?? undefined} size="sm" />
                  <Text as="span" variant="subheadline">
                    {document.owner.name}
                  </Text>
                </dd>
              </div>
              <div className={styles.fact}>
                <dt>Emissão</dt>
                <dd>{longDate(document.issuedAt)}</dd>
              </div>
              <div className={styles.fact}>
                <dt>{kind.keyDateLabel}</dt>
                <dd>{document.keyDate ? longDate(document.keyDate) : "Sem data"}</dd>
              </div>
              <div className={styles.fact}>
                <dt>{kind.originLabel}</dt>
                <dd>{document.origin ?? "Avulso"}</dd>
              </div>
              <div className={styles.fact}>
                <dt>Pagamento</dt>
                <dd>
                  {paymentMethods[document.paymentMethod].label}
                  {document.installments > 1 ? `, em ${document.installments}x` : ", à vista"}
                </dd>
              </div>
              {document.facts?.map((fact) => (
                <div key={fact.label} className={styles.fact}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>

            <section className={styles.items} aria-label="Itens">
              <Text as="h3" variant="footnote" weight="semibold" tone="secondary">
                Itens
              </Text>
              <ul className={styles.lines}>
                {document.lines.map((line) => (
                  <li key={line.id} className={styles.line}>
                    <span className={styles.lineName}>
                      <Text as="span" variant="subheadline">
                        {line.name}
                      </Text>
                      <Text as="span" variant="caption1" tone="secondary">
                        {line.quantity} × {formatMoney(line.unitPrice)}
                      </Text>
                    </span>
                    <Text as="span" variant="subheadline" weight="medium" className={styles.money}>
                      {formatMoney(line.quantity * line.unitPrice)}
                    </Text>
                  </li>
                ))}
              </ul>
              <dl className={styles.totals}>
                {document.discount > 0 && (
                  <>
                    <div>
                      <dt>Subtotal</dt>
                      <dd className={styles.money}>{formatMoney(subtotal)}</dd>
                    </div>
                    <div>
                      <dt>Desconto</dt>
                      <dd className={styles.money}>{formatMoney(-document.discount)}</dd>
                    </div>
                  </>
                )}
                <div data-total="">
                  <dt>Total</dt>
                  <dd className={styles.money}>{formatMoney(documentTotal(document))}</dd>
                </div>
              </dl>
            </section>
          </div>

          <DialogFooter mobile="always">
            <Button variant="secondary" size="sm" radius="md" onClick={onClose}>
              Fechar
            </Button>
            {steps.map((step) => (
              <Button
                key={step.to}
                variant={step.tone === "danger" ? "danger" : "primary"}
                size="sm"
                radius="md"
                iconStart={<step.icon />}
                onClick={() => onStep(document, step.to)}
              >
                {step.label}
              </Button>
            ))}
          </DialogFooter>
        </>
      )}
    </Dialog>
  );
}
