"use client";

import type { CSSProperties, ReactNode } from "react";
import { Switch } from "@/components/ui/switch";
import styles from "./email-editor.module.css";

/** Uma propriedade numa linha: o nome à esquerda e o controle à direita. */
export function Prop({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.propRow}>
      <span>{label}</span>
      {children}
    </div>
  );
}

export function PropSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.propsSection}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

/** Uma linha de interruptor: o que ele faz escrito ao lado, em duas linhas. */
export function SwitchRow({ title, description, checked, onChange }: { title: string; description?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className={styles.toggle}>
      <span>
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
      <Switch size="sm" aria-label={title} checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </div>
  );
}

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
