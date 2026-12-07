"use client";

import { ArrowBendDownRightIcon, ArrowsClockwiseIcon, CheckIcon, CopySimpleIcon, HourglassMediumIcon, LightningIcon, MinusIcon, NotePencilIcon, PlayIcon, PlusIcon, PowerIcon, TrashIcon, WarningIcon } from "@/components/ui/icon";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { memo, type CSSProperties } from "react";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Spinner } from "@/components/ui/spinner";
import { cx } from "@/lib/utils/cx";
import { categories, isSpecular, nodeCatalog, nodeIssues } from "../catalog";
import type { NodeConfig, NodeKind, RunStepStatus } from "../summary";
import { useEditorActions } from "./editor-context";
import { SpecularMark } from "./specular-mark";
import styles from "./automation-editor.module.css";

/** O estado do nó enquanto a execução passa pelo quadro: rodando agora, ou como terminou. */
export type NodeRunState = RunStepStatus | "running";

export type CanvasNodeData = {
  kind: NodeKind;
  config: NodeConfig;
  title?: string;
  run?: NodeRunState;
  /** As saídas que já têm ligação: a que não tem mostra o "+" na ponta. */
  linked?: Partial<Record<"next" | "yes" | "no", boolean>>;
};

export type CanvasNodeType = Node<CanvasNodeData, "step">;

const branchLabels = { yes: "Sim", no: "Não" } as const;

const runGlyphs = {
  done: { icon: CheckIcon, label: "Feito" },
  failed: { icon: WarningIcon, label: "Falhou" },
  skipped: { icon: MinusIcon, label: "Pulado" },
  waiting: { icon: HourglassMediumIcon, label: "Em espera" },
} as const;

/** O glifo do passo: a logo real do serviço, quando é integração, ou o glifo no matiz da categoria. */
export function NodeGlyph({ kind, className }: { kind: NodeKind; className?: string }) {
  const spec = nodeCatalog[kind];
  if (spec.logo) return <BrandIcon name={spec.logo.name} color={!spec.logo.mono} className={className} />;
  return <spec.icon weight="duotone" aria-hidden="true" className={className} style={{ color: categories[spec.category].hue } as CSSProperties} />;
}

