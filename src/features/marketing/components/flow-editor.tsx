"use client";

import "@xyflow/react/dist/style.css";
import { ArrowLeftIcon, CornersOutIcon, FlaskIcon, MagnifyingGlassIcon, MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon, PlusIcon, RocketLaunchIcon, TreeStructureIcon } from "@/components/ui/icon";
import { applyEdgeChanges, applyNodeChanges, Background, BackgroundVariant, ReactFlow, ReactFlowProvider, useReactFlow, type Connection, type Edge, type EdgeChange, type NodeChange, type OnConnectEnd } from "@xyflow/react";
import { format } from "date-fns";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { callAction } from "@/lib/action";
import { publishFlowAction, recordFlowRunAction, saveFlowAction, setFlowStatusAction } from "../flow-actions";
import { flowStatuses, newFlowId, newFlowStep, portsOf } from "../flow-catalog";
import type { FlowEdge, FlowRecord, FlowRun, FlowStatus, FlowStep } from "../types";
import { FlowPreview } from "./flow-preview";
import { FlowLogs, FlowRunsList } from "./flow-runs";
import { FlowStepCreator, type FlowStepChoice } from "./flow-step-creator";
import { FlowStepDialog } from "./flow-step-dialog";
import { FlowCanvasContext, FlowEdgeView, FlowStepNode, type FlowNodeType } from "./flow-step-node";
import styles from "./flow-editor.module.css";
import ws from "./flow-workspace.module.css";

const BASE = "/marketing/fluxos";

/** O menor zoom em que o cartão ainda se lê; abaixo disso o quadro abre no começo do fluxo. */
const READABLE_ZOOM = 0.7;

const NODE_SIZE = { width: 288, height: 220 };

/** O espaço entre as colunas e as linhas quando o construtor organiza o fluxo. */
const COLUMN_GAP = 380;
const ROW_GAP = 280;

const HISTORY_LIMIT = 50;

/** Digitação no mesmo passo dentro deste intervalo vira um passo só de desfazer. */
const TYPING_WINDOW = 1200;

/** Quanto o construtor espera a pessoa parar de mexer antes de salvar. */
const SAVE_PAUSE = 900;

/** A classe que o quadro põe no cartão por onde a execução passou: só a borda muda, o cartão fica como é. */
const RAN_CLASS = "flow-ran";

type Snapshot = { nodes: FlowNodeType[]; edges: Edge[] };
type Picker = { at: { x: number; y: number }; from?: { source: string; port: string } };
type View = "editor" | "executions";
type SaveState = "idle" | "saving" | "saved" | "error";

const nodeTypes = { step: FlowStepNode };
const edgeTypes = { flow: FlowEdgeView };

const toNode = (step: FlowStep): FlowNodeType => ({ id: step.id, type: "step", position: { x: step.x, y: step.y }, data: { step }, deletable: step.data.kind !== "trigger" });
const toEdge = (edge: FlowEdge): Edge => ({ id: edge.id, source: edge.from, sourceHandle: edge.port, target: edge.to, type: "flow" });
const toSteps = (nodes: FlowNodeType[]): FlowStep[] => nodes.map((node) => ({ ...node.data.step, x: Math.round(node.position.x), y: Math.round(node.position.y) }));
const toFlowEdges = (edges: Edge[]): FlowEdge[] => edges.map((edge) => ({ id: edge.id, from: edge.source, port: edge.sourceHandle ?? "next", to: edge.target }));
const clean = (nodes: FlowNodeType[]) => nodes.map((node) => ({ ...node, selected: false }));

/* A arrumação do "organizar", no mesmo jeito do da Automação: colunas pela distância até o gatilho, cada coluna
   centrada na altura; o que não está no caminho do gatilho vai para uma fila embaixo. */
