import { ArrowsLeftRightIcon, XCircleIcon } from "@/components/ui/icon";
import { formatMoney } from "@/lib/utils/format";
import { accountDigits, type FinanceAccount } from "../accounts";
import { AccountMark } from "./account-mark";
import { dateBr } from "./money";
import styles from "./transfer-sheet.module.css";

/** O que a folha da transferência mostra. */
export type TransferDraft = {
  reference: string;
  date: string;
  amount: number;
  note: string;
  from: FinanceAccount | null;
  to: FinanceAccount | null;
  undone?: boolean;
};

/** Uma das pontas no bloco de baixo: a marca, o nome e o número. */
function Side({ label, account }: { label: string; account: FinanceAccount | null }) {
  if (!account) {
    return (
      <div className={styles.side}>
        <span>{label}</span>
        <strong>Escolha a conta</strong>
      </div>
    );
  }
  const digits = accountDigits(account);
  return (
    <div className={styles.side}>
      <span>{label}</span>
      <strong>
        <AccountMark account={account} />
        <span className={styles.sideName}>{account.name}</span>
      </strong>
      {digits && <small>{digits}</small>}
    </div>
  );
}

/**
 * O comprovante da transferência (2026-10-27, da Le Ange, no jeito de um recibo): o selo com as setas, quando e o
 * código, o corte tracejado, o valor em destaque e as duas contas lado a lado. Desde 2026-12-08 só o comprovante
 * a usa: a janela de transferir segue a janela em segmentos, e com quanto cada conta fica foi para a identidade.
 */
export function TransferSheet({ draft }: { draft: TransferDraft }) {
  const Seal = draft.undone ? XCircleIcon : ArrowsLeftRightIcon;
  return (
    <article className={styles.sheet} data-undone={draft.undone || undefined} aria-label={`Transferência ${draft.reference}`}>
      <header className={styles.top}>
        <span className={styles.seal} aria-hidden="true">
          <Seal weight={draft.undone ? "fill" : "bold"} />
        </span>
        <strong>{draft.undone ? "Transferência desfeita" : "Transferência feita"}</strong>
        <span>{draft.undone ? "O dinheiro voltou para a conta de onde saiu." : "O dinheiro muda de conta, sem entrar nem sair da empresa."}</span>
      </header>

      <dl className={styles.rows}>
        <div>
          <dt>Transferência</dt>
          <dd>{draft.reference}</dd>
        </div>
        <div>
          <dt>Data</dt>
          <dd>{dateBr(draft.date)}</dd>
        </div>
      </dl>

      {/* O corte do comprovante: a linha tracejada com um recorte de cada lado */}
      <hr className={styles.cut} />

      <dl className={styles.rows}>
        {draft.note.trim() && (
          <div>
            <dt>Motivo</dt>
            <dd>{draft.note.trim()}</dd>
          </div>
        )}
        <div className={styles.total}>
          <dt>Valor transferido</dt>
          <dd>{formatMoney(draft.amount)}</dd>
        </div>
      </dl>

      <div className={styles.sides}>
        <Side label="De" account={draft.from} />
        <Side label="Para" account={draft.to} />
      </div>
    </article>
  );
}
