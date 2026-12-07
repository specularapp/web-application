"use client";

import { CaretDownIcon, CaretUpIcon, WarningIcon } from "@/components/ui/icon";
import { useState } from "react";
import { Text } from "@/components/ui/text";
import { nodeCatalog } from "../catalog";
import { stepStatuses } from "../labels";
import type { NodeData } from "../preview-data";
import type { AutomationNode, AutomationRun, RunStep } from "../summary";
import { NodeGlyph } from "./canvas-node";
import { RunData, RunDataModes, type RunDataMode } from "./run-data";
import styles from "./logs-panel.module.css";

export type LogsPanelProps = {
  /** A execução mostrada: a última que rodou no editor, ou a escolhida no modo Execuções. */
  run: AutomationRun | null;
  open: boolean;
  onToggle: () => void;
  /** Tira a execução do quadro e do painel, como o "Clear execution" do n8n. Sem ela, o botão some. */
  onClear?: () => void;
  /** Os passos do fluxo atual, para o nome que a pessoa deu a cada um. */
  nodes: AutomationNode[];
  /** O evento de exemplo andado pelo fluxo: a entrada e a saída de cada passo num teste. */
  data: Record<string, NodeData>;
  /** O passo escolhido, que o quadro também pode escolher ao clicar num nó. */
  selected: string | null;
  onSelect: (nodeId: string) => void;
  /** Abre o passo na janela, só para ler: no modo Execuções, como o duplo clique no nó do n8n. */
  onOpen?: (nodeId: string) => void;
};

/** "Feito em 12ms", "Falhou em 1,2s": a situação com o tempo, como o "Success in 388ms" do n8n. */
export function timedLabel(label: string, ms: number | undefined) {
  if (typeof ms !== "number") return label;
  const time = ms >= 1000 ? `${(ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}s` : `${ms}ms`;
  return `${label} em ${time}`;
}

const runTotal = (run: AutomationRun) => {
  const times = run.steps.map((step) => step.ms).filter((ms): ms is number => typeof ms === "number");
  return times.length > 0 ? times.reduce((sum, ms) => sum + ms, 0) : undefined;
};

const runLabel = (run: AutomationRun) => timedLabel(run.status === "ok" ? "Sucesso" : run.status === "failed" ? "Falhou" : "Em espera", runTotal(run));