function tidyLayout(nodes: FlowNodeType[], edges: Edge[]) {
  const depth = new Map<string, number>();
  const trigger = nodes.find((node) => node.data.step.data.kind === "trigger");
  const queue = trigger ? [trigger.id] : [];
  if (trigger) depth.set(trigger.id, 0);
  const order: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift() as string;
    order.push(id);
    for (const edge of edges.filter((entry) => entry.source === id)) {
      if (depth.has(edge.target)) continue;
      depth.set(edge.target, (depth.get(id) ?? 0) + 1);
      queue.push(edge.target);
    }
  }
  const columns = new Map<number, string[]>();
  for (const id of order) columns.set(depth.get(id) ?? 0, [...(columns.get(depth.get(id) ?? 0) ?? []), id]);
  const target: Record<string, { x: number; y: number }> = {};
  for (const [column, ids] of columns) ids.forEach((id, index) => (target[id] = { x: column * COLUMN_GAP, y: (index - (ids.length - 1) / 2) * ROW_GAP }));
  const bottom = Math.max(0, ...Object.values(target).map((point) => point.y)) + ROW_GAP * 1.4;
  nodes.filter((node) => !depth.has(node.id)).forEach((node, index) => (target[node.id] = { x: index * COLUMN_GAP, y: bottom }));
  return target;
}

export type FlowEditorProps = {
  flow: FlowRecord;
  /** Os fluxos da conta, para o passo de ir para outro fluxo. */
  flows: { id: string; name: string }[];
};

export function FlowEditor(props: FlowEditorProps) {
  return (
    <ReactFlowProvider>
      <Editor {...props} />
    </ReactFlowProvider>
  );
}

