"use client";

import { CopyIcon, EnvelopeSimpleIcon, TrashIcon, XIcon } from "@/components/ui/icon";
import type { CSSProperties, DragEvent } from "react";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Dialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Text } from "@/components/ui/text";
import { flowChannels, flowSteps, flowVariables } from "../flow-catalog";
import type { FlowEdge, FlowStep } from "../types";
import { FlowStepPanel } from "./flow-step-panel";
import { stepIcons } from "./icons";
import styles from "./flow-workspace.module.css";

/* O contato de exemplo do simulador, para a coluna Contato e a prévia da mensagem. */
const sampleContact: Record<string, string> = {
  primeiro_nome: "Camila",
  empresa: "Estúdio Aurora",
  servico: "Site institucional",
  link_portfolio: "estudiolinha.com.br/portfolio",
  link_agenda: "estudiolinha.com.br/agenda",
};

const channelLogos = { instagram: "networks/instagram", whatsapp: "networks/whatsapp" } as const;

const fill = (text: string, values: Record<string, string>) => text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? `{{${key}}}`);

export type FlowStepDialogProps = {
  step: FlowStep | null;
  steps: FlowStep[];
  edges: FlowEdge[];
  flows: { id: string; name: string }[];
  onChange: (step: FlowStep) => void;
  onClose: () => void;
  onNavigate: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
};

/** O glifo do passo: a logo real do canal na mensagem, ou o glifo do tipo no tom dele. */
function StepGlyph({ step, className }: { step: FlowStep; className?: string }) {
  if (step.data.kind === "message") {
    const channel = step.data.message.channel;
    return channel === "email" ? <EnvelopeSimpleIcon weight="fill" className={className} style={{ color: flowChannels.email.hue }} /> : <BrandIcon name={channelLogos[channel]} color className={className} />;
  }
  const Glyph = stepIcons[step.data.kind];
  return <Glyph weight="fill" className={className} style={{ color: flowSteps[step.data.kind].hue } as CSSProperties} />;
}

/** Os campos que o contato já tem quando chega a este passo: os do contato e os que as perguntas antes dele guardaram. */
function fieldsBefore(stepId: string, steps: FlowStep[], edges: FlowEdge[]) {
  const seen = new Set<string>();
  const queue = edges.filter((edge) => edge.to === stepId).map((edge) => edge.from);
  const saved: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift() as string;
    if (seen.has(id)) continue;
    seen.add(id);
    const step = steps.find((entry) => entry.id === id);
    if (step?.data.kind === "input" && step.data.saveAs) saved.push(step.data.saveAs);
    edges.filter((edge) => edge.to === id).forEach((edge) => queue.push(edge.from));
  }
  return [...new Set(saved)];
}

// A janela do passo do construtor de fluxo, no desenho da janela do passo da Automação (2026-12-06, a pedido: "dentro
// do fluxo, deixe igual temos na automação, a única coisa que não muda é o estilo do card"). Quase a tela toda, a
// barra fina com o glifo (a logo real na mensagem), o nome, duplicar, excluir e fechar; três colunas coladas: o
// **Contato** (os campos que ele já tem neste ponto, que se arrastam para o texto como `{{campo}}`), o **passo** no
// meio (os mesmos campos do painel de antes) e a **Prévia** do que o contato recebe, com o exemplo. Nas bordas, os
// passos vizinhos em botões flutuantes, que levam até eles.
export function FlowStepDialog(props: FlowStepDialogProps) {
  const { step, onClose } = props;
  return (
    <Dialog open={step !== null} onClose={onClose} label={step ? step.title || flowSteps[step.data.kind].label : "Passo"} size="xl" surface="solid" focusOnOpen={false} className={styles.ndv}>
      {step && <Body key={step.id} {...props} step={step} />}
    </Dialog>
  );
}

