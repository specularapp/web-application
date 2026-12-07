"use client";

import { ArrowRightIcon, CheckCircleIcon, CopySimpleIcon, FlaskIcon, MagnifyingGlassIcon, PowerIcon, WarningIcon, XIcon } from "@/components/ui/icon";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { isSpecular, nodeCatalog, nodeIssues, nodeTitle, settingsFields } from "../catalog";
import { fieldCount, type FlowItem, type NodeData } from "../preview-data";
import { automationLimits } from "../schemas";
import type { AutomationEdge, AutomationNode, NodeConfig, RunStepStatus } from "../summary";
import { NodeGlyph } from "./canvas-node";
import { SpecularMark } from "./specular-mark";
import { NodeFields } from "./node-fields";
import { RunData, RunDataModes, type RunDataMode } from "./run-data";
import styles from "./automation-editor.module.css";

export type NodeDetailsProps = {
  node: AutomationNode | null;
  nodes: AutomationNode[];
  edges: AutomationEdge[];
  data: Record<string, NodeData>;
  /** O que este passo fez da última vez que rodou nesta tela: o teste dele, o do fluxo ou, só leitura, a execução. */
  result: StepRun | null;
  /** Os passos que já rodaram nesta tela: a entrada aparece quando o passo anterior rodou, como no n8n. */
  ran: ReadonlySet<string>;
  testingStep: boolean;
  /** Testa o fluxo inteiro, para o "Testar passos anteriores" da entrada vazia. */
  onRunPrevious: () => void;
  testing: boolean;
  preview: (text: string) => string;
  onClose: () => void;
  onNavigate: (id: string) => void;
  onConfigure: (id: string, patch: NodeConfig) => void;
  onRename: (id: string, title: string) => void;
  onToggleDisabled: (id: string) => void;
  onTestStep: () => void;
  /** A janela aberta do modo Execuções: só para ler, com o que a execução registrou no passo. */
  readOnly?: boolean;
  /** Mostra os dados de exemplo nas laterais: no editor e nas execuções de teste; numa execução real, não. */
  showData?: boolean;
};

type Pane = "input" | "params" | "output";

/** O que um passo fez ao rodar: a situação, o que aconteceu e o tempo. */
export type StepRun = { status: RunStepStatus; detail: string; ms?: number };

const branchLabels = { yes: "Sim", no: "Não" } as const;

/* A busca nos dados: fica o campo cujo nome ou valor tem o texto, e o grupo que tem algum campo assim. */
function filterItem(item: FlowItem, term: string): FlowItem {
  const key = term.trim().toLocaleLowerCase("pt-BR");
  if (!key) return item;
  const result: FlowItem = {};
  for (const [name, value] of Object.entries(item)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const inner = name.toLocaleLowerCase("pt-BR").includes(key) ? (value as FlowItem) : filterItem(value as FlowItem, term);
      if (Object.keys(inner).length > 0) result[name] = inner;
    } else if (name.toLocaleLowerCase("pt-BR").includes(key) || String(value).toLocaleLowerCase("pt-BR").includes(key)) {
      result[name] = value;
    }
  }
  return result;
}

// A janela do passo no desenho da NDV do n8n, conferida ao vivo na instância da casa em 2026-12-06 (a pedido: "quero
// algo muito fiel mesmo, praticamente idêntico"). Quase a tela toda, a 24px da borda. No alto, a barra fina com o
// glifo, o nome editável e o fechar. Três colunas coladas: a **Entrada** no cinza, com o título em caixa alta espaçada,
// a lupa e o segmentado Esquema, Tabela e JSON, o passo de onde vem e os dados de exemplo; no meio, branca, as abas
// Parâmetros e Configurações sublinhadas no acento com o "Testar passo" na ponta, os avisos e os campos; à direita a
// **Saída**, no mesmo cinza, com o resultado do teste do passo e os dados que ele entrega. Nas bordas da janela, os
// botões flutuantes com o glifo do passo anterior (à esquerda) e do seguinte (à direita), que levam até eles, como lá.
// Abaixo de 64rem as três colunas viram abas.
export function NodeDetails(props: NodeDetailsProps) {
  const { node, onClose } = props;
  return (
    <Dialog open={node !== null} onClose={onClose} label={node ? nodeTitle(node) : "Passo"} size="xl" surface="solid" focusOnOpen={false} className={styles.ndv}>
      {node && <DetailsBody key={node.id} {...props} node={node} />}
    </Dialog>
  );
}

