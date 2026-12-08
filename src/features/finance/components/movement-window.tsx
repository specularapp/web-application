"use client";

import { ArrowDownLeftIcon, ArrowUUpLeftIcon, ArrowUpRightIcon, BankIcon, CalendarBlankIcon, EyeIcon, InfoIcon, PencilSimpleIcon, ReceiptIcon, TrashIcon } from "@/components/ui/icon";
import { DataTableStatus } from "@/components/ui/data-table";
import { SegmentedWindow, WindowFields, WindowIdentity, type WindowAction } from "@/components/ui/segmented-window";
import type { FinanceAccount } from "../accounts";
import { chargeMethods } from "../labels";
import type { FinanceCategory } from "../installments";
import type { MovementEntry } from "../movements";

import { AccountMark } from "./account-mark";
import styles from "./finance-window.module.css";
import { dayYear, signedMoney } from "./money";
import { PaymentSheet } from "./payment-sheet";
import ticket from "./payment-sheet.module.css";

export type MovementWindowProps = {
  entry: MovementEntry;
  account: FinanceAccount | null;
  category: FinanceCategory | null;
  onClose: () => void;
  onEdit?: () => void;
  onOpenCharge?: () => void;
  onReverse?: () => void;
  onRemove?: () => void;
};

// A movimentação na janela de detalhe da casa, a mesma das configurações: a identidade curta no alto (a seta do
// lado, o título com a situação e uma linha com a data e a conta), o Resumo em campos e o Recibo na folha de
// sempre. Editar, abrir a cobrança, estornar e excluir ficam no pé da coluna.
export function MovementWindow({ entry, account, category, onClose, onEdit, onOpenCharge, onReverse, onRemove }: MovementWindowProps) {
  const reversed = entry.status === "cancelled";
  const signed = entry.kind === "income" ? entry.amount : -entry.amount;
  const Direction = entry.kind === "income" ? ArrowDownLeftIcon : ArrowUpRightIcon;
  const outgoing = entry.kind === "expense";

  const summary = (
    <WindowFields
      sections={[
        {
          fields: [
            { label: "Valor", value: <span className={reversed ? styles.reversed : outgoing ? styles.out : undefined}>{signedMoney(signed)}</span>, span: 2, strong: true },
            { label: "Data", value: dayYear(entry.date), span: 2 },
          ],
        },
        {
          title: "Detalhes",
          fields: [
            { label: "Tipo", value: entry.origin === "charge" ? (outgoing ? "Parcela paga" : "Parcela recebida") : "Lançamento avulso", span: 2 },
            { label: "Forma", value: entry.method ? chargeMethods[entry.method].label : "Não informada", span: 2 },
            {
              label: "Conta",
              span: 2,
              value: account ? (
                <span className={styles.who}>
                  <AccountMark account={account} />
                  <span>{account.name}</span>
                </span>
              ) : (
                "Conta removida"
              ),
            },
            { label: "Categoria", value: category?.name ?? "Sem categoria", span: 2 },
            ...(entry.description ? [{ label: "Descrição", value: <span className={styles.pre}>{entry.description}</span>, span: "total" as const }] : []),
            { label: "Identificador", value: <code>{entry.reference}</code>, span: "total" as const },
          ],
        },
      ]}
    />
  );

  const receipt = (
    <div className={`${ticket.ticketStage} ${styles.sheet}`}>
      <PaymentSheet
        draft={{
          direction: outgoing ? "outgoing" : "incoming",
          party: entry.title,
          description: entry.description || (entry.origin === "charge" ? "Baixa de parcela" : "Lançamento avulso"),
          reference: entry.reference,
          amount: entry.amount,
          method: entry.method,
          date: entry.date,
          account,
          reversed,
        }}
      />
    </div>
  );

  const actions: WindowAction[] = [
    ...(onEdit ? [{ label: "Editar", icon: PencilSimpleIcon, onClick: onEdit }] : []),
    ...(onOpenCharge ? [{ label: outgoing ? "Abrir a despesa" : "Abrir a cobrança", icon: EyeIcon, onClick: onOpenCharge }] : []),
    ...(onReverse ? [{ label: "Estornar", icon: ArrowUUpLeftIcon, onClick: onReverse, tone: "danger" as const }] : []),
    ...(onRemove ? [{ label: "Excluir", icon: TrashIcon, onClick: onRemove, tone: "danger" as const }] : []),
  ];

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Movimentação"
      title={entry.title}
      identity={
        <WindowIdentity
          media={<Direction />}
          title={entry.title}
          pills={<DataTableStatus tone={reversed ? "neutral" : "success"}>{reversed ? "Estornada" : "Confirmada"}</DataTableStatus>}
          lines={[
            { icon: CalendarBlankIcon, label: dayYear(entry.date) },
            { icon: BankIcon, label: account?.name ?? "Conta removida" },
          ]}
        />
      }
      segments={[
        { id: "resumo", label: "Resumo", icon: InfoIcon, content: summary },
        { id: "recibo", label: "Recibo", icon: ReceiptIcon, content: receipt },
      ]}
      actions={actions.length > 0 ? actions : undefined}
    />
  );
}
