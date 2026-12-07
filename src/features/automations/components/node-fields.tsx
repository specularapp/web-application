"use client";

import { PlusIcon, TrashIcon } from "@/components/ui/icon";
import { useState, type DragEvent } from "react";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import { onlyDigits } from "@/lib/masks";
import { fieldVisible, type FieldSpec, type NodeSpec } from "../catalog";
import type { NodeConfig } from "../summary";
import { parsePairs, writePairs } from "../template";
import type { CredentialKind } from "@/features/credentials/summary";
import { CredentialField } from "./credential-field";
import { ExpressionInput } from "./expression-input";
import styles from "./automation-editor.module.css";

export type NodeFieldsProps = {
  spec: NodeSpec;
  config: NodeConfig;
  onChange: (patch: NodeConfig) => void;
  /** Outros campos no lugar dos do catálogo do nó: as configurações comuns a todo passo. */
  fields?: FieldSpec[];
  className?: string;
  /** Troca as variáveis pelo evento de exemplo, para a prévia embaixo das caixas que as aceitam (o "Resultado" do n8n). */
  preview?: (text: string) => string;
};

// Os campos de um nó, os que o catálogo declara para ele: texto, e-mail, endereço, número, lista, horário,
// interruptor, a lista de campos do "Editar campos" e as caixas que aceitam variáveis. Estas têm, no rótulo, o seletor
// **Fixo | Expressão** do n8n (2026-12-06, a pedido, no lugar do leque de variáveis): Expressão liga o campo de
// expressão (o "fx", o autocompletar ao digitar `{{` e o resultado com o exemplo); Fixo volta ao texto puro e, como no
// n8n, troca as variáveis pelo valor que elas têm no exemplo. Digitar `{{` num campo fixo já o passa para expressão.
// Cada campo com a linha de ajuda embaixo e o obrigatório marcado. Arrastar um campo da entrada escreve a variável.
/** O método de Autenticação do passo como tipo de credencial; o valor antigo "credential" vale como Bearer. */
const credentialKindOf = (value: unknown): CredentialKind => (value === "basic" || value === "header" || value === "query" ? value : "bearer");

export function NodeFields({ spec, config, onChange, fields = spec.fields, className, preview }: NodeFieldsProps) {
  const [expressions, setExpressions] = useState<ReadonlySet<string>>(() => new Set());
  const textOf = (key: string) => {
    const value = config[key];
    return value === undefined || value === null ? "" : String(value);
  };
  const isExpression = (key: string) => expressions.has(key) || textOf(key).includes("{{");
  const setMode = (key: string, expression: boolean) => {
    setExpressions((current) => {
      const next = new Set(current);
      if (expression) next.add(key);
      else next.delete(key);
      return next;
    });
    if (!expression && textOf(key).includes("{{") && preview) onChange({ [key]: preview(textOf(key)) });
  };

  const control = (field: FieldSpec) => {
    const expressionField = field.variables && (field.type === "text" || field.type === "url" || field.type === "textarea");
    const label = expressionField ? (
      <span className={styles.fieldLabel}>
        {field.label}
        <span className={styles.modeSwitch} role="group" aria-label={`Modo de ${field.label}`}>
          <button type="button" className={styles.modeOption} aria-pressed={!isExpression(field.key)} onClick={() => setMode(field.key, false)}>
            Fixo
          </button>
          <button type="button" className={styles.modeOption} aria-pressed={isExpression(field.key)} onClick={() => setMode(field.key, true)}>
            Expressão
          </button>
        </span>
      </span>
    ) : (
      field.label
    );

    if (field.type === "boolean") {
      return (
        <Switch size="sm" checked={config[field.key] === true} onChange={(event) => onChange({ [field.key]: event.target.checked })}>
          {field.label}
        </Switch>
      );
    }
    if (field.type === "pairs") {
      return (
        <Field label={label} required={field.required}>
          <PairsEditor value={config[field.key]} preview={preview} onChange={(text) => onChange({ [field.key]: text })} />
        </Field>
      );
    }
    /* O texto que aceita variáveis vira o campo de expressão do n8n: "fx", variáveis destacadas e o resultado com o foco. */
    if (expressionField) {
      const multiline = field.type === "textarea";
      return (
        <Field label={label} required={field.required}>
          <ExpressionInput
            value={textOf(field.key)}
            label={field.label}
            placeholder={field.placeholder}
            multiline={multiline}
            rows={multiline ? (field.key === "body" || field.key === "message" ? 6 : 3) : 1}
            preview={preview}
            expression={isExpression(field.key)}
            onChange={(text) => onChange({ [field.key]: text })}
          />
        </Field>
      );
    }
    if (field.type === "credential") {
      return (
        <Field label={label} required={field.required}>
          <CredentialField value={textOf(field.key)} label={field.label} kind={credentialKindOf(config.auth)} onChange={(id) => onChange({ [field.key]: id })} />
        </Field>
      );
    }
    if (field.type === "select") {
      return (
        <Field label={label} required={field.required}>
          <Select<string> label={field.label} size="sm" options={field.options ?? []} value={textOf(field.key) || undefined} onChange={(value) => onChange({ [field.key]: value })} />
        </Field>
      );
    }
    if (field.type === "textarea") {
      return (
        <Field label={label} required={field.required}>
          <Textarea
            size="sm"
            rows={field.key === "body" || field.key === "message" ? 6 : 4}
            value={textOf(field.key)}
            placeholder={field.placeholder}
            className="nowheel"
            onChange={(event) => onChange({ [field.key]: event.target.value })}
          />
        </Field>
      );
    }
    if (field.type === "number") {
      return (
        <Field label={label} required={field.required}>
          <Input
            type="text"
            size="sm"
            mask="integer"
            inputMode="numeric"
            value={textOf(field.key)}
            onChange={(event) => {
              const digits = onlyDigits(event.target.value);
              const number = digits === "" ? (field.min ?? 0) : Math.min(field.max ?? 1_000_000, Math.max(field.min ?? 0, Number(digits)));
              onChange({ [field.key]: number });
            }}
          />
        </Field>
      );
    }
    return (
      <Field label={label} required={field.required}>
        <Input
          type={field.type === "time" ? "time" : field.type === "email" ? "email" : field.type === "url" && !field.variables ? "url" : "text"}
          size="sm"
          value={textOf(field.key)}
          placeholder={field.placeholder}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => onChange({ [field.key]: event.target.value })}
        />
      </Field>
    );
  };

  return (
    <div className={className}>
      {fields
        .filter((field) => fieldVisible(field, config))
        .map((field) => (
          <div key={field.key} className={styles.field}>
            {control(field)}
            {field.hint && (
              <Text as="p" variant="caption1" tone="tertiary">
                {field.hint}
              </Text>
            )}
          </div>
        ))}
    </div>
  );
}