// O nó do quadro no desenho do n8n, medido na instância da casa em 2026-12-06 (a pedido: "quero algo muito fiel mesmo,
// praticamente idêntico"): o quadrado branco de 96px com borda de 1,5px, canto de 8px e sem sombra; o gatilho com o lado
// esquerdo todo arredondado (36px) e o raio laranja na frente. O glifo ou a logo no meio; o nome (16px) e o resumo
// (13px) embaixo, fora do quadrado, centrados. A entrada é a barrinha da esquerda; cada saída é a bolinha vazada da
// direita, com o rótulo do ramo na condição, e a saída sem ligação estica a linha curta até o "+". Por cima, no hover,
// os ícones soltos de testar, desativar, duplicar e remover. Desativado fica apagado e riscado, o que falta preencher
// acende o triângulo, as configurações ligadas aparecem em ícones pequenos no pé. Na execução, o anel gira enquanto
// roda e depois a borda fica com 2px no tom do resultado e o visto verde (ou o alerta vermelho) na quina de baixo,
// como lá. No modo Execuções o quadro é só leitura: sem ações e sem "+". Clicar abre a janela do passo (é o editor
// que escuta o clique). Memorizado porque o React Flow redesenha os nós a cada movimento.
function CanvasNodeView({ id, data, selected }: NodeProps<CanvasNodeType>) {
  const { pickNext, remove, testStep, toggleDisabled, duplicate, readOnly } = useEditorActions();
  const spec = nodeCatalog[data.kind];
  const trigger = spec.category === "trigger";
  const title = data.title?.trim() || spec.label;
  const run = data.run;
  const glyph = run && run !== "running" ? runGlyphs[run] : null;
  const outputs = spec.outputs;
  const disabled = data.config.disabled === true;
  const issues = disabled ? [] : nodeIssues(data.kind, data.config);
  const retry = data.config.retryOnFail === true || Number(data.config.retries) > 0;
  const keepsGoing = data.config.onError === "continue" || data.config.continueOnFail === true;
  const note = typeof data.config.notes === "string" ? data.config.notes.trim() : "";

  return (
    <div className={styles.node} data-trigger={trigger || undefined} data-selected={selected || undefined} data-run={run} data-disabled={disabled || undefined}>
      {run === "running" && <span className={styles.runRing} aria-hidden="true" />}
      {trigger && (
        <span className={styles.bolt} aria-hidden="true">
          <LightningIcon weight="fill" />
        </span>
      )}

      {!readOnly && (
      <div className={cx(styles.nodeToolbar, "nodrag nopan")} role="toolbar" aria-label={`Ações de ${title}`}>
        <button type="button" className={styles.toolButton} aria-label={`Testar ${title}`} title="Testar este passo" onClick={() => testStep(id)}>
          <PlayIcon weight="fill" />
        </button>
        <button type="button" className={styles.toolButton} aria-label={disabled ? `Ativar ${title}` : `Desativar ${title}`} title={disabled ? "Ativar (D)" : "Desativar (D)"} aria-pressed={disabled} onClick={() => toggleDisabled(id)}>
          <PowerIcon />
        </button>
        <button type="button" className={styles.toolButton} aria-label={`Duplicar ${title}`} title="Duplicar (Ctrl+D)" onClick={() => duplicate(id)}>
          <CopySimpleIcon />
        </button>
        <button type="button" className={styles.toolButton} aria-label={`Remover ${title}`} title="Remover (Delete)" onClick={() => remove(id)}>
          <TrashIcon />
        </button>
      </div>
      )}

      {!trigger && <Handle type="target" position={Position.Left} className={styles.inputHandle} />}

      <NodeGlyph kind={data.kind} className={styles.nodeGlyph} />
      {isSpecular(data.kind) && <SpecularMark className={styles.nodeMark} />}
      {disabled && <span className={styles.strike} aria-hidden="true" />}

      {issues.length > 0 && !run && (
        <span className={styles.nodeIssue} role="img" aria-label={issues.join(" ")} title={issues.join("\n")}>
          <WarningIcon weight="fill" />
        </span>
      )}

      {(retry || keepsGoing || note) && (
        <span className={styles.nodeSettings} aria-hidden="true">
          {retry && <ArrowsClockwiseIcon />}
          {keepsGoing && <ArrowBendDownRightIcon />}
          {note && <NotePencilIcon />}
        </span>
      )}

      {run === "running" && (
        <span className={styles.nodeSpin}>
          <Spinner size="sm" label="Rodando" />
        </span>
      )}
      {glyph && (
        <span className={styles.nodeStatus} data-run={run} role="img" aria-label={glyph.label}>
          <glyph.icon weight={run === "failed" ? "fill" : "bold"} />
        </span>
      )}

      {outputs.map((output, index) => {
        const top = `${((index + 1) / (outputs.length + 1)) * 100}%`;
        const linked = data.linked?.[output] === true;
        const branch = output === "next" ? null : output;
        return (
          <div key={output} className={styles.outputSlot} style={{ top } as CSSProperties}>
            <Handle type="source" id={output} position={Position.Right} className={styles.outputHandle} />
            {branch && <span className={styles.outputLabel}>{branchLabels[branch]}</span>}
            {!linked && !readOnly && (
              <span className={cx(styles.plusEnd, "nodrag nopan")} data-branch={branch ?? undefined}>
                <span className={styles.plusLine} aria-hidden="true" />
                <button
                  type="button"
                  className={styles.plusButton}
                  aria-label={branch ? `Adicionar passo no ramo ${branchLabels[branch]}` : `Adicionar passo depois de ${title}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    pickNext(id, branch);
                  }}
                >
                  <PlusIcon weight="bold" />
                </button>
              </span>
            )}
          </div>
        );
      })}

      <div className={styles.nodeLabel}>
        <span className={styles.nodeTitle}>{title}</span>
        <span className={styles.nodeSubtitle}>{disabled ? "Desativado" : spec.summary(data.config)}</span>
        {note && data.config.notesInFlow === true && <span className={styles.nodeNote}>{note}</span>}
      </div>
    </div>
  );
}

export const CanvasNode = memo(CanvasNodeView);
