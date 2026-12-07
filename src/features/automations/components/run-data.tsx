"use client";

import type { DragEvent, ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableScroll } from "@/components/ui/table";
import type { FlowItem } from "../preview-data";
import styles from "./automation-editor.module.css";

export type RunDataMode = "schema" | "table" | "json";

const modes: { id: RunDataMode; label: string }[] = [
  { id: "schema", label: "Esquema" },
  { id: "table", label: "Tabela" },
  { id: "json", label: "JSON" },
];

/** O alternador de visão do cabeçalho da entrada e da saída: o segmentado cinza do n8n, só com os nomes. */
export function RunDataModes({ mode, onChange, label }: { mode: RunDataMode; onChange: (mode: RunDataMode) => void; label: string }) {
  return (
    <div className={styles.modes} role="group" aria-label={label}>
      {modes.map((entry) => (
        <button key={entry.id} type="button" className={styles.mode} aria-pressed={mode === entry.id} onClick={() => onChange(entry.id)}>
          {entry.label}
        </button>
      ))}
    </div>
  );
}

const isGroup = (value: unknown): value is FlowItem => Boolean(value) && typeof value === "object" && !Array.isArray(value);

const typeOf = (value: unknown) => (typeof value === "number" ? "123" : typeof value === "boolean" ? "sim/não" : isGroup(value) ? "{ }" : "abc");

const shown = (value: unknown) => (value === "" || value === null || value === undefined ? "vazio" : typeof value === "boolean" ? (value ? "sim" : "não") : String(value));

/* Arrastar um campo leva o `{{caminho}}` como texto: soltar numa caixa de texto da janela escreve a variável ali, que
   é o gesto do n8n de levar o dado da entrada para o parâmetro. */
const dragToken = (event: DragEvent<HTMLButtonElement>, path: string) => {
  event.dataTransfer.setData("text/plain", `{{${path}}}`);
  event.dataTransfer.effectAllowed = "copy";
};

function SchemaTree({ item, prefix = "" }: { item: FlowItem; prefix?: string }) {
  return (
    <ul className={styles.schema}>
      {Object.entries(item).map(([key, value]) => {
        const path = prefix ? `${prefix}.${key}` : key;
        return (
          <li key={path}>
            <button type="button" className={styles.schemaRow} draggable onDragStart={(event) => dragToken(event, path)} title={`Arraste para usar {{${path}}}`}>
              <span className={styles.schemaType}>{typeOf(value)}</span>
              <span className={styles.schemaKey}>{key}</span>
              {!isGroup(value) && <span className={styles.schemaValue}>{shown(value)}</span>}
            </button>
            {isGroup(value) && <SchemaTree item={value} prefix={path} />}
          </li>
        );
      })}
    </ul>
  );
}

/* A tabela de um item: uma coluna por campo, achatando os grupos em "grupo.campo", como a tabela do n8n. */
function flatten(item: FlowItem, prefix = ""): [string, unknown][] {
  return Object.entries(item).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return isGroup(value) ? flatten(value, path) : [[path, value] as [string, unknown]];
  });
}

/* O JSON com as cores de chave, texto, número e sim/não, sem biblioteca: o item é pequeno e o formato é fechado. */
function JsonValue({ value, depth }: { value: unknown; depth: number }): ReactNode {
  const pad = "  ".repeat(depth);
  if (isGroup(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) return <span className={styles.jsonPunct}>{"{}"}</span>;
    return (
      <>
        <span className={styles.jsonPunct}>{"{"}</span>
        {"\n"}
        {entries.map(([key, entry], index) => (
          <span key={key}>
            {pad}
            {"  "}
            <span className={styles.jsonKey}>&quot;{key}&quot;</span>
            <span className={styles.jsonPunct}>: </span>
            <JsonValue value={entry} depth={depth + 1} />
            {index < entries.length - 1 && <span className={styles.jsonPunct}>,</span>}
            {"\n"}
          </span>
        ))}
        {pad}
        <span className={styles.jsonPunct}>{"}"}</span>
      </>
    );
  }
  if (typeof value === "string") return <span className={styles.jsonString}>&quot;{value}&quot;</span>;
  if (typeof value === "number") return <span className={styles.jsonNumber}>{value}</span>;
  if (typeof value === "boolean") return <span className={styles.jsonBoolean}>{String(value)}</span>;
  return <span className={styles.jsonPunct}>null</span>;
}

// Os dados de um lado da janela do passo, nas três visões do n8n: o esquema (os campos em árvore, com o tipo e o
// valor, que se arrastam para os parâmetros), a tabela (uma coluna por campo) e o JSON colorido.
export function RunData({ item, mode, label }: { item: FlowItem; mode: RunDataMode; label: string }) {
  if (mode === "schema") return <SchemaTree item={item} />;
  if (mode === "json")
    return (
      <pre className={styles.json} aria-label={label}>
        <JsonValue value={item} depth={0} />
      </pre>
    );
  const columns = flatten(item);
  return (
    <TableScroll label={label} className={styles.dataTable}>
      <Table density="compact">
        <TableHead>
          <TableRow>
            {columns.map(([path]) => (
              <TableHeaderCell key={path}>
                <button type="button" className={styles.tableKey} draggable onDragStart={(event) => dragToken(event, path)} title={`Arraste para usar {{${path}}}`}>
                  {path}
                </button>
              </TableHeaderCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            {columns.map(([path, value]) => (
              <TableCell key={path}>{shown(value)}</TableCell>
            ))}
          </TableRow>
        </TableBody>
      </Table>
    </TableScroll>
  );
}
