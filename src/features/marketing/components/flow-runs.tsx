"use client";

import { CaretDownIcon, CaretUpIcon, FlaskIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Text } from "@/components/ui/text";
import { flowSteps } from "../flow-catalog";
import type { FlowRun } from "../types";
import { stepIcons } from "./icons";
import styles from "./flow-workspace.module.css";

const statusLabel: Record<FlowRun["status"], string> = { completed: "Chegou ao fim", waiting: "Esperando o contato", stopped: "Parou" };

const momentOf = (iso: string) => format(parseISO(iso), "d MMM, HH:mm:ss", { locale: ptBR });

export type FlowLogsProps = {
  run: FlowRun | null;
  open: boolean;
  onToggle: () => void;
  selected: string | null;
  onSelect: (stepId: string) => void;
};

// O painel de registros no pé do construtor de fluxo, como o da Automação (2026-12-06): recolhido por padrão; aberto,
// a lista dos passos por onde a última conversa do simulador passou (ou a execução escolhida) e, ao lado, o passo
// escolhido com o que aconteceu nele.
export function FlowLogs({ run, open, onToggle, selected, onSelect }: FlowLogsProps) {
  const current = run?.steps.find((step) => step.stepId === selected) ?? run?.steps.at(-1) ?? null;
  return (
    <section className={styles.logs} data-open={open || undefined} aria-label="Registros do fluxo">
      <header className={styles.logsBar}>
        <button type="button" className={styles.logsTitle} aria-expanded={open} onClick={onToggle}>
          Registros
        </button>
        {run && (
          <Text as="span" variant="caption1" tone="tertiary">
            {statusLabel[run.status]} · {momentOf(run.at)}
          </Text>
        )}
        <button type="button" className={styles.logsToggle} aria-label={open ? "Recolher os registros" : "Abrir os registros"} aria-expanded={open} onClick={onToggle}>
          {open ? <CaretDownIcon /> : <CaretUpIcon />}
        </button>
      </header>
      {open &&
        (run && current ? (
          <div className={styles.logsBody}>
            <ol className={styles.logsSteps}>
              {run.steps.map((step, index) => {
                const Glyph = stepIcons[step.kind];
                return (
                  <li key={`${step.stepId}-${index}`}>
                    <button type="button" className={styles.logsStep} aria-current={step === current || undefined} onClick={() => onSelect(step.stepId)}>
                      <Glyph weight="fill" aria-hidden="true" style={{ color: flowSteps[step.kind].hue }} />
                      <span>{step.label}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className={styles.logsDetail}>
              <span className={styles.logsDetailTitle}>{current.label}</span>
              <Text as="p" variant="footnote">
                {current.detail}
              </Text>
            </div>
          </div>
        ) : (
          <div className={styles.logsEmpty}>
            <Text as="p" variant="footnote" tone="secondary">
              Nada para mostrar ainda. Teste o fluxo no simulador para ver por onde a conversa passa.
            </Text>
          </div>
        ))}
    </section>
  );
}

export type FlowRunsListProps = { runs: FlowRun[]; selected: string | null; onSelect: (id: string) => void };

// A lista do modo Execuções do construtor de fluxo, como a da Automação: uma execução por linha, com a filete na cor
// da situação, o momento, a situação, quem conversou e o frasco no teste.
export function FlowRunsList({ runs, selected, onSelect }: FlowRunsListProps) {
  return (
    <aside className={styles.runs} aria-label="Execuções">
      <header className={styles.runsHead}>
        <Text as="h2" variant="callout" weight="semibold">
          Execuções
        </Text>
        <Text as="span" variant="caption1" tone="tertiary">
          As últimas {runs.length}
        </Text>
      </header>
      {runs.length === 0 ? (
        <div className={styles.runsEmpty}>
          <Text as="p" variant="footnote" weight="semibold">
            Ainda não rodou
          </Text>
          <Text as="p" variant="caption1" tone="secondary">
            Teste o fluxo no simulador; cada conversa aparece aqui, com os passos por onde passou.
          </Text>
        </div>
      ) : (
        <ol className={styles.runsList}>
          {runs.map((run) => (
            <li key={run.id}>
              <button type="button" className={styles.run} data-status={run.status} aria-current={run.id === selected || undefined} onClick={() => onSelect(run.id)}>
                <span className={styles.runCopy}>
                  <span className={styles.runMoment}>{momentOf(run.at)}</span>
                  <span className={styles.runStatus}>
                    <span className={styles.runStatusText}>{statusLabel[run.status]}</span>
                    <span className={styles.runWho}>· {run.steps.length} passos · {run.contact || "teste"}</span>
                  </span>
                </span>
                {run.mode === "test" && <FlaskIcon className={styles.runFlask} aria-label="Teste" />}
              </button>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