function Body({ step, steps, edges, flows, onChange, onClose, onNavigate, onDuplicate, onDelete }: FlowStepDialogProps & { step: FlowStep }) {
  const byId = new Map(steps.map((entry) => [entry.id, entry]));
  const parents = edges.filter((edge) => edge.to === step.id).map((edge) => byId.get(edge.from)).filter((entry): entry is FlowStep => Boolean(entry));
  const children = edges.filter((edge) => edge.from === step.id).map((edge) => byId.get(edge.to)).filter((entry): entry is FlowStep => Boolean(entry));
  const saved = fieldsBefore(step.id, steps, edges);
  const values: Record<string, string> = { ...sampleContact, ...Object.fromEntries(saved.map((key) => [key, `(resposta em ${key})`])) };
  const title = step.data.kind === "trigger" ? "Quando o fluxo começa" : step.title || flowSteps[step.data.kind].label;

  const drag = (event: DragEvent<HTMLButtonElement>, key: string) => {
    event.dataTransfer.setData("text/plain", `{{${key}}}`);
    event.dataTransfer.effectAllowed = "copy";
  };

  return (
    <div className={styles.ndvShell}>
      {parents.length > 0 && (
        <div className={styles.ndvFloat} data-side="start">
          {[...new Map(parents.map((entry) => [entry.id, entry])).values()].map((parent) => (
            <button key={parent.id} type="button" className={styles.ndvFloatButton} title={`Abrir ${parent.title || flowSteps[parent.data.kind].label} (passo anterior)`} aria-label={`Abrir o passo anterior, ${parent.title || flowSteps[parent.data.kind].label}`} onClick={() => onNavigate(parent.id)}>
              <StepGlyph step={parent} className={styles.ndvFloatGlyph} />
            </button>
          ))}
        </div>
      )}
      {children.length > 0 && (
        <div className={styles.ndvFloat} data-side="end">
          {[...new Map(children.map((entry) => [entry.id, entry])).values()].map((child) => (
            <button key={child.id} type="button" className={styles.ndvFloatButton} title={`Abrir ${child.title || flowSteps[child.data.kind].label} (passo seguinte)`} aria-label={`Abrir o passo seguinte, ${child.title || flowSteps[child.data.kind].label}`} onClick={() => onNavigate(child.id)}>
              <StepGlyph step={child} className={styles.ndvFloatGlyph} />
            </button>
          ))}
        </div>
      )}

      <div className={styles.ndvRoot}>
        <header className={styles.ndvBar}>
          <StepGlyph step={step} className={styles.ndvBarGlyph} />
          <Text as="h2" variant="subheadline" weight="medium" truncate className={styles.ndvTitle}>
            {title}
          </Text>
          {step.data.kind !== "trigger" && (
            <>
              <IconButton label="Duplicar o passo" variant="ghost" size="sm" onClick={() => onDuplicate(step.id)}>
                <CopyIcon />
              </IconButton>
              <IconButton label="Excluir o passo" variant="ghost" size="sm" onClick={() => onDelete(step.id)}>
                <TrashIcon />
              </IconButton>
            </>
          )}
          <IconButton label="Fechar (Esc)" variant="ghost" size="sm" onClick={onClose}>
            <XIcon />
          </IconButton>
        </header>

        <div className={styles.ndvPanels}>
          <section className={styles.ndvSide} aria-label="Contato">
            <header className={styles.ndvSideHead}>
              <span className={styles.ndvSideTitle}>Contato</span>
            </header>
            <div className={styles.ndvSideBody}>
              <Text as="p" variant="caption1" tone="tertiary" className={styles.ndvCount}>
                O que o contato já tem neste ponto · arraste um campo até o texto
              </Text>
              <ul className={styles.fields}>
                {flowVariables.map((variable) => (
                  <li key={variable.key}>
                    <button type="button" className={styles.field} draggable onDragStart={(event) => drag(event, variable.key)} title={`Arraste para usar {{${variable.key}}}`}>
                      <span className={styles.fieldKey}>{variable.key}</span>
                      <span className={styles.fieldValue}>{sampleContact[variable.key]}</span>
                    </button>
                  </li>
                ))}
                {saved.map((key) => (
                  <li key={key}>
                    <button type="button" className={styles.field} draggable onDragStart={(event) => drag(event, key)} title={`Arraste para usar {{${key}}}`}>
                      <span className={styles.fieldKey}>{key}</span>
                      <span className={styles.fieldValue}>resposta guardada antes</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className={styles.ndvMain} aria-label="Passo">
            <FlowStepPanel bare step={step} flows={flows} onChange={onChange} onDuplicate={() => onDuplicate(step.id)} onDelete={() => onDelete(step.id)} />
          </section>

          <section className={styles.ndvSide} aria-label="Prévia">
            <header className={styles.ndvSideHead}>
              <span className={styles.ndvSideTitle}>Prévia</span>
            </header>
            <div className={styles.ndvSideBody}>
              <StepPreview step={step} values={values} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/* O que o contato recebe neste passo, com o exemplo: os balões e os botões da mensagem, a pergunta, o e-mail; os
   passos que não falam com o contato dizem o que fazem. */
function StepPreview({ step, values }: { step: FlowStep; values: Record<string, string> }) {
  const { data } = step;
  if (data.kind === "message") {
    const texts = data.message.texts.filter((text) => text.trim());
    return (
      <div className={styles.phone} data-channel={data.message.channel}>
        {data.message.channel === "email" && data.message.subject && <p className={styles.subject}>{fill(data.message.subject, values)}</p>}
        {texts.length === 0 ? <p className={styles.previewIdle}>Escreva o primeiro balão para ver a prévia.</p> : texts.map((text, index) => <p key={index} className={styles.bubble}>{fill(text, values)}</p>)}
        {data.message.buttons.length > 0 && (
          <div className={styles.previewButtons}>
            {data.message.buttons.map((button) => (
              <span key={button.id} className={styles.previewButton}>
                {button.label || "Botão sem nome"}
              </span>
            ))}
          </div>
        )}
        {data.message.waitReply && <p className={styles.previewIdle}>Espera o contato responder</p>}
      </div>
    );
  }
  if (data.kind === "input") {
    return (
      <div className={styles.phone}>
        <p className={styles.bubble}>{fill(data.question || "Escreva a pergunta.", values)}</p>
        <p className={styles.previewIdle}>A resposta fica guardada em {data.saveAs || "um campo"}</p>
      </div>
    );
  }
  return (
    <div className={styles.previewNote}>
      <Text as="p" variant="footnote" weight="semibold">
        {flowSteps[data.kind].label}
      </Text>
      <Text as="p" variant="caption1" tone="secondary">
        Este passo não manda mensagem ao contato: {flowSteps[data.kind].description.charAt(0).toLowerCase()}
        {flowSteps[data.kind].description.slice(1)}
      </Text>
    </div>
  );
}