// O construtor de fluxos no desenho do editor da Automação (2026-12-06, a pedido: "dentro do fluxo, deixe igual temos
// na automação, a única coisa que não vai mudar é o estilo do card; quero que o fluxo seja funcional"). Na barra, voltar,
// o nome editável e a situação; no meio, as abas Editor e Execuções; na ponta, o salvamento, Publicar e o interruptor
// de no ar. "Testar fluxo" fica no topo fixo da casa, ao lado do Buscar, e abre o simulador, que grava cada conversa
// como execução de teste. No Editor, o quadro com os cartões de sempre, as ferramentas de passos na coluna do canto de
// cima (que abrem o painel de passos dentro do quadro), zoom e organizar no canto de baixo e os Registros no pé; clicar
// num cartão abre a janela do passo. Em Execuções, a lista à esquerda e o quadro só de leitura com os passos por onde
// a conversa passou. Tudo salva sozinho no banco depois de uma pausa; o que está no ar só muda no Publicar.
function Editor({ flow, flows }: FlowEditorProps) {
  const router = useRouter();
  const { toast } = useToast();
  const reactFlow = useReactFlow<FlowNodeType, Edge>();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const canvasRef = useRef<HTMLDivElement>(null);
  const lastRecord = useRef({ key: "", at: 0 });

  const [name, setName] = useState(flow.name);
  const [status, setStatus] = useState<FlowStatus>(flow.status);
  const [publishedAt, setPublishedAt] = useState(flow.publishedAt);
  const [unpublished, setUnpublished] = useState(flow.unpublished);
  const [nodes, setNodes] = useState<FlowNodeType[]>(() => flow.steps.map(toNode));
  const [edges, setEdges] = useState<Edge[]>(() => flow.edges.map(toEdge));
  const [history, setHistory] = useState<{ past: Snapshot[]; future: Snapshot[] }>({ past: [], future: [] });
  const [editing, setEditing] = useState<string | null>(null);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [preview, setPreview] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [view, setView] = useState<View>("editor");
  const [runs, setRuns] = useState<FlowRun[]>(flow.runs);
  const [lastRun, setLastRun] = useState<FlowRun | null>(null);
  const [executionId, setExecutionId] = useState<string | null>(null);
  const [logsOpen, setLogsOpen] = useState(false);
  const [logStep, setLogStep] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const readOnly = view === "executions";

  /* O salvamento sozinho: cada mexida soma um, e o efeito espera a pausa para gravar a cópia de trabalho no banco. */
  const [version, setVersion] = useState(0);
  const pending = useRef(false);
  const dirty = () => {
    pending.current = true;
    setVersion((current) => current + 1);
  };
  const latest = useRef({ name, nodes, edges });
  useLayoutEffect(() => {
    latest.current = { name, nodes, edges };
  });

  const save = useCallback(async () => {
    const current = latest.current;
    if (!current.name.trim()) return false;
    setSaveState("saving");
    const result = await callAction(saveFlowAction({ id: flow.id, name: current.name.trim(), steps: toSteps(current.nodes), edges: toFlowEdges(current.edges) }));
    if (!result.ok) {
      setSaveState("error");
      toast({ title: "Não deu para salvar o fluxo", description: result.error, tone: "danger" });
      return false;
    }
    pending.current = false;
    setUnpublished(result.unpublished);
    setSaveState("saved");
    setSavedAt(format(new Date(), "HH:mm"));
    return true;
  }, [flow.id, toast]);

  useEffect(() => {
    if (version === 0) return;
    const timer = window.setTimeout(() => void save(), SAVE_PAUSE);
    return () => window.clearTimeout(timer);
  }, [version, save]);

  /** Guarda o estado de antes para o desfazer. */
  const record = (key = "") => {
    const now = Date.now();
    if (key && lastRecord.current.key === key && now - lastRecord.current.at < TYPING_WINDOW) {
      lastRecord.current.at = now;
      return;
    }
    lastRecord.current = { key, at: now };
    const snapshot: Snapshot = { nodes: clean(nodes), edges };
    setHistory((current) => ({ past: [...current.past.slice(-(HISTORY_LIMIT - 1)), snapshot], future: [] }));
  };

  const travel = (direction: "undo" | "redo") => {
    const source = direction === "undo" ? history.past : history.future;
    const snapshot = source.at(-1);
    if (!snapshot) return;
    const present: Snapshot = { nodes: clean(nodes), edges };
    setHistory(direction === "undo" ? { past: history.past.slice(0, -1), future: [...history.future, present] } : { past: [...history.past, present], future: history.future.slice(0, -1) });
    lastRecord.current = { key: "", at: 0 };
    setNodes(snapshot.nodes);
    setEdges(snapshot.edges);
    setEditing((current) => (current && snapshot.nodes.some((node) => node.id === current) ? current : null));
    dirty();
  };

  const centerSpot = () => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const center = reactFlow.screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    return { x: center.x - NODE_SIZE.width / 2, y: center.y - NODE_SIZE.height / 2 };
  };

  const openPicker = () => setPicker({ at: centerSpot() });

  /* Os atalhos: Ctrl+Z desfaz, Ctrl+Shift+Z e Ctrl+Y refazem, Tab abre o painel de passos, 1 enquadra. */
  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("input, textarea, select, [contenteditable], [role='dialog']") || editing || readOnly) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key === "z") {
        event.preventDefault();
        travel(event.shiftKey ? "redo" : "undo");
      } else if (key === "y") {
        event.preventDefault();
        travel("redo");
      }
      return;
    }
    if (key === "tab") {
      event.preventDefault();
      openPicker();
    } else if (key === "1") {
      void reactFlow.fitView({ padding: 0.2, maxZoom: 1, duration: 300 });
    }
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => onShortcut(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onNodesChange = (changes: NodeChange<FlowNodeType>[]) => {
    const removed = changes.filter((change) => change.type === "remove").map((change) => change.id);
    if (removed.length > 0) {
      record();
      setEditing((current) => (current && removed.includes(current) ? null : current));
      setEdges((current) => current.filter((edge) => !removed.includes(edge.source) && !removed.includes(edge.target)));
    }
    setNodes((current) => applyNodeChanges(changes, current));
    if (removed.length > 0 || changes.some((change) => change.type === "position" && change.dragging === false)) dirty();
  };

  const onEdgesChange = (changes: EdgeChange[]) => {
    const removed = changes.some((change) => change.type === "remove");
    if (removed) record("edges-remove");
    setEdges((current) => applyEdgeChanges(changes, current));
    if (removed) dirty();
  };

  /** Cada saída leva a um passo só: ligar de novo troca a ligação antiga. */
  const link = (source: string, port: string, target: string) =>
    setEdges((current) => [...current.filter((edge) => !(edge.source === source && edge.sourceHandle === port)), { id: `${source}-${port}-${target}-${newFlowId()}`, source, sourceHandle: port, target, type: "flow" }]);

  const onConnect = (connection: Connection) => {
    if (!connection.sourceHandle || connection.source === connection.target) return;
    record();
    link(connection.source, connection.sourceHandle, connection.target);
    dirty();
  };

  /* Soltar a ligação em cima de outro cartão liga nele; soltar no vazio abre o painel de passos já ligado à saída. */
  const onConnectEnd: OnConnectEnd = (event, state) => {
    if (state.isValid || !state.fromNode || !state.fromHandle?.id || state.fromHandle.type !== "source") return;
    const point = "changedTouches" in event ? event.changedTouches[0] : event;
    if (!point) return;
    const element = document.elementFromPoint(point.clientX, point.clientY);
    const dropId = element?.closest<HTMLElement>(".react-flow__node")?.dataset.id;
    if (dropId && dropId !== state.fromNode.id) {
      const dropped = nodes.find((node) => node.id === dropId);
      if (dropped && dropped.data.step.data.kind !== "trigger") {
        record();
        link(state.fromNode.id, state.fromHandle.id, dropId);
        dirty();
      }
      return;
    }
    setPicker({ at: reactFlow.screenToFlowPosition({ x: point.clientX + 40, y: point.clientY - 30 }), from: { source: state.fromNode.id, port: state.fromHandle.id } });
  };

  const addStep = (choice: FlowStepChoice) => {
    if (!picker) return;
    const count = nodes.filter((node) => node.data.step.data.kind === "message").length + 1;
    const step = newFlowStep(choice.kind, picker.at, count, choice.channel);
    record();
    setNodes((current) => [...current.map((node) => ({ ...node, selected: false })), { ...toNode(step), selected: true }]);
    if (picker.from) link(picker.from.source, picker.from.port, step.id);
    setEditing(step.id);
    setPicker(null);
    dirty();
  };

  const updateStep = (step: FlowStep) => {
    record(`step:${step.id}`);
    const ports = new Set(portsOf(step.data).map((port) => port.id));
    setNodes((current) => current.map((node) => (node.id === step.id ? { ...node, data: { step } } : node)));
    setEdges((current) => current.filter((edge) => edge.source !== step.id || ports.has(edge.sourceHandle ?? "next")));
    dirty();
  };

  const duplicateStep = (id: string) => {
    const node = nodes.find((item) => item.id === id);
    if (!node) return;
    const copy: FlowStep = { ...structuredClone(node.data.step), id: `s-${newFlowId()}`, title: `${node.data.step.title} (cópia)`, x: Math.round(node.position.x + 40), y: Math.round(node.position.y + 60) };
    record();
    setNodes((current) => [...current.map((item) => ({ ...item, selected: false })), { ...toNode(copy), selected: true }]);
    setEditing(copy.id);
    dirty();
  };

  const removeStep = (id: string) => {
    record();
    setNodes((current) => current.filter((node) => node.id !== id));
    setEdges((current) => current.filter((edge) => edge.source !== id && edge.target !== id));
    setEditing(null);
    setRemoving(null);
    dirty();
  };

  const tidy = () => {
    if (nodes.length < 2) return;
    record();
    const target = tidyLayout(nodes, edges);
    setNodes((current) => current.map((node) => (target[node.id] ? { ...node, position: target[node.id] } : node)));
    dirty();
    requestAnimationFrame(() => void reactFlow.fitView({ padding: 0.2, maxZoom: 1, duration: 320 }));
  };

  const triggerNode = nodes.find((node) => node.data.step.data.kind === "trigger");
  const triggerLinked = Boolean(triggerNode && edges.some((edge) => edge.source === triggerNode.id));

  /* Publicar: salva o que estiver esperando e copia a cópia de trabalho para a publicada, no ar. */
  const publish = async () => {
    setPublishing(true);
    if (pending.current && !(await save())) {
      setPublishing(false);
      return;
    }
    const result = await callAction(publishFlowAction({ id: flow.id }));
    setPublishing(false);
    if (!result.ok) {
      toast({ title: "Ainda não dá para publicar", description: result.error, tone: "warning" });
      return;
    }
    const first = publishedAt === null;
    setStatus(result.flow.status);
    setPublishedAt(result.flow.publishedAt);
    setUnpublished(false);
    toast({ title: first ? "Fluxo publicado" : "Mudanças publicadas", description: "Os próximos contatos seguem esta versão quando o motor estiver ligado.", tone: "success" });
    router.refresh();
  };

  const toggleLive = async (on: boolean) => {
    const previous = status;
    setStatus(on ? "live" : "paused");
    const result = await callAction(setFlowStatusAction({ id: flow.id, status: on ? "live" : "paused" }));
    if (!result.ok) {
      setStatus(previous);
      toast({ title: "Não deu para mudar a situação", description: result.error, tone: "danger" });
      return;
    }
    toast({ title: on ? "Fluxo no ar" : "Fluxo pausado", description: on ? "Novos contatos voltam a entrar." : "Ninguém novo entra; quem está no meio para onde está.", tone: on ? "success" : "neutral", feedback: false });
  };

  /* Cada conversa do simulador vira execução de teste no banco e aparece nos Registros e em Execuções. */
  const recordRun = async (run: Pick<FlowRun, "status" | "steps">) => {
    const result = await callAction(recordFlowRunAction({ flowId: flow.id, status: run.status, steps: run.steps }));
    if (!result.ok) return;
    setRuns((current) => [result.run, ...current].slice(0, 30));
    setLastRun(result.run);
    setLogStep(null);
    setLogsOpen(true);
  };

  /* O enquadramento: o fluxo inteiro quando cabe legível; quando não cabe, o começo dele em zoom de leitura. */
  const frame = () => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || nodes.length === 0) return;
    const xs = nodes.map((node) => node.position.x);
    const ys = nodes.map((node) => node.position.y);
    const bounds = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs) + NODE_SIZE.width, height: Math.max(...ys) - Math.min(...ys) + NODE_SIZE.height };
    const fit = Math.min(1, (rect.width - 96) / bounds.width, (rect.height - 160) / bounds.height);
    if (fit >= READABLE_ZOOM) {
      void reactFlow.fitView({ padding: 0.2, maxZoom: 1 });
      return;
    }
    void reactFlow.setViewport({ x: 48 - bounds.x * READABLE_ZOOM, y: 64 - bounds.y * READABLE_ZOOM, zoom: READABLE_ZOOM });
  };

  /* Trocar de aba muda a largura do quadro (a lista de execuções entra à esquerda): reenquadra depois de medir. */
  useEffect(() => {
    const id = requestAnimationFrame(() => void reactFlow.fitView({ padding: 0.2, maxZoom: 1, duration: 240 }));
    return () => cancelAnimationFrame(id);
  }, [view, reactFlow]);

  const execution = readOnly ? (runs.find((run) => run.id === executionId) ?? runs[0] ?? null) : null;
  const shownRun = readOnly ? execution : lastRun;
  const ranIds = useMemo(() => new Set(shownRun?.steps.map((step) => step.stepId) ?? []), [shownRun]);
  const shownNodes = useMemo(
    () => (ranIds.size === 0 && !readOnly ? nodes : nodes.map((node) => ({ ...node, className: ranIds.has(node.id) ? RAN_CLASS : undefined, ...(readOnly ? { draggable: false, selected: node.id === logStep } : {}) }))),
    [nodes, ranIds, readOnly, logStep],
  );

  const connected = useMemo(() => new Set(edges.map((edge) => `${edge.source}:${edge.sourceHandle}`)), [edges]);
  const context = useMemo(() => ({ stats: flow.stats, connected, flowName: (id: string) => flows.find((item) => item.id === id)?.name ?? "Fluxo removido" }), [flow.stats, connected, flows]);
  const editingStep = nodes.find((node) => node.id === editing)?.data.step ?? null;
  const statusMeta = flowStatuses[status];
  const saveLabel = saveState === "saving" ? "Salvando" : saveState === "error" ? "Não salvou" : saveState === "saved" && savedAt ? `Salvo às ${savedAt}` : "Salvo";

  useFloatingActionsRegistration(
    mobile && !picker && !preview && !removing && !editingStep
      ? {
          primary: { label: publishing ? "Publicando" : unpublished ? "Publicar" : "Publicado", icon: <RocketLaunchIcon weight="bold" />, loading: publishing, disabled: !unpublished, onClick: () => void publish() },
          extras: [
            { label: "Adicionar passo", icon: <PlusIcon weight="bold" />, onClick: openPicker },
            { label: "Testar fluxo", icon: <FlaskIcon />, onClick: () => setPreview(true) },
          ],
          cancel: { label: "Voltar aos fluxos", onClick: () => router.push(BASE as Route) },
        }
      : null,
  );

  return (
    <FlowCanvasContext.Provider value={context}>
      {/* "Testar fluxo" no topo fixo da casa, ao lado do Buscar, como na Automação. Só no Editor. */}
      {!readOnly && !mobile && (
        <HeaderSlot position="action">
          <HeaderAction label="Testar fluxo" icon={FlaskIcon} disabled={!triggerLinked} onClick={() => setPreview(true)} />
        </HeaderSlot>
      )}
      <div className={styles.editor}>
        <header className={styles.bar}>
          <IconButton label="Voltar aos fluxos" variant="ghost" size="sm" href={BASE}>
            <ArrowLeftIcon />
          </IconButton>
          <nav className={styles.crumbs} aria-label="Onde o fluxo mora">
            <Link href={BASE as Route} className={styles.crumb}>
              Fluxos
            </Link>
            <span className={styles.slash} aria-hidden="true">
              /
            </span>
            <input
              className={styles.nameInput}
              type="text"
              value={name}
              maxLength={80}
              aria-label="Nome do fluxo"
              placeholder="Nome do fluxo"
              onChange={(event) => {
                setName(event.target.value);
                dirty();
              }}
            />
            <span className={styles.statusBadge}>
              <Badge tone={statusMeta.tone} size="sm">
                {statusMeta.label}
              </Badge>
            </span>
          </nav>
          <div className={ws.viewTabs} role="tablist" aria-label="Partes do fluxo">
            <button type="button" role="tab" className={ws.viewTab} aria-selected={view === "editor"} onClick={() => setView("editor")}>
              Editor
            </button>
            <button type="button" role="tab" className={ws.viewTab} aria-selected={view === "executions"} onClick={() => setView("executions")}>
              Execuções
            </button>
          </div>
          <Text as="span" variant="caption1" tone={saveState === "error" ? "danger" : "secondary"} className={ws.saveState} role="status">
            {saveLabel}
            {publishedAt && unpublished ? " · mudanças não publicadas" : !publishedAt ? " · rascunho" : ""}
          </Text>
          <div className={styles.barActions}>
            <Button size="sm" radius="md" iconStart={<RocketLaunchIcon />} loading={publishing} disabled={!unpublished} onClick={() => void publish()}>
              {!unpublished ? "Publicado" : publishedAt ? "Publicar mudanças" : "Publicar"}
            </Button>
            {publishedAt && (
              <Switch size="sm" checked={status === "live"} onChange={(event) => void toggleLive(event.target.checked)}>
                <span className={ws.switchLabel}>{status === "live" ? "No ar" : "Pausado"}</span>
              </Switch>
            )}
          </div>
        </header>

        <div className={ws.workspace} data-view={view}>
          {readOnly && (
            <FlowRunsList
              runs={runs}
              selected={execution?.id ?? null}
              onSelect={(id) => {
                setExecutionId(id);
                setLogStep(null);
              }}
            />
          )}

          <div className={ws.stage}>
            <section ref={canvasRef} className={styles.canvas} aria-label={readOnly ? "Quadro da execução" : "Quadro do fluxo"}>
              <ReactFlow<FlowNodeType, Edge>
                nodes={shownNodes}
                edges={edges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onNodesChange={readOnly ? undefined : onNodesChange}
                onEdgesChange={readOnly ? undefined : onEdgesChange}
                onConnect={onConnect}
                onConnectEnd={onConnectEnd}
                onNodeDragStart={() => record()}
                onNodeClick={(_, node) => {
                  if (readOnly) {
                    setLogStep(node.id);
                    setLogsOpen(true);
                    return;
                  }
                  setEditing(node.id);
                  setPicker(null);
                }}
                onPaneClick={() => setPicker(null)}
                nodesDraggable={!readOnly}
                nodesConnectable={!readOnly}
                elementsSelectable={!readOnly}
                isValidConnection={(connection) => connection.source !== connection.target}
                onInit={frame}
                deleteKeyCode={readOnly ? null : ["Backspace", "Delete"]}
                minZoom={0.2}
                maxZoom={1.5}
                panOnScroll
                zoomOnScroll={false}
                zoomOnDoubleClick={false}
                snapToGrid
                snapGrid={[10, 10]}
                connectionRadius={44}
                proOptions={{ hideAttribution: true }}
              >
                <Background variant={BackgroundVariant.Dots} gap={20} size={1.4} />
              </ReactFlow>

              {!triggerLinked && !readOnly && (
                <p className={styles.hint}>
                  Arraste da bolinha de <strong>Então</strong>, no gatilho, para criar o primeiro passo.
                </p>
              )}

              {!readOnly && (
                <div className={ws.tools} role="toolbar" aria-orientation="vertical" aria-label="Passos">
                  <IconButton label="Adicionar passo (Tab)" variant="outline" size="sm" radius="md" onClick={openPicker}>
                    <PlusIcon />
                  </IconButton>
                  <IconButton label="Buscar passos" variant="outline" size="sm" radius="md" onClick={openPicker}>
                    <MagnifyingGlassIcon />
                  </IconButton>
                </div>
              )}

              <div className={ws.controls} role="toolbar" aria-label="Ferramentas do quadro">
                <IconButton label="Enquadrar o fluxo (1)" variant="outline" size="sm" radius="md" onClick={() => void reactFlow.fitView({ padding: 0.2, maxZoom: 1, duration: 300 })}>
                  <CornersOutIcon />
                </IconButton>
                <IconButton label="Aproximar" variant="outline" size="sm" radius="md" onClick={() => void reactFlow.zoomIn({ duration: 200 })}>
                  <MagnifyingGlassPlusIcon />
                </IconButton>
                <IconButton label="Afastar" variant="outline" size="sm" radius="md" onClick={() => void reactFlow.zoomOut({ duration: 200 })}>
                  <MagnifyingGlassMinusIcon />
                </IconButton>
                {!readOnly && (
                  <IconButton label="Organizar o fluxo" variant="outline" size="sm" radius="md" disabled={nodes.length < 2} onClick={tidy}>
                    <TreeStructureIcon />
                  </IconButton>
                )}
              </div>
            </section>

            <FlowLogs run={shownRun} open={logsOpen} onToggle={() => setLogsOpen((current) => !current)} selected={logStep} onSelect={setLogStep} />

            <FlowStepCreator open={picker !== null && !readOnly} linked={Boolean(picker?.from)} onPick={addStep} onClose={() => setPicker(null)} />
          </div>
        </div>

        <FlowStepDialog
          step={editingStep}
          steps={toSteps(nodes)}
          edges={toFlowEdges(edges)}
          flows={flows.filter((item) => item.id !== flow.id)}
          onChange={updateStep}
          onClose={() => setEditing(null)}
          onNavigate={(id) => setEditing(id)}
          onDuplicate={duplicateStep}
          onDelete={(id) => setRemoving(id)}
        />

        <FlowPreview open={preview} steps={toSteps(nodes)} edges={toFlowEdges(edges)} flowName={context.flowName} onClose={() => setPreview(false)} onRecord={(run) => void recordRun(run)} />

        <ConfirmDialog
          open={removing !== null}
          title="Excluir este passo?"
          description="O passo e as ligações dele saem do quadro. Dá para desfazer com Ctrl+Z."
          onClose={() => setRemoving(null)}
          onConfirm={() => removing && removeStep(removing)}
        />
      </div>
    </FlowCanvasContext.Provider>
  );
}
