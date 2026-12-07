"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { cx } from "@/lib/utils/cx";
import { variables } from "../catalog";
import styles from "./expression-input.module.css";

export type ExpressionInputProps = {
  value: string;
  onChange: (value: string) => void;
  /** O nome do campo, para o leitor de tela. */
  label: string;
  placeholder?: string;
  /** Caixa de várias linhas (a mensagem do e-mail); sem ela, Enter não quebra a linha. */
  multiline?: boolean;
  /** A altura mínima, em linhas, da caixa de várias linhas. */
  rows?: number;
  /** Troca as variáveis pelo evento de exemplo, para o "Resultado" embaixo do campo. */
  preview?: (text: string) => string;
  /** Sem a moldura própria: dentro do cartão do "Editar campos", que desenha a dele. */
  bare?: boolean;
  disabled?: boolean;
  /** Força o modo expressão (o "Expressão" do seletor), mesmo sem `{{ }}` no texto. */
  expression?: boolean;
};

type Part = { text: string; token?: string };

/** O texto em pedaços: o que é texto solto e o que é `{{caminho}}`, para destacar as variáveis. */
function partsOf(value: string): Part[] {
  const parts: Part[] = [];
  const pattern = /\{\{\s*([^{}]*?)\s*\}\}/g;
  let last = 0;
  for (const match of value.matchAll(pattern)) {
    const at = match.index ?? 0;
    if (at > last) parts.push({ text: value.slice(last, at) });
    parts.push({ text: match[0], token: match[1] });
    last = at + match[0].length;
  }
  if (last < value.length) parts.push({ text: value.slice(last) });
  return parts;
}

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* As variáveis que o autocompletar oferece: o caminho sem as chaves, o nome e o grupo, do catálogo. */
const suggestions = variables.map((entry) => ({
  path: entry.token.replace(/^\{\{|\}\}$/g, ""),
  label: entry.label,
  group: entry.group,
}));

// O campo de texto que aceita variáveis, no desenho do campo de expressão do n8n (conferido nos fluxos da casa em
// 2026-12-06). Fixo, é a caixa da casa. Em expressão (com `{{ }}` no texto ou pelo seletor "Expressão" do rótulo): o
// "fx" na calha da esquerda, a letra mono, cada `{{caminho}}` com o fundo verde quando o evento de exemplo tem o dado
// e vermelho quando não tem, e, com o foco, o cartão "Resultado" preso embaixo com o texto já resolvido. Digitar `{{`
// abre o autocompletar das variáveis, como o do n8n (setas, Enter ou Tab escolhem, Esc fecha), que é o jeito de achar
// os nomes sem decorar; arrastar um campo da entrada até a caixa também escreve a variável. O destaque é um espelho
// atrás de uma `textarea` transparente, que cresce com o texto, então digitar, colar, soltar e desfazer seguem nativos.
export function ExpressionInput({ value, onChange, label, placeholder, multiline = false, rows = 1, preview, bare = false, disabled, expression: forced = false }: ExpressionInputProps) {
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const [focused, setFocused] = useState(false);
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const expression = forced || value.includes("{{");
  const parts = value.includes("{{") ? partsOf(value) : [{ text: value }];
  const resolved = (token: string) => Boolean(preview?.(`{{${token}}}`).trim());

  /* O pedaço que está sendo digitado depois de `{{`, até o cursor: é o que o autocompletar filtra. */
  const typed = focused && expression && !dismissed ? /\{\{\s*([\w.]*)$/.exec(value.slice(0, caret)) : null;
  const matches = typed ? suggestions.filter((entry) => normalize(`${entry.path} ${entry.label} ${entry.group}`).includes(normalize(typed[1] ?? ""))).slice(0, 8) : [];
  const open = matches.length > 0;

  const syncCaret = () => setCaret(areaRef.current?.selectionStart ?? value.length);

  const pick = (path: string) => {
    if (!typed) return;
    const start = caret - typed[0].length;
    const after = value.slice(caret).replace(/^[\w.]*\s*\}\}/, "");
    const token = `{{${path}}}`;
    const next = `${value.slice(0, start)}${token}${after}`;
    onChange(next);
    const at = start + token.length;
    setCaret(at);
    requestAnimationFrame(() => areaRef.current?.setSelectionRange(at, at));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (open) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setActive((current) => (current + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        const entry = matches[Math.min(active, matches.length - 1)];
        if (entry) pick(entry.path);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setDismissed(true);
        return;
      }
    }
    if (!multiline && event.key === "Enter") event.preventDefault();
  };

  return (
    <div className={cx(styles.field, bare && styles.bare)} data-expression={expression || undefined} data-focused={focused || undefined} data-disabled={disabled || undefined}>
      <div className={styles.box}>
        {expression && (
          <span className={styles.gutter} aria-hidden="true">
            fx
          </span>
        )}
        <div className={styles.editor} style={{ "--rows": multiline ? rows : 1 } as CSSProperties}>
          <div className={styles.mirror} aria-hidden="true">
            {parts.map((part, index) =>
              part.token !== undefined ? (
                <mark key={index} className={styles.token} data-ok={resolved(part.token) || undefined}>
                  {part.text}
                </mark>
              ) : (
                <span key={index}>{part.text}</span>
              ),
            )}
            {/* Um espaço de largura zero no fim mantém a última linha vazia com altura, como a da `textarea`. */}
            {"​"}
          </div>
          <textarea
            ref={areaRef}
            className={styles.area}
            value={value}
            rows={1}
            placeholder={expression && !value ? "Digite {{ para ver as variáveis" : placeholder}
            aria-label={label}
            aria-autocomplete={expression ? "list" : undefined}
            spellCheck={false}
            autoComplete="off"
            disabled={disabled}
            onChange={(event) => {
              onChange(multiline ? event.target.value : event.target.value.replace(/\n/g, " "));
              setCaret(event.target.selectionStart);
              setActive(0);
              setDismissed(false);
            }}
            onSelect={syncCaret}
            onKeyDown={onKeyDown}
            onFocus={() => {
              setFocused(true);
              syncCaret();
            }}
            onBlur={() => setFocused(false)}
          />
        </div>
      </div>

      {open ? (
        <ul className={styles.suggest} aria-label="Variáveis">
          {matches.map((entry, index) => (
            <li key={entry.path}>
              <button
                type="button"
                tabIndex={-1}
                className={styles.suggestRow}
                data-active={index === active || undefined}
                aria-current={index === active || undefined}
                onMouseEnter={() => setActive(index)}
                // O clique não pode tirar o foco da caixa antes de escolher.
                onMouseDown={(event) => {
                  event.preventDefault();
                  pick(entry.path);
                }}
              >
                <span className={styles.suggestPath}>{entry.path}</span>
                <span className={styles.suggestLabel}>{entry.label}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        focused &&
        expression &&
        preview && (
          <div className={styles.result} role="status" aria-live="polite">
            <div className={styles.resultHead}>
              <span className={styles.resultTitle}>Resultado</span>
              <span className={styles.resultTag}>evento de exemplo</span>
            </div>
            <p className={styles.resultBody}>{preview(value) || <span className={styles.resultEmpty}>vazio</span>}</p>
            <p className={styles.resultTip}>
              <strong>Dica:</strong> digite {"{{"} para ver as variáveis, ou arraste um campo da entrada para a caixa.
            </p>
          </div>
        )
      )}
    </div>
  );
}
