"use client";

import {
  ArrowCounterClockwiseIcon,
  ArrowsClockwiseIcon,
  ChatCircleTextIcon,
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  CopyIcon,
  EyeIcon,
  InfoIcon,
  LinkIcon,
  ListChecksIcon,
  MoneyIcon,
  PaperPlaneTiltIcon,
  PlusCircleIcon,
  UserIcon,
  XCircleIcon,
  type Icon,
} from "@/components/ui/icon";
import type { Route } from "next";
import Link from "next/link";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { DataTable, DataTableDate, DataTableMoney, DataTableStatus, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { Progress } from "@/components/ui/progress";
import { SegmentedWindow, WindowFields, WindowIdentity, type WindowAction } from "@/components/ui/segmented-window";
import { Timeline } from "@/components/ui/timeline";
import { formatMoney } from "@/lib/utils/format";
import { chargeDirections, chargeMethods, chargeStatuses, dueLabel, dueTone, installmentStatuses, momentLabel, partyOf, recurrenceLabels, shortDate } from "../labels";
import { chargeOpen, chargeSettled, chargeStatusOf, installmentStatusOf, nextInstallment, type Charge, type ChargeEvent, type Installment } from "../summary";
import type { ChargeMenuActions } from "./charge-menu";
import styles from "./finance-window.module.css";

export type ChargeWindowProps = Omit<ChargeMenuActions, "onOpen" | "onPayNext"> & {
  charge: Charge | null;
  onClose: () => void;
  /** Confirma o pagamento de uma parcela, ou desfaz. */
  onPay?: (installment: Installment) => void;
  onReopen?: (installment: Installment) => void;
  /** A parcela que está sendo confirmada agora, para o botão girar. */
  busyInstallment?: string | null;
};

/* O ícone e o matiz de cada ato na linha do tempo. */
const eventMeta: Record<ChargeEvent["kind"], { icon: Icon; hue: string }> = {
  created: { icon: PlusCircleIcon, hue: "var(--sys-gray)" },
  sent: { icon: PaperPlaneTiltIcon, hue: "var(--sys-blue)" },
  resent: { icon: PaperPlaneTiltIcon, hue: "var(--sys-blue)" },
  viewed: { icon: EyeIcon, hue: "var(--sys-cyan)" },
  reported: { icon: ChatCircleTextIcon, hue: "var(--sys-orange)" },
  paid: { icon: CheckCircleIcon, hue: "var(--sys-green)" },
  reopened: { icon: ArrowCounterClockwiseIcon, hue: "var(--sys-teal)" },
  cancelled: { icon: XCircleIcon, hue: "var(--sys-red)" },
};

const eventLabels: Record<ChargeEvent["kind"], string> = {
  created: "criou a cobrança",
  sent: "enviou por e-mail",
  resent: "reenviou por e-mail",
  viewed: "abriu o link",
  reported: "avisou o pagamento",
  paid: "confirmou o pagamento",
  reopened: "reabriu a parcela",
  cancelled: "cancelou a cobrança",
};

// A cobrança e a despesa na janela de detalhe da casa, a mesma das configurações (2026-12-08, a pedido: "em tudo
// no financeiro, ao clicar ele abrir o modal igual temos em configuração"): a identidade curta no alto (quem paga,
// o título com a situação e uma linha com o total e o nome), e os segmentos Resumo (os números, como paga e os
// detalhes), Parcelas (a tabela da casa, com confirmar e reabrir no leque de cada linha) e Atividade (a linha do tempo). Enviar, copiar o link,
// confirmar a próxima parcela, encerrar a recorrência e cancelar ficam no pé da coluna.
export function ChargeWindow({ charge, ...rest }: ChargeWindowProps) {
  return charge ? <ChargeDetail key={charge.id} charge={charge} {...rest} /> : null;
}

function ChargeDetail({ charge, onClose, onSend: sendProp, onCopyLink: copyProp, onStopRecurrence, onCancel, onPay, onReopen, busyInstallment }: Omit<ChargeWindowProps, "charge"> & { charge: Charge }) {
  /* Despesa não se envia nem tem link de pagador: o link existe para o cliente ver o que deve e avisar que
     pagou, e do lado de cá quem paga é a própria equipe. O banco recusa de novo, pelo
     `charges_outgoing_not_shared`; aqui as ações simplesmente não existem, em vez de existirem e falharem. */
  const side = chargeDirections[charge.direction];
  const noun = side.label.toLocaleLowerCase("pt-BR");
  const outgoing = charge.direction === "outgoing";
  const onSend = outgoing ? undefined : sendProp;
  const onCopyLink = outgoing ? undefined : copyProp;
  const { toast } = useToast();
  const state = chargeStatusOf(charge);
  const status = chargeStatuses[state];
  const payer = partyOf(charge);
  const method = chargeMethods[charge.method];
  const received = chargeSettled(charge);
  const open = chargeOpen(charge);
  const next = nextInstallment(charge);
  const active = !charge.cancelledAt && open > 0;
  const events = [...charge.events].sort((a, b) => b.at.localeCompare(a.at));
  const who = payer.clientId ? (payer.company ?? payer.name) : outgoing ? "Despesa avulsa" : "Cobrança avulsa";

  const copyInfo = async () => {
    try {
      await navigator.clipboard.writeText(charge.paymentInfo);
      toast({ title: "Copiado", description: "As instruções de pagamento estão na área de transferência.", tone: "success" });
    } catch {
      toast({ title: "Não deu para copiar", description: "Selecione o texto e copie à mão.", tone: "warning" });
    }
  };

  const summary = (
    <WindowFields
      sections={[
        {
          fields: [
            { label: "Total", value: formatMoney(charge.amount), span: 2, strong: true },
            { label: outgoing ? "Pago" : "Recebido", value: formatMoney(received) },
            { label: "Em aberto", value: <span className={state === "overdue" ? styles.out : undefined}>{formatMoney(open)}</span> },
            {
              label: "Andamento",
              span: "total",
              value: <Progress variant="bar" value={received} max={charge.amount} size="xs" tone={state === "overdue" ? "danger" : outgoing ? "accent" : "success"} aria-label={`${outgoing ? "Pago" : "Recebido"} ${formatMoney(received)} de ${formatMoney(charge.amount)}`} />,
            },
          ],
        },
        {
          title: "Pagamento",
          fields: [
            { label: "Forma", value: method.label, span: 2 },
            { label: "Próxima parcela", value: next && !charge.cancelledAt ? shortDate(next.dueDate) : "Nenhuma" },
            { label: "Repete", value: recurrenceLabels[charge.recurrence] },
            {
              label: "Instruções",
              span: "total",
              value: charge.paymentInfo ? (
                <span className={styles.copy}>
                  <span className={styles.pre}>{charge.paymentInfo}</span>
                  <IconButton label="Copiar as instruções" variant="ghost" size="sm" onClick={() => void copyInfo()}>
                    <CopyIcon />
                  </IconButton>
                </span>
              ) : outgoing ? (
                "Sem instruções registradas."
              ) : (
                "Sem instruções escritas. O cliente vê só a forma."
              ),
            },
          ],
        },
        {
          title: "Detalhes",
          fields: [
            {
              label: side.partyLabel,
              span: 2,
              value: payer.clientId ? (
                <Link href={`/${outgoing ? "fornecedores" : "clientes"}/${payer.clientId}` as Route} className={`${styles.who} ${styles.link}`}>
                  <Avatar name={payer.name} src={payer.avatarUrl ?? undefined} size="xs" />
                  <span>{payer.company ?? payer.name}</span>
                </Link>
              ) : (
                who
              ),
            },
            {
              label: "Responsável",
              span: 2,
              value: (
                <span className={styles.who}>
                  <Avatar name={charge.owner.name} src={charge.owner.avatarUrl ?? undefined} size="xs" />
                  <span>{charge.owner.name}</span>
                </span>
              ),
            },
            ...(charge.quote ? [{ label: "Orçamento", value: charge.quote.number, span: 2 as const }] : []),
            ...(charge.contract ? [{ label: "Contrato", value: charge.contract.reference, span: 2 as const }] : []),
            { label: "Criada", value: momentLabel(charge.createdAt), span: 2 },
            ...(outgoing ? [] : [{ label: "Enviada", value: charge.sentAt ? momentLabel(charge.sentAt) : "Ainda não", span: 2 as const }]),
            { label: "Identificador", value: <code>{charge.reference}</code>, span: "total" },
            ...(charge.description ? [{ label: "Descrição", value: <span className={styles.pre}>{charge.description}</span>, span: "total" as const }] : []),
            ...(charge.notes ? [{ label: "Observações", value: <span className={styles.pre}>{charge.notes}</span>, span: "total" as const }] : []),
          ],
        },
      ]}
    />
  );

  /* As parcelas na tabela da casa (2026-12-08, a pedido: "a listagem de parcelas quero que fique tipo tabela mesmo,
     organizado"): a parcela (com quando e como foi paga embaixo), o valor, o vencimento, a situação e o leque de ações na
     última coluna. São só as colunas que cabem na janela sem rolar para o lado. */
  const columns: DataTableColumn<Installment>[] = [
    {
      id: "number",
      header: "Parcela",
      cell: (installment) => (
        <DataTableTitle
          title={charge.installments.length > 1 ? `${installment.number} de ${charge.installments.length}` : "Única"}
          caption={installment.paidAt ? `${outgoing ? "Paga" : "Recebida"} em ${shortDate(installment.paidAt.slice(0, 10))}${installment.paidMethod ? `, ${chargeMethods[installment.paidMethod].label}` : ""}` : undefined}
          media={
            <span className={styles.installmentNumber} data-status={installmentStatusOf(installment, charge)} aria-hidden="true">
              {installment.number}
            </span>
          }
        />
      ),
    },
    { id: "amount", header: "Valor", align: "end", cell: (installment) => <DataTableMoney cents={installment.amount} /> },
    { id: "due", header: "Vencimento", cell: (installment) => <DataTableDate iso={installment.dueDate} /> },
    {
      id: "status",
      header: "Situação",
      cell: (installment) => {
        const meta = installmentStatuses[installmentStatusOf(installment, charge)];
        const reported = !outgoing && installment.reported && !installment.paidAt;
        const closed = Boolean(installment.paidAt || charge.cancelledAt);
        return <DataTableStatus tone={reported ? "info" : closed ? meta.tone : dueTone(installment.dueDate)}>{reported ? "Pagamento avisado" : closed ? meta.label : dueLabel(installment.dueDate)}</DataTableStatus>;
      },
    },
  ];

  /* A ação da parcela mora no leque da última coluna, como nas outras tabelas da casa (2026-12-08, a pedido: "o
     botão de confirmar precisa abrir num dropdown"): confirmar o pagamento na que está em aberto, reabrir na paga. */
  const installmentAction = (installment: Installment) => {
    const items = installment.paidAt
      ? onReopen
        ? [{ id: "reopen", label: "Reabrir a parcela", icon: ArrowCounterClockwiseIcon, tone: "danger" as const, onSelect: () => onReopen(installment) }]
        : []
      : onPay
        ? [{ id: "pay", label: outgoing ? "Confirmar pagamento" : "Confirmar recebimento", icon: CheckCircleIcon, onSelect: () => onPay(installment) }]
        : [];
    if (items.length === 0) return null;
    return <DropdownMenu label={`Ações da parcela ${installment.number}`} triggerLabel={`Abrir ações da parcela ${installment.number}`} size="sm" sections={[{ id: "actions", items }]} />;
  };

  const hasActions = !charge.cancelledAt && Boolean(onPay || onReopen);

  const installments = <DataTable label={`Parcelas de ${charge.title}`} rows={charge.installments} rowKey={(installment) => installment.id} columns={columns} actions={hasActions ? installmentAction : undefined} />;

  const activity = (
    <Timeline
      label={`Linha do tempo da ${noun}`}
      entries={events.map((entry) => {
        const meta = eventMeta[entry.kind];
        const what = outgoing && entry.kind === "created" ? "criou a despesa" : outgoing && entry.kind === "cancelled" ? "cancelou a despesa" : eventLabels[entry.kind];
        return { id: entry.id, at: entry.at, icon: meta.icon, hue: meta.hue, title: `${entry.actor ?? "O sistema"} ${what}`, meta: entry.detail };
      })}
    />
  );

  const actions: WindowAction[] = [
    ...(active && onSend ? [{ label: charge.sentAt ? "Reenviar" : "Enviar", icon: PaperPlaneTiltIcon, onClick: onSend }] : []),
    ...(onCopyLink ? [{ label: "Copiar link", icon: LinkIcon, onClick: onCopyLink }] : []),
    ...(active && next && onPay ? [{ label: `Confirmar parcela ${next.number}`, icon: CheckCircleIcon, onClick: () => onPay(next), disabled: Boolean(busyInstallment) }] : []),
    ...(charge.recurrence !== "none" && onStopRecurrence ? [{ label: "Encerrar recorrência", icon: ArrowsClockwiseIcon, onClick: onStopRecurrence }] : []),
    ...(active && onCancel ? [{ label: "Cancelar", icon: XCircleIcon, onClick: onCancel, tone: "danger" as const }] : []),
  ];

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow={side.label}
      title={charge.title}
      identity={
        <WindowIdentity
          media={<Avatar name={payer.name} src={payer.avatarUrl ?? undefined} size="md" />}
          title={charge.title}
          pills={<DataTableStatus tone={status.tone}>{status.label}</DataTableStatus>}
          lines={[
            { icon: MoneyIcon, label: formatMoney(charge.amount) },
            { icon: UserIcon, label: who },
          ]}
        />
      }
      segments={[
        { id: "resumo", label: "Resumo", icon: InfoIcon, content: summary },
        { id: "parcelas", label: "Parcelas", icon: ListChecksIcon, count: charge.installments.length, content: installments },
        { id: "atividade", label: "Atividade", icon: ClockCounterClockwiseIcon, content: activity },
      ]}
      actions={actions.length > 0 ? actions : undefined}
    />
  );
}
