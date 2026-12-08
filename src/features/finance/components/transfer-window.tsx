"use client";

import { ArrowUUpLeftIcon, ArrowsLeftRightIcon, CalendarBlankIcon, InfoIcon, MoneyIcon, ReceiptIcon } from "@/components/ui/icon";
import { DataTableStatus } from "@/components/ui/data-table";
import { SegmentedWindow, WindowFields, WindowIdentity } from "@/components/ui/segmented-window";
import { formatMoney } from "@/lib/utils/format";
import type { FinanceAccount, FinanceTransfer } from "../accounts";
import { AccountMark } from "./account-mark";
import styles from "./finance-window.module.css";
import { dayYear } from "./money";
import { TransferSheet } from "./transfer-sheet";
import sheet from "./transfer-sheet.module.css";

export type TransferWindowProps = {
  transfer: FinanceTransfer;
  from: FinanceAccount | null;
  to: FinanceAccount | null;
  onClose: () => void;
  onUndo?: () => void;
};

const accountValue = (account: FinanceAccount | null) =>
  account ? (
    <span className={styles.who}>
      <AccountMark account={account} />
      <span>{account.name}</span>
    </span>
  ) : (
    "Conta removida"
  );

// A transferência na janela de detalhe da casa: a identidade curta (o título com a situação e uma linha com o
// valor e a data), o Resumo em campos e o Comprovante na folha de sempre. Desfazer fica no pé da coluna.
export function TransferWindow({ transfer, from, to, onClose, onUndo }: TransferWindowProps) {
  const title = transfer.note || "Entre contas";

  const summary = (
    <WindowFields
      sections={[
        {
          fields: [
            { label: "Valor", value: <span className={transfer.undone ? styles.reversed : undefined}>{formatMoney(transfer.amount)}</span>, span: 2, strong: true },
            { label: "Data", value: dayYear(transfer.date), span: 2 },
          ],
        },
        {
          title: "Contas",
          fields: [
            { label: "De", value: accountValue(from), span: 2 },
            { label: "Para", value: accountValue(to), span: 2 },
          ],
        },
        {
          title: "Detalhes",
          fields: [
            ...(transfer.note ? [{ label: "Motivo", value: <span className={styles.pre}>{transfer.note}</span>, span: "total" as const }] : []),
            { label: "Identificador", value: <code>{transfer.reference}</code>, span: "total" as const },
          ],
        },
      ]}
    />
  );

  const receipt = (
    <div className={`${sheet.stage} ${styles.sheet}`}>
      <TransferSheet draft={{ reference: transfer.reference, date: transfer.date, amount: transfer.amount, note: transfer.note, from, to, undone: transfer.undone }} />
    </div>
  );

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Transferência"
      title={title}
      identity={
        <WindowIdentity
          media={<ArrowsLeftRightIcon />}
          title={title}
          pills={<DataTableStatus tone={transfer.undone ? "neutral" : "success"}>{transfer.undone ? "Desfeita" : "Feita"}</DataTableStatus>}
          lines={[
            { icon: MoneyIcon, label: formatMoney(transfer.amount) },
            { icon: CalendarBlankIcon, label: dayYear(transfer.date) },
          ]}
        />
      }
      segments={[
        { id: "resumo", label: "Resumo", icon: InfoIcon, content: summary },
        { id: "comprovante", label: "Comprovante", icon: ReceiptIcon, content: receipt },
      ]}
      actions={onUndo ? [{ label: "Desfazer", icon: ArrowUUpLeftIcon, onClick: onUndo, tone: "danger" }] : undefined}
    />
  );
}
