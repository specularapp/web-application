import { CheckCircleIcon, WarningCircleIcon, XCircleIcon } from "../icon";
import styles from "./check-list.module.css";

export type CheckListItem = { id: string; ok: boolean; level: "error" | "warning"; label: string; hint?: string };

/** A conferência antes de publicar ou enviar: o que está certo, o que impede (erro) e o que só alerta (aviso). */
export function CheckList({ items, className }: { items: CheckListItem[]; className?: string }) {
  return (
    <ul className={className ? `${styles.list} ${className}` : styles.list}>
      {items.map((item) => (
        <li key={item.id} data-ok={item.ok || undefined} data-level={item.level}>
          {item.ok ? <CheckCircleIcon weight="fill" aria-hidden="true" /> : item.level === "error" ? <XCircleIcon weight="fill" aria-hidden="true" /> : <WarningCircleIcon weight="fill" aria-hidden="true" />}
          <span>
            {item.label}
            {!item.ok && item.hint && <small>{item.hint}</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}