function DetailsBody(props: NodeDetailsProps & { node: AutomationNode }) {
  const { node, nodes, edges, data, result, ran, testingStep, testing, preview, onClose, onNavigate, onConfigure, onRename, onToggleDisabled, onTestStep, onRunPrevious, readOnly = false, showData = true } = props;
  const { toast } = useToast();
  const spec = nodeCatalog[node.kind];
  const [tab, setTab] = useState<"params" | "settings">("params");
  const [pane, setPane] = useState<Pane>("params");
  const [inputIndex, setInputIndex] = useState(0);

  const byId = new Map(nodes.map((entry) => [entry.id, entry]));
  const parents = edges
    .filter((edge) => edge.to === node.id)
    .map((edge) => ({ edge, node: byId.get(edge.from) }))
    .filter((entry): entry is { edge: AutomationEdge; node: AutomationNode } => Boolean(entry.node));
  const children = edges
    .filter((edge) => edge.from === node.id)
    .map((edge) => ({ edge, node: byId.get(edge.to) }))
    .filter((entry): entry is { edge: AutomationEdge; node: AutomationNode } => Boolean(entry.node));
  const entry = showData ? data[node.id] : undefined;
  /* Como no n8n: a entrada só aparece depois que o passo anterior rodou, e a saída só depois que este rodou e deu
     certo. Um passo que acabou de nascer não tem saída. */
  const parentRan = parents.some(({ node: parent }) => ran.has(parent.id)) || ran.has(node.id);
  const inputs = parentRan ? (entry?.inputs ?? []) : [];
  const input = inputs[Math.min(inputIndex, inputs.length - 1)] ?? null;
  const output = result?.status === "done" ? (entry?.output ?? null) : null;
  const trigger = spec.category === "trigger";
  const disabled = node.config.disabled === true;
  const issues = disabled ? [] : nodeIssues(node.kind, node.config);
  const token = String(node.config.token ?? "");
  const webhookUrl = token && typeof window !== "undefined" ? `${window.location.origin}/api/automacoes/gancho/${token}` : "";
  const curl = `curl -X POST ${webhookUrl} -H "Content-Type: application/json" -d '{"evento":"teste"}'`;

  const copy = async (text: string, title: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title,
        description: text.length > 80 ? `${text.slice(0, 80)}…` : text,
        tone: "success",
        feedback: false,
      });
    } catch {
      toast({
        title: "Não deu para copiar",
        description: text,
        tone: "warning",
      });
    }
  };

  return (
    <div className={styles.ndvShell}>
      {/* Os passos vizinhos nas bordas da janela, como os botões flutuantes da NDV do n8n. */}
      {parents.length > 0 && (
        <div className={styles.ndvFloat} data-side="start">
          {parents.map(({ edge, node: parent }) => (
            <button
              key={edge.id}
              type="button"
              className={styles.ndvFloatButton}
              title={`Abrir ${nodeTitle(parent)} (passo anterior)`}
              aria-label={`Abrir o passo anterior, ${nodeTitle(parent)}`}
              onClick={() => onNavigate(parent.id)}
            >
              <NodeGlyph kind={parent.kind} className={styles.ndvFloatGlyph} />
            </button>
          ))}
        </div>
      )}
      {children.length > 0 && (
        <div className={styles.ndvFloat} data-side="end">
          {children.map(({ edge, node: child }) => (
            <button
              key={edge.id}
              type="button"
              className={styles.ndvFloatButton}
              title={`Abrir ${nodeTitle(child)} (passo seguinte)`}
              aria-label={`Abrir o passo seguinte, ${nodeTitle(child)}`}
              onClick={() => onNavigate(child.id)}
            >
              <NodeGlyph kind={child.kind} className={styles.ndvFloatGlyph} />
              {edge.branch && <span className={styles.ndvFloatBranch}>{branchLabels[edge.branch]}</span>}
            </button>
          ))}
        </div>
      )}

      <div className={styles.ndvRoot}>
        <header className={styles.ndvBar}>
          <span className={styles.ndvBarIcon}>
            <NodeGlyph kind={node.kind} className={styles.ndvBarGlyph} />
            {isSpecular(node.kind) && <SpecularMark small className={styles.creatorMark} />}
          </span>
          <input
            className={styles.ndvTitleInput}
            type="text"
            value={node.title ?? ""}
            placeholder={spec.label}
            maxLength={automationLimits.title}
            aria-label="Nome do passo"
            readOnly={readOnly}
            onChange={(event) => onRename(node.id, event.target.value)}
          />
          {readOnly && (
            <Badge size="sm" tone="neutral">
              Execução, só leitura
            </Badge>
          )}
          <div className={styles.ndvPaneSwitch} role="group" aria-label="Parte da janela">
            {(["input", "params", "output"] as const).map((id) => (
              <button key={id} type="button" className={styles.mode} aria-pressed={pane === id} onClick={() => setPane(id)}>
                {id === "input" ? "Entrada" : id === "params" ? "Passo" : "Saída"}
              </button>
            ))}
          </div>
          <IconButton label="Fechar (Esc)" variant="ghost" size="sm" className={styles.ndvClose} onClick={onClose}>
            <XIcon />
          </IconButton>
        </header>

        <ResizablePanels pane={pane}>
          {/* Entrada: o que o passo anterior entrega. */}
          <DataSide
            pane="input"
            title="Entrada"
            item={input?.data ?? null}
            source={
              parents.length > 0 ? (
                <div className={styles.ndvLinks}>
                  {parents.map(({ edge, node: parent }, index) => (
                    <button
                      key={edge.id}
                      type="button"
                      className={styles.ndvLink}
                      aria-pressed={parents.length > 1 ? index === inputIndex : undefined}
                      onClick={() => (parents.length > 1 && index !== inputIndex ? setInputIndex(index) : onNavigate(parent.id))}
                      title={`Abrir ${nodeTitle(parent)}`}
                    >
                      <NodeGlyph kind={parent.kind} className={styles.ndvLinkGlyph} />
                      <span>{nodeTitle(parent)}</span>
                      {edge.branch && <Badge size="sm">{branchLabels[edge.branch]}</Badge>}
                    </button>
                  ))}
                </div>
              ) : null
            }
            empty={
              trigger ? (
                <SideEmpty title="O gatilho não recebe dados" text="Ele é o começo do fluxo: o que ele entrega aparece na saída, à direita." />
              ) : parents.length === 0 ? (
                <SideEmpty title="Sem dados de entrada" text="Ligue a saída de outro passo a este, no quadro, para ver aqui o que ele recebe." />
              ) : !showData ? (
                <SideEmpty title="Sem dados de entrada" text="Uma execução de verdade não guarda os dados do cliente: só o que aconteceu em cada passo." />
              ) : readOnly ? (
                <SideEmpty title="Sem dados de entrada" text="A execução não chegou até este passo." />
              ) : (
                <SideEmpty
                  title="Sem dados de entrada"
                  action={
                    <Button size="sm" radius="md" iconStart={<FlaskIcon />} loading={testing} className={styles.runButtonSmall} onClick={onRunPrevious}>
                      Testar passos anteriores
                    </Button>
                  }
                  text="para ver o que chega a este passo."
                />
              )
            }
            hint="arraste um campo até um parâmetro"
          />

          {/* O passo: as abas, o teste, os avisos e os campos. */}
          <section className={styles.ndvMain} data-pane="params" aria-label="Passo">
            <div className={styles.ndvTabsRow}>
              <div className={styles.ndvTabs} role="tablist" aria-label="Seções do passo">
                <button type="button" role="tab" className={styles.ndvTab} aria-selected={tab === "params"} onClick={() => setTab("params")}>
                  Parâmetros
                  {issues.length > 0 && <span className={styles.ndvTabDot} aria-label={`${issues.length} pendências`} />}
                </button>
                <button type="button" role="tab" className={styles.ndvTab} aria-selected={tab === "settings"} onClick={() => setTab("settings")}>
                  Configurações
                </button>
              </div>
              {!readOnly && (
                <Button size="sm" radius="md" iconStart={<FlaskIcon />} loading={testingStep} disabled={disabled} className={styles.runButtonSmall} onClick={onTestStep}>
                  {testingStep ? "Testando" : "Testar passo"}
                </Button>
              )}
            </div>

            <fieldset className={styles.ndvMainBody} role="tabpanel" disabled={readOnly}>
              {disabled && !readOnly && (
                <div className={styles.ndvNotice}>
                  <PowerIcon aria-hidden="true" />
                  <Text as="p" variant="footnote">
                    Este passo está desativado: o fluxo passa direto por ele, sem fazer nada.
                  </Text>
                  <Button variant="outline" size="sm" radius="md" onClick={() => onToggleDisabled(node.id)}>
                    Ativar
                  </Button>
                </div>
              )}

              {tab === "params" && spec.retired && (
                <div className={styles.ndvNotice}>
                  <WarningIcon aria-hidden="true" />
                  <Text as="p" variant="footnote">
                    Este passo é de conversa, que agora mora em Marketing, Fluxos. Ele segue funcionando nesta automação, mas não aparece mais para escolher.
                  </Text>
                </div>
              )}

              {tab === "params" && spec.soon && (
                <div className={styles.ndvNotice}>
                  <WarningIcon aria-hidden="true" />
                  <Text as="p" variant="footnote">
                    Este gatilho é um exemplo: o módulo ainda não o dispara sozinho. Monte e teste o fluxo pelo Testar fluxo; ele passa a rodar quando o módulo começar a disparar o evento.
                  </Text>
                </div>
              )}

              {tab === "params" && issues.length > 0 && (
                <div className={styles.ndvIssues} role="status">
                  <WarningIcon weight="fill" aria-hidden="true" />
                  <div>
                    <Text as="p" variant="footnote" weight="semibold">
                      Falta para este passo rodar
                    </Text>
                    <ul>
                      {issues.map((issue) => (
                        <li key={issue}>
                          <Text as="span" variant="caption1">
                            {issue}
                          </Text>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {tab === "params" && node.kind === "trigger.webhook" && (
                <div className={styles.ndvWebhook}>
                  <Text as="span" variant="caption1" weight="semibold" tone="secondary">
                    Endereço do webhook
                  </Text>
                  {webhookUrl ? (
                    <>
                      <div className={styles.ndvWebhookRow}>
                        <code>{webhookUrl}</code>
                        <IconButton label="Copiar o endereço" variant="ghost" size="sm" onClick={() => void copy(webhookUrl, "Endereço copiado")}>
                          <CopySimpleIcon />
                        </IconButton>
                      </div>
                      <div className={styles.ndvWebhookRow}>
                        <code>{curl}</code>
                        <IconButton label="Copiar o exemplo" variant="ghost" size="sm" onClick={() => void copy(curl, "Exemplo copiado")}>
                          <CopySimpleIcon />
                        </IconButton>
                      </div>
                      <Text variant="caption1" tone="tertiary">
                        Só roda com a automação ativa. Responde 202 na hora, e o fluxo roda logo depois.
                      </Text>
                    </>
                  ) : (
                    <Text variant="caption1" tone="tertiary">
                      O endereço aparece aqui assim que o fluxo salvar, em um instante.
                    </Text>
                  )}
                </div>
              )}

              {tab === "params" ? (
                spec.fields.filter((field) => field.key !== "token").length === 0 ? (
                  <Text variant="footnote" tone="secondary">
                    Este passo não tem o que configurar: ele dispara sozinho quando o evento acontece.
                  </Text>
                ) : (
                  <NodeFields
                    spec={spec}
                    config={node.config}
                    fields={spec.fields.filter((field) => field.key !== "token")}
                    onChange={(patch) => onConfigure(node.id, patch)}
                    preview={preview}
                    className={styles.ndvFields}
                  />
                )
              ) : (
                <NodeFields spec={spec} config={node.config} onChange={(patch) => onConfigure(node.id, patch)} fields={settingsFields} className={styles.ndvFields} />
              )}
            </fieldset>
          </section>

          {/* Saída: o resultado do teste e o que este passo entrega ao seguinte. */}
          <DataSide
            pane="output"
            title="Saída"
            status={result?.status}
            ms={result?.ms}
            item={output}
            note={result?.status === "done" ? result.detail : undefined}
            result={result && result.status !== "done" ? <StepProblem title={nodeTitle(node)} run={result} /> : null}
            empty={
              readOnly ? (
                <SideEmpty title="Sem dados de saída" text="A execução não passou por este passo." />
              ) : (
                <SideEmpty
                  title="Sem dados de saída"
                  action={
                    <Button size="sm" radius="md" iconStart={<FlaskIcon />} loading={testingStep} disabled={disabled} className={styles.runButtonSmall} onClick={onTestStep}>
                      Testar passo
                    </Button>
                  }
                  text="para ver o que este passo entrega."
                />
              )
            }
            hint={children.length === 0 ? "nenhum passo depois deste" : undefined}
          />
        </ResizablePanels>
      </div>
    </div>
  );
}

/** O meio da janela: começa fluido (um terço, entre 22rem e 36rem) e a pessoa ajusta arrastando as bordas dele. */
const MAIN_MIN = 320;
const SIDE_MIN = 200;

/* As três colunas com o meio redimensionável, como a NDV do n8n: as bordas do meio arrastam (as duas abrem e fecham
   juntas, para o meio seguir centrado), e as setas fazem o mesmo pelo teclado. As laterais nunca ficam abaixo de
   200px. Sem mexer, o meio é fluido e acompanha a largura da janela. */
function ResizablePanels({ pane, children }: { pane: Pane; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  const drag = useRef<{ x: number; start: number; side: 1 | -1 } | null>(null);

  const clamp = useCallback((next: number) => {
    const total = ref.current?.getBoundingClientRect().width ?? 1200;
    return Math.round(Math.min(Math.max(MAIN_MIN, next), Math.max(MAIN_MIN, total - SIDE_MIN * 2)));
  }, []);

  /* A janela mudou de tamanho: o meio escolhido volta para dentro do que cabe. */
  useEffect(() => {
    const onResize = () => setWidth((current) => (current === null ? null : clamp(current)));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [clamp]);

  const current = () => ref.current?.querySelector<HTMLElement>("[data-pane='params']")?.getBoundingClientRect().width ?? MAIN_MIN;

  const onDown = (side: 1 | -1) => (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, start: current(), side };
  };
  const onMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!drag.current) return;
    setWidth(clamp(drag.current.start + (event.clientX - drag.current.x) * 2 * drag.current.side));
  };
  const onUp = () => {
    drag.current = null;
  };
  const onKey = (side: 1 | -1) => (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 64 : 16;
    if (event.key === "ArrowRight") setWidth(clamp(current() + step * 2 * side));
    else if (event.key === "ArrowLeft") setWidth(clamp(current() - step * 2 * side));
    else if (event.key === "Home") setWidth(null);
    else return;
    event.preventDefault();
  };

  return (
    <div
      ref={ref}
      className={styles.ndvPanels}
      data-pane={pane}
      style={
        width === null
          ? undefined
          : {
              gridTemplateColumns: `minmax(${SIDE_MIN}px, 1fr) ${width}px minmax(${SIDE_MIN}px, 1fr)`,
            }
      }
    >
      {children}
      {([-1, 1] as const).map((side) => (
        <button
          key={side}
          type="button"
          aria-label={`Largura do meio, pela borda ${side === -1 ? "esquerda" : "direita"}: arraste ou use as setas; duplo clique volta ao padrão`}
          className={styles.ndvResize}
          data-side={side === -1 ? "start" : "end"}
          onPointerDown={onDown(side)}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onDoubleClick={() => setWidth(null)}
          onKeyDown={onKey(side)}
        />
      ))}
    </div>
  );
}

type DataSideProps = {
  pane: "input" | "output";
  title: string;
  item: FlowItem | null;
  /** O resultado do teste do passo, na saída: o visto verde (ou o alerta) e o tempo no título. */
  status?: RunStepStatus;
  ms?: number;
  /** O que o passo fez, numa linha embaixo da contagem. */
  note?: string;
  /** O quadro do passo que falhou, foi pulado ou ficou em espera, no lugar dos dados. */
  result?: ReactNode;
  /** De onde os dados vêm, na entrada. */
  source?: ReactNode;
  empty: ReactNode;
  hint?: string;
};

/* Um lado da janela no desenho do n8n: o título em caixa alta espaçada, a lupa que abre a busca e o segmentado das
   visões; embaixo, a contagem e os dados. */
function DataSide({ pane, title, item, status, ms, note, result, source, empty, hint }: DataSideProps) {
  /* Como no n8n: a entrada abre no esquema, para arrastar campos; a saída, na tabela. */
  const [mode, setMode] = useState<RunDataMode>(pane === "output" ? "table" : "schema");
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState("");
  return (
    <section className={styles.ndvSide} data-pane={pane} aria-label={title}>
      <header className={styles.ndvSideHead}>
        <span className={styles.ndvSideTitle}>
          {title}
          {status === "done" && <CheckCircleIcon weight="fill" className={styles.ndvSideOk} aria-label="Rodou" />}
          {status === "failed" && <WarningIcon weight="fill" className={styles.ndvSideFail} aria-label="Falhou" />}
          {status && typeof ms === "number" && <span className={styles.ndvSideMs}>{ms >= 1000 ? `${(ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}s` : `${ms}ms`}</span>}
        </span>
        {item && (
          <span className={styles.ndvSideTools}>
            <IconButton label={`Buscar na ${title.toLowerCase()}`} variant="ghost" size="sm" aria-expanded={searching} onClick={() => setSearching(true)}>
              <MagnifyingGlassIcon />
            </IconButton>
            <RunDataModes mode={mode} onChange={setMode} label={`Visão de ${title.toLowerCase()}`} />
          </span>
        )}
        {item && searching && (
          <SearchPop
            title={title}
            value={search}
            found={search.trim() ? fieldCount(filterItem(item, search)) : null}
            onChange={setSearch}
            onClose={() => {
              setSearch("");
              setSearching(false);
            }}
          />
        )}
      </header>
      <div className={styles.ndvSideBody}>
        {item && source}
        {item ? (
          <>
            <Text variant="caption1" tone="tertiary" className={styles.ndvCount}>
              1 item{hint ? ` · ${hint}` : ""}
            </Text>
            {note && <p className={styles.ndvNote}>{note}</p>}
            <RunData item={filterItem(item, search)} mode={mode} label={`Dados de ${title.toLowerCase()}`} />
          </>
        ) : (
          (result ?? empty)
        )}
      </div>
    </section>
  );
}

/* A busca de um lado só, numa janelinha que abre por cima do cabeçalho daquele lado: o campo com o foco, quantos
   campos acharam e fechar (Esc também fecha e limpa). Filtra só a entrada ou só a saída. */
function SearchPop({ title, value, found, onChange, onClose }: { title: string; value: string; found: number | null; onChange: (value: string) => void; onClose: () => void }) {
  const focusOnMount = useCallback((element: HTMLInputElement | null) => element?.focus(), []);
  return (
    <div className={styles.ndvSearchPop} role="search" aria-label={`Buscar na ${title.toLowerCase()}`}>
      <Input
        ref={focusOnMount}
        type="search"
        size="sm"
        value={value}
        placeholder={`Buscar na ${title.toLowerCase()}…`}
        aria-label={`Buscar na ${title.toLowerCase()}`}
        iconStart={<MagnifyingGlassIcon />}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
        }}
      />
      {found !== null && (
        <Text as="span" variant="caption1" tone="tertiary" numeric className={styles.ndvSearchCount}>
          {found === 1 ? "1 campo" : `${found} campos`}
        </Text>
      )}
      <IconButton label="Fechar a busca" variant="ghost" size="sm" onClick={onClose}>
        <XIcon />
      </IconButton>
    </div>
  );
}

/* O passo que não deu certo, no lugar dos dados da saída, como o quadro de erro do n8n: falhou em vermelho, pulado ou
   em espera em neutro, com o nome do passo e o que aconteceu. */
function StepProblem({ title, run }: { title: string; run: StepRun }) {
  const heading = run.status === "failed" ? `Problema em "${title}"` : run.status === "waiting" ? "O fluxo ficou em espera aqui" : "O passo foi pulado";
  return (
    <div className={styles.ndvProblem} data-status={run.status} role={run.status === "failed" ? "alert" : "status"}>
      <span className={styles.ndvProblemHead}>
        {run.status === "failed" ? <WarningIcon weight="fill" aria-hidden="true" /> : <ArrowRightIcon aria-hidden="true" />}
        {heading}
      </span>
      <p>{run.detail}</p>
    </div>
  );
}

function SideEmpty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className={styles.ndvEmpty}>
      <ArrowRightIcon aria-hidden="true" className={styles.ndvEmptyIcon} />
      <Text variant="callout" weight="semibold">
        {title}
      </Text>
      {action}
      <Text variant="caption1" tone="secondary">
        {text}
      </Text>
    </div>
  );
}