/* A lista de campos do "Editar campos", no desenho do Set do n8n (conferido em 2026-12-06): cada campo é um cartão só,
   com o nome em cima e o valor embaixo (o valor é o campo de expressão, com o resultado), e a lixeira na quina, que
   aparece no hover. Embaixo, a área tracejada: soltar ali um campo arrastado da entrada cria o campo com o nome dele e
   a variável no valor, e "Adicionar campo" cria um vazio. Guarda como texto, uma linha por campo. */
function PairsEditor({ value, onChange, preview }: { value: unknown; onChange: (text: string) => void; preview?: (text: string) => string }) {
  const [over, setOver] = useState(false);
  const pairs = parsePairs(value);
  const update = (index: number, patch: Partial<{ name: string; value: string }>) => onChange(writePairs(pairs.map((pair, at) => (at === index ? { ...pair, ...patch } : pair))));
  const add = (pair: { name: string; value: string }) => onChange(writePairs([...pairs, pair]));

  const onDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setOver(false);
    const token = event.dataTransfer.getData("text/plain").trim();
    const path = /^\{\{\s*([\w.]+)\s*\}\}$/.exec(token)?.[1];
    if (path) add({ name: path.split(".").at(-1) ?? path, value: token });
  };

  return (
    <div className={styles.pairs}>
      {pairs.map((pair, index) => (
        <div key={index} className={styles.pairCard}>
          <input
            className={styles.pairName}
            value={pair.name}
            placeholder="nome"
            aria-label={`Nome do campo ${index + 1}`}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => update(index, { name: event.target.value })}
          />
          <ExpressionInput bare value={pair.value} label={`Valor do campo ${index + 1}`} placeholder="valor ou {{variável}}" preview={preview} onChange={(text) => update(index, { value: text })} />
          <span className={styles.pairRemove}>
            <IconButton label={`Remover o campo ${pair.name || index + 1}`} variant="ghost" size="sm" onClick={() => onChange(writePairs(pairs.filter((_, at) => at !== index)))}>
              <TrashIcon />
            </IconButton>
          </span>
        </div>
      ))}
      <button
        type="button"
        className={styles.pairDrop}
        data-over={over || undefined}
        onClick={() => add({ name: `campo_${pairs.length + 1}`, value: "" })}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("text/plain")) return;
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        <span>Arraste campos da entrada para cá</span>
        <span className={styles.pairDropOr}>ou</span>
        <span className={styles.pairDropAdd}>
          <PlusIcon aria-hidden="true" />
          Adicionar campo
        </span>
      </button>
    </div>
  );
}
