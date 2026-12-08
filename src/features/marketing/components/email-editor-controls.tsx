import type { CSSProperties } from "react";
import styles from "./email-editor.module.css";

/** O desenho de um layout de linha: os retângulos das colunas na proporção delas. */
export function LayoutPreview({ layout }: { layout: number[] }) {
  return (
    <span className={styles.layoutPreview} aria-hidden="true">
      {layout.map((part, index) => (
        <i key={index} style={{ flex: part } as CSSProperties} />
      ))}
    </span>
  );
}