// O painel de registros do pé do editor, no desenho do "Logs" do n8n (medido na instância da casa em 2026-12-06): a
// barra com o título e a seta de recolher; aberto, à esquerda a lista dos passos que a execução visitou (com a
// situação e o tempo total em cima) e, à direita, o passo escolhido com a situação e o tempo, o alternador Entrada e
// Saída e os dados. Antes de rodar, o aviso de que não há nada ainda. Os dados do passo só aparecem nos testes, que
// rodam com o evento de exemplo; numa execução de verdade o painel mostra o que aconteceu, porque o fluxo não guarda
// os dados do cliente.
export function LogsPanel({ run, open, onToggle, onClear, nodes, data, selected, onSelect, onOpen }: LogsPanelProps) {
  const steps = run?.steps.filter((step) => step.nodeId) ?? [];
  const current = steps.find((step) => step.nodeId === selected) ?? steps.at(-1) ?? null;

  return (
    <section className={styles.panel} data-open={open || undefined} aria-label="Registros da execução">
      <header className={styles.bar}>
        <button type="button" className={styles.barTitle} aria-expanded={open} onClick={onToggle}>
          Registros
        </button>
        {run && onClear && (
          <button type="button" className={styles.barAction} onClick={onClear}>
            Limpar execução
          </button>
        )}
        <button type="button" className={styles.barToggle} aria-label={open ? "Recolher os registros" : "Abrir os registros"} aria-expanded={open} onClick={onToggle}>
          {open ? <CaretDownIcon /> : <CaretUpIcon />}
        </button>
      </header>

      {open &&
        (run && current ? (
          <div className={styles.body}>
            <div className={styles.list}>
              <Text as="p" variant="caption1" tone="secondary" className={styles.total} data-status={run.status}>
                {runLabel(run)}
              </Text>
              <ol className={styles.steps}>
                {steps.map((step, index) => (
                  <li key={`${step.nodeId}-${index}`}>
                    <button type="button" className={styles.step} aria-current={step === current || undefined} onClick={() => onSelect(step.nodeId)}>
                      <NodeGlyph kind={step.kind} className={styles.stepGlyph} />
                      <span className={styles.stepName}>{titleOf(step, nodes)}</span>
                      {step.status === "failed" && <WarningIcon weight="fill" className={styles.stepFailed} aria-label="Falhou" />}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
            <StepData key={current.nodeId} step={current} run={run} data={data} nodes={nodes} onOpen={onOpen} />
          </div>
        ) : (
          <div className={styles.empty}>
            <Text as="p" variant="footnote" tone="secondary">
              Nada para mostrar ainda. Teste o fluxo para ver os registros da execução.
            </Text>
          </div>
        ))}
    </section>
  );
}

const titleOf = (step: RunStep, nodes: AutomationNode[]) => nodes.find((node) => node.id === step.nodeId)?.title?.trim() || step.label || nodeCatalog[step.kind].label;

function StepHead({ step, nodes }: { step: RunStep; nodes: AutomationNode[] }) {
  return (
    <span className={styles.stepHead}>
      <NodeGlyph kind={step.kind} className={styles.stepGlyph} />
      <span className={styles.stepHeadName}>{titleOf(step, nodes)}</span>
      <span className={styles.stepHeadStatus} data-status={step.status}>
        {timedLabel(stepStatuses[step.status].label, step.ms)}
      </span>
    </span>
  );
}

function StepData({ step, run, data, nodes, onOpen }: { step: RunStep; run: AutomationRun; data: Record<string, NodeData>; nodes: AutomationNode[]; onOpen?: (nodeId: string) => void }) {
  const [side, setSide] = useState<"input" | "output">("output");
  const [mode, setMode] = useState<RunDataMode>("table");
  const entry = run.mode === "test" ? data[step.nodeId] : undefined;
  /* O passo que falhou ou foi pulado não entregou nada: a saída fica vazia, como no n8n. */
  const item = side === "input" ? (entry?.inputs[0]?.data ?? null) : step.status === "done" ? (entry?.output ?? null) : null;

  return (
    <div className={styles.data}>
      <div className={styles.dataHead}>
        <StepHead step={step} nodes={nodes} />
        {onOpen && nodes.some((node) => node.id === step.nodeId) && (
          <button type="button" className={styles.openStep} onClick={() => onOpen(step.nodeId)}>
            Abrir passo
          </button>
        )}
        {entry && (
            <span className={styles.sides} role="group" aria-label="Lado do passo">
              <button type="button" className={styles.side} aria-pressed={side === "input"} onClick={() => setSide("input")}>
                Entrada
              </button>
              <button type="button" className={styles.side} aria-pressed={side === "output"} onClick={() => setSide("output")}>
                Saída
              </button>
            </span>
        )}
      </div>
      <div className={styles.dataBody}>
        <div className={styles.dataTitleRow}>
          <span className={styles.dataTitle}>{side === "input" ? "Entrada" : "Saída"}</span>
          {item && <RunDataModes mode={mode} onChange={setMode} label="Visão dos dados" />}
        </div>
        <p className={styles.detail} data-status={step.status}>
          {step.detail}
        </p>
        {item ? (
          <>
            <Text as="p" variant="caption1" tone="tertiary" className={styles.count}>
              1 item · evento de exemplo
            </Text>
            <RunData item={item} mode={mode} label={side === "input" ? "Dados de entrada" : "Dados de saída"} />
          </>
        ) : side === "input" && entry ? (
          <Text as="p" variant="caption1" tone="tertiary">
            O gatilho não recebe dados: ele é o começo do fluxo.
          </Text>
        ) : null}
      </div>
    </div>
  );
}
