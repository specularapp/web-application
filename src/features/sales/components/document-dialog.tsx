"use client";

import {
  ArrowUUpLeftIcon,
  CalendarBlankIcon,
  CheckIcon,
  ClockCounterClockwiseIcon,
  CoinsIcon,
  InfoIcon,
  ListBulletsIcon,
  ReceiptIcon,
  SealCheckIcon,
  TruckIcon,
  UserIcon,
} from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SegmentedWindow, WindowFields, WindowIdentity, WindowPill, type WindowField, type WindowSegment } from "@/components/ui/segmented-window";
import { Text } from "@/components/ui/text";
import { paymentMethods } from "@/features/quotes/labels";
import { callAction } from "@/lib/action";
import { houseDay } from "@/lib/utils/day";
import { formatMoney } from "@/lib/utils/format";
import { cancelDeliveryAction } from "../actions";
import { documentActions, invoicesKind, statusLook, type DocumentActionId, type DocumentKind } from "../kinds";
import { unitNouns } from "@/features/catalog/units";
import { invoiceOpen, invoiceReceived, lineKindLabels, lineTotal, quantityLabel, type OrderDelivery, type SalesDocument } from "../types";
import styles from "./document-dialog.module.css";

const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMMM 'de' yyyy", { locale: ptBR });
const shortDate = (iso: string) => format(parseISO(iso), "dd/MM/yyyy");

export type DocumentDialogProps = {
  kind: DocumentKind;
  document: SalesDocument | null;
  onClose: () => void;
  onAction: (document: SalesDocument, action: DocumentActionId) => void;
  onOpenRelated?: (id: string) => void;
};

function Records({ children, empty }: { children: ReactNode[]; empty: string }) {
  if (children.length === 0)
    return (
      <Text as="p" variant="footnote" tone="tertiary" className={styles.empty}>
        {empty}
      </Text>
    );
  return <ul className={styles.records}>{children}</ul>;
}

/**
 * A ficha de um pedido ou de uma nota na janela em segmentos da casa (refeita em 2026-12-09, com o banco). No alto a
 * identidade; à esquerda os segmentos. O pedido mostra o resumo, os itens com o quanto de cada um já foi entregue e
 * faturado, as entregas (com estorno), as notas e o andamento. A nota mostra o resumo, os itens com o devolvido, as
 * parcelas do título a receber, os dados fiscais da conciliação, as devoluções e o andamento. No pé da coluna, o que
 * a situação permite fazer agora (`documentActions`), as mesmas ações do leque da lista.
 */
