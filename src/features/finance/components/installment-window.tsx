"use client";

import { CalendarBlankIcon, CheckCircleIcon, EyeIcon, HandCoinsIcon, InfoIcon, MoneyIcon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { DataTableStatus } from "@/components/ui/data-table";
import { SegmentedWindow, WindowFields, WindowIdentity, type WindowAction } from "@/components/ui/segmented-window";
import { formatMoney } from "@/lib/utils/format";
import type { FinanceAccount } from "../accounts";
import { installmentSides, installmentStatuses, isPending, reopenIcon, type FinanceCategory, type InstallmentEntry } from "../installments";
import { chargeDirections, chargeMethods, dueLabel, dueTone } from "../labels";

import { AccountMark } from "./account-mark";
import styles from "./finance-window.module.css";
import { dayYear } from "./money";

export type InstallmentWindowProps = {
  entry: InstallmentEntry;
  account: FinanceAccount | null;
  category: FinanceCategory | null;
  today: string;
  onClose: () => void;
  onSettle?: () => void;
  onOpenCharge: () => void;
  onReopen?: () => void;
};

// A parcela na janela de detalhe da casa: a identidade curta (o título com a situação e uma linha com o valor e
// o vencimento) e o Resumo em campos. Dar baixa, abrir a cobrança e reabrir ficam no pé da coluna.
export function InstallmentWindow({ entry, account, category, today, onClose, onSettle, onOpenCharge, onReopen }: InstallmentWindowProps) {
  const side = installmentSides[entry.direction];
  const outgoing = entry.direction === "outgoing";
  const pending = isPending(entry.status);
  const state = entry.status === "paid" || entry.status === "cancelled" ? { tone: entry.status === "paid" ? ("success" as const) : ("neutral" as const), label: installmentStatuses[entry.status].label[entry.direction] } : entry.reported ? { tone: "info" as const, label: "Pagamento avisado" } : { tone: dueTone(entry.dueDate, today), label: dueLabel(entry.dueDate, today) };
  const method = entry.paidMethod ?? entry.method;

  const summary = (
    <WindowFields
      sections={[
        {
          fields: [
            { label: "Valor", value: formatMoney(entry.amount), span: 2, strong: true },
            { label: "Parcela", value: entry.count > 1 ? `${entry.number} de ${entry.count}` : "À vista", span: 2 },
            { label: "Vencimento", value: dayYear(entry.dueDate), span: 2 },
            { label: outgoing ? "Paga em" : "Recebida em", value: entry.paidOn ? dayYear(entry.paidOn) : "Ainda não", span: 2 },
          ],
        },
        {
          title: "Detalhes",
          fields: [
            {
              label: chargeDirections[entry.direction].partyLabel,
              span: 2,
              value: entry.party.standalone ? (
                outgoing ? "Despesa avulsa" : "Cobrança avulsa"
              ) : (
                <span className={styles.who}>
                  <Avatar name={entry.party.name} src={entry.party.avatarUrl ?? undefined} size="xs" />
                  <span>{entry.party.company ?? entry.party.name}</span>
                </span>
              ),
            },
            { label: "Forma", value: chargeMethods[method].label, span: 2 },
            {
              label: "Conta",
              span: 2,
              value: account ? (
                <span className={styles.who}>
                  <AccountMark account={account} />
                  <span>{account.name}</span>
                </span>
              ) : (
                "Não definida"
              ),
            },
            { label: "Categoria", value: category?.name ?? "Sem categoria", span: 2 },
            { label: outgoing ? "Despesa" : "Cobrança", value: <code>{entry.reference}</code>, span: "total" },
          ],
        },
      ]}
    />
  );

  const actions: WindowAction[] = [
    ...(pending && onSettle ? [{ label: side.settleTitle, icon: outgoing ? CheckCircleIcon : HandCoinsIcon, onClick: onSettle }] : []),
    { label: outgoing ? "Abrir a despesa" : "Abrir a cobrança", icon: EyeIcon, onClick: onOpenCharge },
    ...(entry.status === "paid" && onReopen ? [{ label: "Reabrir a parcela", icon: reopenIcon, onClick: onReopen, tone: "danger" as const }] : []),
  ];

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow={outgoing ? "Conta a pagar" : "Conta a receber"}
      title={entry.title}
      identity={
        <WindowIdentity
          media={<Avatar name={entry.party.name} src={entry.party.avatarUrl ?? undefined} size="md" />}
          title={entry.title}
          pills={<DataTableStatus tone={state.tone}>{state.label}</DataTableStatus>}
          lines={[
            { icon: MoneyIcon, label: formatMoney(entry.amount) },
            { icon: CalendarBlankIcon, label: dayYear(entry.dueDate) },
          ]}
        />
      }
      segments={[{ id: "resumo", label: "Resumo", icon: InfoIcon, content: summary }]}
      actions={actions}
    />
  );
}
