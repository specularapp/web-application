"use client";

import { FlaskIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Text } from "@/components/ui/text";
import type { AutomationRun } from "../summary";
import { timedLabel } from "./logs-panel";
import styles from "./executions-list.module.css";

export type ExecutionsListProps = {
  runs: AutomationRun[];
  selected: string | null;
  onSelect: (id: string) => void;
};

const statusLabel = { ok: "Sucesso", failed: "Falhou", waiting: "Em espera" } as const;

const totalOf = (run: AutomationRun) => {
  const times = run.steps.map((step) => step.ms).filter((ms): ms is number => typeof ms === "number");
  return times.length > 0 ? times.reduce((sum, ms) => sum + ms, 0) : undefined;
};

// A lista do modo Execuções, no desenho da coluna de execuções do n8n (medido em 2026-12-06): uma execução por linha,
// com a filete na cor da situação à esquerda, o momento exato em negrito e, embaixo, a situação com o tempo e o que
// disparou. O teste leva o frasco na ponta, como lá. A escolhida fica com o fundo cinza e aparece no quadro ao lado.
export function ExecutionsList({ runs, selected, onSelect }: ExecutionsListProps) {
  return (
    <aside className={styles.list} aria-label="Execuções">
      <header className={styles.head}>
        <Text as="h2" variant="callout" weight="semibold">
          Execuções
        </Text>
        <Text as="span" variant="caption1" tone="tertiary">
          As últimas {runs.length}
        </Text>
      </header>
      {runs.length === 0 ? (
        <div className={styles.empty}>
          <Text as="p" variant="footnote" weight="semibold">
            Ainda não rodou
          </Text>
          <Text as="p" variant="caption1" tone="secondary">
            Teste o fluxo no editor, ou ative a automação e espere o primeiro evento.
          </Text>
        </div>
      ) : (
        <ol className={styles.runs}>
          {runs.map((run) => (
            <li key={run.id}>
              <button type="button" className={styles.run} data-status={run.status} aria-current={run.id === selected || undefined} onClick={() => onSelect(run.id)}>
                <span className={styles.copy}>
                  <span className={styles.moment}>{format(parseISO(run.at), "d MMM, HH:mm:ss", { locale: ptBR })}</span>
                  <span className={styles.status}>
                    <span className={styles.statusText}>{timedLabel(statusLabel[run.status], totalOf(run))}</span>
                    <span className={styles.trigger}>· {run.trigger}</span>
                  </span>
                </span>
                {run.mode === "test" && <FlaskIcon className={styles.flask} aria-label="Teste" />}
              </button>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