export function DocumentDialog({ kind, document, onClose, onAction, onOpenRelated }: DocumentDialogProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [segment, setSegment] = useState("summary");
  const [seen, setSeen] = useState(document?.id);
  const [undoing, setUndoing] = useState<OrderDelivery | null>(null);
  const [pending, setPending] = useState(false);
  if (document && document.id !== seen) {
    setSeen(document.id);
    setSegment("summary");
  }

  const label = kind.id === "notas" ? "Nota fiscal" : "Pedido de venda";
  if (!document) return <SegmentedWindow open={false} onClose={onClose} eyebrow={label} title="" segments={[]} />;

  const look = statusLook(kind, document.status);
  const client = document.client;
  const isOrder = document.kind === "pedidos";
  const today = houseDay();

  const undoDelivery = async () => {
    if (!undoing) return;
    setPending(true);
    const result = await callAction(cancelDeliveryAction({ id: undoing.id }));
    setPending(false);
    if (!result.ok) {
      toast({ title: "Não foi possível estornar", description: result.error, tone: "danger" });
      return;
    }
    toast({ title: "Entrega estornada", description: "O estoque voltou e o pedido tem de novo o que entregar.", tone: "success" });
    setUndoing(null);
    router.refresh();
  };

  const fields: WindowField[] = [
    { label: "Cliente", value: client.company ?? client.name, span: 2, strong: true },
    { label: "Contato", value: client.company ? client.name : (client.email ?? "Sem contato"), span: 2 },
    ...(client.document ? [{ label: client.document.length === 14 ? "CNPJ" : "CPF", value: <code>{client.document}</code>, span: 2 as const }] : []),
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
    { label: isOrder ? "Entrega" : "Primeiro vencimento", value: document.keyDate ? longDate(document.keyDate) : "Sem data", span: 2 },
    {
      label: kind.originLabel,
      span: 2,
      value: document.origin ? (
        isOrder || !onOpenRelated ? (
          <code>{document.origin.number}</code>
        ) : (
          <Button variant="ghost" size="sm" radius="md" onClick={() => onOpenRelated(document.origin!.id)}>
            {document.origin.number}
          </Button>
        )
      ) : (
        "Avulso"
      ),
    },
    { label: "Pagamento", value: `${paymentMethods[document.paymentMethod].label}${document.installments > 1 ? `, em ${document.installments}x` : ", à vista"}`, span: 2 },
    ...(isOrder ? [] : [{ label: "Recebido", value: formatMoney(invoiceReceived(document)), span: 2 as const }, { label: "Em aberto", value: formatMoney(invoiceOpen(document)), span: 2 as const, strong: true }]),
    ...(document.notes ? [{ label: "Observações", value: document.notes, span: "total" as const }] : []),
    ...(document.cancelReason ? [{ label: "Motivo do cancelamento", value: document.cancelReason, span: "total" as const }] : []),
  ];

  const summary = <WindowFields sections={[{ fields }]} />;

  const items = (
    <div className={styles.items}>
      <div className={styles.table} data-progress="">
        <div className={styles.head} aria-hidden="true">
          <span>Item</span>
          <span data-num="">Qtd.</span>
          <span data-num="">{isOrder ? "Entregue" : "Devolvido"}</span>
          <span data-num="">{isOrder ? "Faturado" : "Unitário"}</span>
          <span data-num="">Total</span>
        </div>
        <ul className={styles.lines} aria-label="Itens">
          {document.lines.map((line) => (
            <li key={line.id} className={styles.line}>
              <span className={styles.lineName}>
                <Text as="span" variant="footnote" weight="medium" truncate>
                  {line.name}
                </Text>
                <Text as="span" variant="caption1" tone="tertiary" truncate>
                  {lineKindLabels[line.kind]}, {unitNouns[line.unit]}
                </Text>
              </span>
              <Text as="span" variant="footnote" tone="secondary" data-num="">
                {quantityLabel(line.quantity)}
              </Text>
              <Text as="span" variant="footnote" tone="secondary" data-num="" data-done={isOrder && line.delivered >= line.quantity ? "" : undefined}>
                {quantityLabel(isOrder ? line.delivered : line.credited)}
              </Text>
              <Text as="span" variant="footnote" tone="secondary" data-num="" data-done={isOrder && line.invoiced >= line.quantity ? "" : undefined}>
                {isOrder ? quantityLabel(line.invoiced) : formatMoney(line.unitPrice)}
              </Text>
              <Text as="span" variant="footnote" weight="semibold" data-num="">
                {formatMoney(lineTotal(line))}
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
              <dd>{formatMoney(document.subtotal)}</dd>
            </div>
            <div>
              <dt>Desconto</dt>
              <dd>{formatMoney(-document.discount)}</dd>
            </div>
          </>
        )}
        <div data-total="">
          <dt>Total</dt>
          <dd>{formatMoney(document.total)}</dd>
        </div>
      </dl>
    </div>
  );

  const deliveries = (
    <Records empty="Nenhuma entrega registrada ainda.">
      {(document.order?.deliveries ?? []).map((delivery) => (
        <li key={delivery.id} className={styles.record} data-cancelled={delivery.cancelled ? "" : undefined}>
          <span className={styles.recordMain}>
            <span className={styles.recordTop}>
              <Text as="span" variant="subheadline" weight="semibold">
                {delivery.number}
              </Text>
              {delivery.cancelled && (
                <Badge tone="neutral" size="sm">
                  Estornada
                </Badge>
              )}
            </span>
            <Text as="span" variant="caption1" tone="tertiary">
              {shortDate(delivery.date)}, {delivery.lines.map((entry) => `${quantityLabel(entry.quantity)} ${entry.name}`).join(", ")}
              {delivery.note ? `. ${delivery.note}` : ""}
            </Text>
          </span>
          {!delivery.cancelled && document.status !== "cancelado" && (
            <span className={styles.recordSide}>
              <Button variant="outline" size="sm" radius="md" iconStart={<ArrowUUpLeftIcon />} onClick={() => setUndoing(delivery)}>
                Estornar
              </Button>
            </span>
          )}
        </li>
      ))}
    </Records>
  );

  const invoices = (
    <Records empty="Nada faturado ainda.">
      {(document.order?.invoices ?? []).map((invoice) => {
        const invoiceLook = statusLook(invoicesKind, invoice.status);
        return (
          <li key={invoice.id} className={styles.record} data-cancelled={invoice.status === "cancelada" ? "" : undefined}>
            <span className={styles.recordMain}>
              <span className={styles.recordTop}>
                <Text as="span" variant="subheadline" weight="semibold">
                  {invoice.number}
                </Text>
                <Badge tone={invoiceLook.tone} size="sm" icon={<invoiceLook.icon />}>
                  {invoiceLook.label}
                </Badge>
              </span>
              <Text as="span" variant="caption1" tone="tertiary">
                Emitida em {shortDate(invoice.issuedAt)}
              </Text>
            </span>
            <span className={styles.recordSide}>
              <Text as="span" variant="subheadline" weight="semibold">
                {formatMoney(invoice.total)}
              </Text>
            </span>
          </li>
        );
      })}
    </Records>
  );

  const parcels = (
    <Records empty="Sem parcelas.">
      {(document.invoice?.installments ?? []).map((installment) => {
        const paid = Boolean(installment.paidAt);
        const late = !paid && installment.dueDate < today;
        return (
          <li key={installment.id} className={styles.record}>
            <span className={styles.recordMain}>
              <span className={styles.recordTop}>
                <Text as="span" variant="subheadline" weight="semibold">
                  Parcela {installment.number}
                </Text>
                <Badge tone={paid ? "success" : late ? "danger" : installment.received > 0 ? "warning" : "info"} size="sm">
                  {paid ? "Recebida" : late ? "Atrasada" : installment.received > 0 ? "Parcial" : "Em aberto"}
                </Badge>
              </span>
              <Text as="span" variant="caption1" tone="tertiary">
                Vence em {shortDate(installment.dueDate)}
                {installment.received > 0 && !paid ? `, recebido ${formatMoney(installment.received)}` : ""}
              </Text>
            </span>
            <span className={styles.recordSide}>
              <Text as="span" variant="subheadline" weight="semibold">
                {formatMoney(paid ? installment.amount : installment.amount - installment.received)}
              </Text>
            </span>
          </li>
        );
      })}
    </Records>
  );

  const fiscal = document.invoice?.fiscal;
  const fiscalFields: WindowField[] = fiscal
    ? [
        { label: "Tipo", value: fiscal.kind === "nfe" ? "NF-e, produto" : "NFS-e, serviço", span: 2 },
        { label: "Situação", value: look.label, span: 2 },
        { label: "Número", value: fiscal.number ? <code>{fiscal.number}</code> : "Aguardando", span: 2 },
        { label: "Série", value: fiscal.series ?? "Sem série", span: 2 },
        ...(fiscal.accessKey ? [{ label: "Chave de acesso", value: <code>{fiscal.accessKey.replace(/(\d{4})(?=\d)/g, "$1 ")}</code>, span: "total" as const }] : []),
        ...(fiscal.verificationCode ? [{ label: "Código de verificação", value: <code>{fiscal.verificationCode}</code>, span: 2 as const }] : []),
        ...(fiscal.protocol ? [{ label: "Protocolo", value: <code>{fiscal.protocol}</code>, span: 2 as const }] : []),
        ...(fiscal.authorizedAt ? [{ label: "Autorizada em", value: longDate(fiscal.authorizedAt.slice(0, 10)), span: 2 as const }] : []),
        ...(fiscal.rejectionReason ? [{ label: "Motivo da rejeição", value: fiscal.rejectionReason, span: "total" as const }] : []),
      ]
    : [];

  const creditNotes = (
    <Records empty="Nenhuma devolução.">
      {(document.invoice?.creditNotes ?? []).map((note) => (
        <li key={note.id} className={styles.record}>
          <span className={styles.recordMain}>
            <span className={styles.recordTop}>
              <Text as="span" variant="subheadline" weight="semibold">
                {note.number}
              </Text>
              {note.returnStock && (
                <Badge tone="info" size="sm">
                  Voltou ao estoque
                </Badge>
              )}
            </span>
            <Text as="span" variant="caption1" tone="tertiary">
              {shortDate(note.date)}, {note.reason}
            </Text>
          </span>
          <span className={styles.recordSide}>
            <Text as="span" variant="subheadline" weight="semibold">
              {formatMoney(-note.amount)}
            </Text>
          </span>
        </li>
      ))}
    </Records>
  );

  /* O caminho das situações: as de desfecho (cancelado, fechado, rejeitada) só entram quando é nelas que o documento
     está, porque fora disso não são um passo do caminho. */
  const endings = new Set(["cancelado", "fechado", "rejeitada", "cancelada"]);
  const path = kind.stages.filter((stage) => stage === document.status || !endings.has(stage));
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

  const order = document.order;
  const segments: WindowSegment[] = isOrder
    ? [
        { id: "summary", label: "Resumo", icon: InfoIcon, content: summary },
        { id: "items", label: "Itens", icon: ListBulletsIcon, count: document.lines.length, content: items },
        { id: "deliveries", label: "Entregas", icon: TruckIcon, count: order?.deliveries.filter((delivery) => !delivery.cancelled).length || undefined, content: deliveries },
        { id: "invoices", label: "Notas", icon: ReceiptIcon, count: order?.invoices.filter((invoice) => invoice.status !== "cancelada").length || undefined, content: invoices },
        { id: "progress", label: "Andamento", icon: ClockCounterClockwiseIcon, content: progress },
      ]
    : [
        { id: "summary", label: "Resumo", icon: InfoIcon, content: summary },
        { id: "items", label: "Itens", icon: ListBulletsIcon, count: document.lines.length, content: items },
        { id: "parcels", label: "Parcelas", icon: CoinsIcon, count: document.invoice?.installments.length, content: parcels },
        { id: "fiscal", label: "Dados fiscais", icon: SealCheckIcon, content: <WindowFields sections={[{ fields: fiscalFields }]} /> },
        { id: "credits", label: "Devoluções", icon: ArrowUUpLeftIcon, count: document.invoice?.creditNotes.length || undefined, content: creditNotes },
        { id: "progress", label: "Andamento", icon: ClockCounterClockwiseIcon, content: progress },
      ];

  const actions = documentActions(document);

  return (
    <>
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
                <WindowPill>{fiscal?.number ? `${fiscal.kind === "nfe" ? "NF-e" : "NFS-e"} ${fiscal.number}` : document.number}</WindowPill>
                <WindowPill tone="value">{formatMoney(document.total)}</WindowPill>
              </>
            }
            lines={[
              { icon: UserIcon, label: client.company ?? client.name },
              { icon: CalendarBlankIcon, label: document.keyDate ? `${isOrder ? "Entrega" : "Vence"} em ${shortDate(document.keyDate)}` : `Emitido em ${shortDate(document.issuedAt)}` },
            ]}
            badges={
              <Badge tone={look.tone} size="sm" icon={<look.icon />}>
                {look.label}
              </Badge>
            }
          />
        }
        segments={segments}
        actions={actions.length > 0 ? actions.map((action) => ({ label: action.label, icon: action.icon, tone: action.tone, onClick: () => onAction(document, action.id) })) : undefined}
      />
      <ConfirmDialog
        open={undoing !== null}
        title={`Estornar ${undoing?.number ?? "a entrega"}?`}
        description="O estoque volta e o pedido passa a ter de novo o que essa entrega levou. A entrega fica no histórico como estornada."
        confirmLabel="Estornar entrega"
        pendingLabel="Estornando"
        pending={pending}
        onClose={() => !pending && setUndoing(null)}
        onConfirm={() => void undoDelivery()}
      />
    </>
  );
}
