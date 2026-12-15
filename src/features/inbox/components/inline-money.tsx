"use client";

import { useState } from "react";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import styles from "./contact-panel.module.css";

export type InlineMoneyProps = {
  label: string;
  /** O valor digitado, em centavos; nulo é "sem valor", e aparece a sugestão. */
  value: number | null;
  /** O que aparece quando não há valor digitado: a soma dos orçamentos da conversa. */
  suggestion: number;
  onChange: (value: number | null) => void;
};

/**
 * Um valor da ficha que se edita na própria linha (2026-12-14, a pedido: "preciso conseguir alterar os campos de
 * valores da ficha"): o toque abre o campo com a máscara de dinheiro, Enter ou sair dele salva, Esc desiste. Apagar o
 * valor volta para a soma dos orçamentos.
 */
export function InlineMoney({ label, value, suggestion, onChange }: InlineMoneyProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const open = () => {
    setDraft(String(value ?? suggestion ?? 0));
    setEditing(true);
  };

  const save = () => {
    setEditing(false);
    const digits = onlyDigits(draft);
    const next = digits ? Number(digits) : null;
    if (next !== value) onChange(next);
  };

  /* Editando, o valor continua no mesmo lugar e com a mesma cara: o campo não tem borda nem fundo próprio, só o
     cursor, e cada dígito já sai formatado em reais (2026-12-14, a pedido: "não criar um input no clique"). */
  if (editing) {
    const cents = Number(onlyDigits(draft) || 0);
    return (
      <input
        type="text"
        inputMode="numeric"
        className={styles.money}
        data-editing=""
        value={formatMoney(cents)}
        aria-label={label}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- o campo abre pelo toque no valor e já é para digitar
        autoFocus
        onFocus={(event) => {
          const end = event.currentTarget.value.length;
          event.currentTarget.setSelectionRange(end, end);
        }}
        onChange={(change) => setDraft(onlyDigits(change.target.value).replace(/^0+/, "").slice(0, 11))}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            save();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            setEditing(false);
          }
        }}
      />
    );
  }

  return (
    <button type="button" className={styles.money} aria-label={`${label}: ${formatMoney(value ?? suggestion)}. Alterar`} onClick={open} data-suggested={value === null || undefined} title={value === null ? "Soma dos orçamentos da conversa. Toque para digitar outro valor." : undefined}>
      {formatMoney(value ?? suggestion)}
    </button>
  );
}
