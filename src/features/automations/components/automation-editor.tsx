"use client";

import "@xyflow/react/dist/style.css";
import { ArrowLeftIcon, CornersOutIcon, FlaskIcon, MagnifyingGlassIcon, MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon, PlusIcon, TreeStructureIcon } from "@/components/ui/icon";
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type EdgeChange,
  type IsValidConnection,
  type NodeChange,
  type OnConnectEnd,
} from "@xyflow/react";
import { format } from "date-fns";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/icon-button";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { callAction } from "@/lib/action";
import { saveAutomationAction, setAutomationStatusAction, testAutomationAction, testAutomationStepAction } from "../actions";
import type { StepOutcome } from "../engine";
import { isTrigger, nodeCatalog } from "../catalog";
import { automationStatuses } from "../labels";
import { flowData, sampleRunContext } from "../preview-data";
import { render } from "../template";
import { automationLimits, type SaveAutomationInput } from "../schemas";
import type { Credential } from "@/features/credentials/summary";
import type { Automation, AutomationEdge, AutomationNode, AutomationRun, AutomationStatus, NodeConfig, NodeKind } from "../summary";
import { CanvasEdge, type CanvasEdgeType, type EdgeRunState } from "./canvas-edge";
import { CanvasNode, type CanvasNodeType, type NodeRunState } from "./canvas-node";
import { EditorActionsContext, type Branch, type EditorActions } from "./editor-context";
import { CredentialsContext, type CredentialsState } from "./credentials-context";
import { ExecutionsList } from "./executions-list";
import { LogsPanel } from "./logs-panel";
import { NODE_DRAG_TYPE, NodeCreator } from "./node-creator";
import { NodeDetails } from "./node-details";
import styles from "./automation-editor.module.css";

export type AutomationEditorProps = {
  automation: Automation;
  /** As credenciais da equipe, para os passos que pedem autenticação. */
  credentials?: Credential[];
};

/** Quanto o editor espera a pessoa parar de mexer antes de salvar. */
const SAVE_PAUSE = 900;

/** O quadrado do nó (96px, como no n8n), e o espaço até o próximo passo e entre os ramos da condição. */
const NODE_SIZE = 96;
const NEXT_GAP = 240;
const BRANCH_GAP = 150;

/** O menor zoom em que o nó ainda se lê; abaixo disso o quadro mostra só o começo do fluxo. */
const READABLE_ZOOM = 0.7;

const nodeTypes = { step: CanvasNode };
const edgeTypes = { flow: CanvasEdge };

const toFlowNodes = (nodes: AutomationNode[]): CanvasNodeType[] =>
  nodes.map((node) => ({
    id: node.id,
    type: "step",
    position: { x: node.x, y: node.y },
    data: { kind: node.kind, config: node.config, title: node.title },
  }));

const toFlowEdges = (edges: AutomationEdge[]): CanvasEdgeType[] =>
  edges.map((edge) => ({
    id: edge.id,
    type: "flow",
    source: edge.from,
    target: edge.to,
    sourceHandle: edge.branch ?? "next",
  }));

const fromFlow = (nodes: CanvasNodeType[], edges: CanvasEdgeType[]): Pick<SaveAutomationInput, "nodes" | "edges"> => ({
  nodes: nodes.map((node) => ({
    id: node.id,
    kind: node.data.kind,
    ...(node.data.title?.trim() ? { title: node.data.title.trim() } : {}),
    x: Math.round(node.position.x),
    y: Math.round(node.position.y),
    config: node.data.config,
  })),
  edges: edges.map((edge) => ({
    id: edge.id,
    from: edge.source,
    to: edge.target,
    branch: edge.sourceHandle === "yes" || edge.sourceHandle === "no" ? edge.sourceHandle : null,
  })),
});

const edgeId = (source: string, target: string, handle: string | null | undefined) => `${source}-${target}-${handle ?? "next"}`;

const newId = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

type SaveState = "idle" | "saving" | "saved" | "error";

/** De onde o leque foi aberto: do "+" de uma saída, do meio de uma ligação, ou solto. */
type Creating = {
  mode: "trigger" | "step";
  from?: { id: string; branch: Branch };
  insert?: string;
  at?: { x: number; y: number };
};

type Replay = {
  nodes: Record<string, NodeRunState>;
  edges: Record<string, EdgeRunState>;
};

/** As duas abas do alto, como no n8n: montar o fluxo, ou ver as execuções dele no quadro só de leitura. */
type View = "editor" | "executions";

/* O estado parado de uma execução no quadro, para o modo Execuções: cada passo visitado com o resultado, e a ligação
   entre dois passos visitados verde (ou vermelha, quando o passo de chegada falhou). */
function settledReplay(run: AutomationRun, edges: CanvasEdgeType[]): Replay {
  const nodes: Record<string, NodeRunState> = {};
  for (const step of run.steps) if (step.nodeId) nodes[step.nodeId] = step.status;
  const settled: Record<string, EdgeRunState> = {};
  for (const edge of edges) {
    const target = nodes[edge.target];
    if (nodes[edge.source] && target) settled[edge.id] = target === "failed" ? "failed" : "done";
  }
  return { nodes, edges: settled };
}

/** Quanto cada passo fica aceso, e a pausa até o seguinte, na encenação do teste. */
const STEP_PAUSE = 700;
const STEP_GAP = 220;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Quantos passos o desfazer guarda. */
const HISTORY_LIMIT = 60;

/** O tempo do movimento quando o editor arruma o fluxo ou abre espaço para um passo no meio. */
const GLIDE_MS = 340;

const easeOut = (t: number) => 1 - (1 - t) ** 3;

type Snapshot = { nodes: CanvasNodeType[]; edges: CanvasEdgeType[] };

/** Uma foto do fluxo para o desfazer: sem seleção, que não é mexida no fluxo. */
const snapshotOf = (nodes: CanvasNodeType[], edges: CanvasEdgeType[]): Snapshot => ({
  nodes: nodes.map((node) => ({ ...node, selected: false })),
  edges: edges.map((edge) => ({ ...edge, selected: false })),
});

const sameFlow = (a: Snapshot, b: Snapshot) => JSON.stringify(fromFlow(a.nodes, a.edges)) === JSON.stringify(fromFlow(b.nodes, b.edges));

/**
 * A arrumação do "organizar" (2026-12-06, no desenho do "tidy up" do n8n): colunas pela distância até o gatilho, cada
 * coluna centrada na altura, os filhos na ordem dos pais e, na condição, o Sim em cima do Não. O que não está no
 * caminho do gatilho vai para uma fila embaixo.
 */
function tidyLayout(nodes: CanvasNodeType[], edges: CanvasEdgeType[]) {
  const depth = new Map<string, number>();
  const order: string[] = [];
  const roots = nodes.filter((node) => isTrigger(node.data.kind)).map((node) => node.id);
  const queue = [...roots];
  roots.forEach((id) => depth.set(id, 0));
  while (queue.length > 0) {
    const id = queue.shift() as string;
    order.push(id);
    const children = edges.filter((edge) => edge.source === id).sort((a, b) => (a.sourceHandle === "no" ? 1 : 0) - (b.sourceHandle === "no" ? 1 : 0));
    for (const edge of children) {
      if (depth.has(edge.target)) continue;
      depth.set(edge.target, (depth.get(id) ?? 0) + 1);
      queue.push(edge.target);
    }
  }
  const columns = new Map<number, string[]>();
  for (const id of order) columns.set(depth.get(id) ?? 0, [...(columns.get(depth.get(id) ?? 0) ?? []), id]);
  const ROW = NODE_SIZE + 90;
  const target: Record<string, { x: number; y: number }> = {};
  for (const [column, ids] of columns)
    ids.forEach(
      (id, index) =>
        (target[id] = {
          x: column * NEXT_GAP,
          y: (index - (ids.length - 1) / 2) * ROW,
        }),
    );
  const loose = nodes.filter((node) => !depth.has(node.id));
  const bottom = Math.max(0, ...Object.values(target).map((point) => point.y)) + ROW * 1.5;
  loose.forEach((node, index) => (target[node.id] = { x: index * NEXT_GAP, y: bottom }));
  return target;
}

// O editor de automação no desenho do n8n (refeito em 2026-12-06 e conferido ao vivo na instância da casa no mesmo dia,
// a pedido: "quero algo muito fiel mesmo, praticamente idêntico"). Na barra, voltar, o nome editável e, no meio, as
// abas Editor e Execuções; na ponta, ativar. No Editor, só o quadro: as ferramentas de passos na coluna do canto de
// cima (adicionar e buscar, que abrem o leque lateral, como o "+" na ponta de cada saída solta e o do meio de uma
// ligação), o zoom e o organizar no canto de baixo e o "Testar fluxo" com o frasco no meio do pé. Clicar num passo abre
// a janela dele. Embaixo, o painel de Registros, que mostra a última execução passo a passo. Em Execuções, a lista das
// execuções à esquerda e o quadro só de leitura com o resultado da escolhida, com o mesmo painel embaixo. Tudo salva
// sozinho depois de uma pausa; Testar salva antes, roda o fluxo no servidor e encena a execução no quadro.
export function AutomationEditor({ automation, credentials = [] }: AutomationEditorProps) {
  return (
    <ReactFlowProvider>
      <Editor automation={automation} credentials={credentials} />
    </ReactFlowProvider>
  );
}

function Editor({ automation, credentials: initialCredentials = [] }: AutomationEditorProps) {
  /* As credenciais vivem aqui enquanto a tela está aberta: criar, editar e apagar na janela do passo atualiza a lista. */
  const [credentials, setCredentials] = useState(initialCredentials);
  const credentialsState = useMemo<CredentialsState>(
    () => ({
      credentials,
      saved: (credential) => setCredentials((current) => [...current.filter((entry) => entry.id !== credential.id), credential].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))),
      removed: (id) => setCredentials((current) => current.filter((entry) => entry.id !== id)),
    }),
    [credentials],
  );
  const router = useRouter();
  const { toast } = useToast();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const { screenToFlowPosition, deleteElements, zoomIn, zoomOut, fitView, setViewport } = useReactFlow<CanvasNodeType, CanvasEdgeType>();
  const canvasRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState(automation.name);
  const [status, setStatus] = useState<AutomationStatus>(automation.status);
  const [runs, setRuns] = useState<AutomationRun[]>(automation.runs);
  const [nodes, setNodes, onNodesChangeBase] = useNodesState<CanvasNodeType>(toFlowNodes(automation.nodes));
  const [edges, setEdges, onEdgesChangeBase] = useEdgesState<CanvasEdgeType>(toFlowEdges(automation.edges));
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [creating, setCreating] = useState<Creating | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [view, setView] = useState<View>("editor");
  /* O painel de registros: recolhido por padrão (a pedido, 2026-12-06), abre sozinho depois de um teste. Fica só na
     memória da tela, porque preferência de interface não vai para o Web Storage (src/docs/security.md). */
  const [logsOpen, setLogsOpen] = useState(false);
  /* A execução que o editor mostra (a última que rodou aqui), a escolhida no modo Execuções e o passo aberto no painel. */
  const [lastRun, setLastRun] = useState<AutomationRun | null>(null);
  const [executionId, setExecutionId] = useState<string | null>(null);
  const [logStep, setLogStep] = useState<string | null>(null);
  const [replay, setReplay] = useState<Replay | null>(null);
  const replayToken = useRef(0);
  /* O teste de um passo só: o estado dele no nó e o que ele respondeu, para a janela mostrar. */
  const [stepRuns, setStepRuns] = useState<Record<string, NodeRunState>>({});
  const [stepResults, setStepResults] = useState<Record<string, StepOutcome>>({});
  const [testingStep, setTestingStep] = useState<string | null>(null);

  // O que mudou desde o último salvamento: cada mexida soma um, e o efeito de salvar espera a pausa. Como no n8n, o
  // resultado da última execução fica no quadro depois de mexer; some no "Limpar execução" ou no próximo teste.
  const [version, setVersion] = useState(0);
  const touch = useCallback(() => setVersion((current) => current + 1), []);
  const dirty = useRef(false);

  /* O desfazer e o refazer (Ctrl+Z, Ctrl+Shift+Z): cada mexida que muda o fluxo guarda a foto de antes. Desfazer
     devolve a foto e salva sozinho, como qualquer mexida. */
  const [initialSnapshot] = useState(() => snapshotOf(nodes, edges));
  const latest = useRef<Snapshot>(initialSnapshot);
  useLayoutEffect(() => {
    latest.current = snapshotOf(nodes, edges);
  });
  const committed = useRef<Snapshot>(initialSnapshot);
  const past = useRef<Snapshot[]>([]);
  const future = useRef<Snapshot[]>([]);
  const restoring = useRef(false);

  useEffect(() => {
    if (version === 0) return;
    const now = latest.current;
    if (restoring.current) {
      restoring.current = false;
      committed.current = now;
      return;
    }
    if (sameFlow(now, committed.current)) return;
    past.current = [...past.current.slice(-(HISTORY_LIMIT - 1)), committed.current];
    future.current = [];
    committed.current = now;
  }, [version]);

  const hasTrigger = nodes.some((node) => isTrigger(node.data.kind));

  const payload = useCallback(
    (): SaveAutomationInput => ({
      id: automation.id,
      name,
      description: automation.description,
      ...fromFlow(nodes, edges),
    }),
    [automation.id, automation.description, name, nodes, edges],
  );

  const save = useCallback(async () => {
    setSaveState("saving");
    const result = await callAction(saveAutomationAction(payload()));
    if (!result.ok) {
      setSaveState("error");
      toast({
        title: "Não deu para salvar",
        description: result.error,
        tone: "danger",
      });
      return false;
    }
    dirty.current = false;
    setStatus(result.automation.status);
    setSaveState("saved");
    setSavedAt(format(new Date(), "HH:mm"));
    return true;
  }, [payload, toast]);

  useEffect(() => {
    if (version === 0) return;
    dirty.current = true;
    const timer = window.setTimeout(() => void save(), SAVE_PAUSE);
    return () => window.clearTimeout(timer);
  }, [version, save]);

  /* Mover, remover e ligar mexem no fluxo; escolher e medir, não. */
  const onNodesChange = useCallback(
    (changes: NodeChange<CanvasNodeType>[]) => {
      onNodesChangeBase(changes);
      if (changes.some((change) => change.type === "remove" || (change.type === "position" && change.dragging === false))) touch();
    },
    [onNodesChangeBase, touch],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange<CanvasEdgeType>[]) => {
      onEdgesChangeBase(changes);
      if (changes.some((change) => change.type === "remove" || change.type === "add")) touch();
    },
    [onEdgesChangeBase, touch],
  );

  /* Liga uma saída a uma entrada, sem repetir uma ligação que já existe. */
  const link = useCallback(
    (source: string, handle: string, target: string) => {
      if (source === target) return;
      const id = edgeId(source, target, handle);
      setEdges((current) =>
        current.some((edge) => edge.id === id)
          ? current
          : addEdge(
              {
                source,
                target,
                sourceHandle: handle,
                targetHandle: null,
                type: "flow",
                id,
              },
              current,
            ),
      );
      touch();
    },
    [setEdges, touch],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      link(connection.source, connection.sourceHandle ?? "next", connection.target);
    },
    [link],
  );

  const isValidConnection: IsValidConnection<CanvasEdgeType> = useCallback((connection) => connection.source !== connection.target, []);

  /* O fim do arrasto de uma ligação, no jeito do n8n (2026-12-06, a pedido: "não estou conseguindo conectar nodos
     avulsos"): a ponta da entrada é pequena, então soltar em qualquer parte de outro nó também liga (da saída para a
     entrada dele, ou, começando pela entrada, da saída dele para cá); e soltar no vazio, saindo de uma saída, abre o
     leque já ligado a ela, com o passo nascendo onde soltou. */
  const onConnectEnd: OnConnectEnd = useCallback(
    (event, state) => {
      if (state.isValid || !state.fromNode || !state.fromHandle) return;
      const point = "changedTouches" in event ? event.changedTouches[0] : event;
      if (!point) return;
      const element = document.elementFromPoint(point.clientX, point.clientY);
      const dropId = element?.closest<HTMLElement>(".react-flow__node")?.dataset.id;
      const fromId = state.fromNode.id;
      const fromOutput = state.fromHandle.type === "source";
      if (dropId) {
        const dropped = latest.current.nodes.find((node) => node.id === dropId);
        if (!dropped || dropId === fromId) return;
        if (fromOutput) {
          if (!isTrigger(dropped.data.kind)) link(fromId, state.fromHandle.id ?? "next", dropId);
        } else {
          const output = nodeCatalog[dropped.data.kind].outputs[0];
          if (output) link(dropId, output, fromId);
        }
        return;
      }
      if (fromOutput && element?.closest(".react-flow") && !element.closest("button, .react-flow__panel")) {
        const at = screenToFlowPosition({ x: point.clientX, y: point.clientY });
        const handle = state.fromHandle.id;
        setCreating({
          mode: "step",
          from: {
            id: fromId,
            branch: handle === "yes" || handle === "no" ? handle : null,
          },
          at: { x: at.x + 20, y: at.y - NODE_SIZE / 2 },
        });
      }
    },
    [link, screenToFlowPosition],
  );

  /* O enquadramento inicial: o fluxo inteiro quando cabe legível; quando é comprido demais, o começo dele em tamanho
     de leitura, alinhado à esquerda, porque um fluxo encolhido até caber vira miniatura. */
  const frame = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || nodes.length === 0) return;
    const xs = nodes.map((node) => node.position.x);
    const ys = nodes.map((node) => node.position.y);
    const bounds = {
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs) + NODE_SIZE + 120,
      height: Math.max(...ys) - Math.min(...ys) + NODE_SIZE + 60,
    };
    const fit = Math.min(1, (rect.width - 160) / bounds.width, (rect.height - 200) / bounds.height);
    if (fit >= READABLE_ZOOM) {
      void fitView({ padding: 0.3, maxZoom: 1 });
      return;
    }
    setViewport({
      x: 80 - bounds.x * READABLE_ZOOM,
      y: rect.height / 2 - (bounds.y + bounds.height / 2) * READABLE_ZOOM,
      zoom: READABLE_ZOOM,
    });
  }, [nodes, fitView, setViewport]);

  /* Um lugar livre para o nó nascer: onde foi pedido, descendo uma linha enquanto houver outro nó em cima. */
  const freeSpot = useCallback(
    (wanted: { x: number; y: number }, ignore: Set<string> = new Set()) => {
      const spot = { ...wanted };
      const taken = () => nodes.some((node) => !ignore.has(node.id) && Math.abs(node.position.x - spot.x) < NODE_SIZE + 60 && Math.abs(node.position.y - spot.y) < NODE_SIZE + 60);
      let guard = 0;
      while (taken() && guard < 20) {
        spot.y += NODE_SIZE + 80;
        guard += 1;
      }
      return spot;
    },
    [nodes],
  );

  const centerSpot = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const center = rect
      ? screenToFlowPosition({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        })
      : { x: 0, y: 0 };
    return { x: center.x - NODE_SIZE / 2, y: center.y - NODE_SIZE / 2 };
  }, [screenToFlowPosition]);

  /** Os passos que dependem de um nó, andando as ligações para a frente: o que anda junto quando algo entra no meio. */
  const downstream = useCallback(
    (start: string) => {
      const found = new Set<string>([start]);
      const queue = [start];
      while (queue.length > 0) {
        const id = queue.shift() as string;
        for (const edge of edges) {
          if (edge.source === id && !found.has(edge.target)) {
            found.add(edge.target);
            queue.push(edge.target);
          }
        }
      }
      return found;
    },
    [edges],
  );

  /* O movimento suave das posições, quadro a quadro (as ligações acompanham, porque são desenhadas das posições). */
  const glide = useCallback(
    (targets: Record<string, { x: number; y: number }>, after?: () => void) => {
      const from = new Map(latest.current.nodes.map((node) => [node.id, node.position]));
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const began = performance.now();
      const step = (now: number) => {
        const t = reduce ? 1 : Math.min(1, (now - began) / GLIDE_MS);
        const k = easeOut(t);
        setNodes((current) =>
          current.map((node) => {
            const goal = targets[node.id];
            const start = from.get(node.id);
            if (!goal || !start) return node;
            return {
              ...node,
              position: {
                x: start.x + (goal.x - start.x) * k,
                y: start.y + (goal.y - start.y) * k,
              },
            };
          }),
        );
        if (t < 1) requestAnimationFrame(step);
        else after?.();
      };
      requestAnimationFrame(step);
    },
    [setNodes],
  );

  /** Põe um passo: solto, ligado à saída de outro, ou no meio de uma ligação (que empurra o resto para a direita). */
  const addNode = useCallback(
    (kind: NodeKind, context: Creating | null) => {
      if (isTrigger(kind) && hasTrigger) {
        toast({
          title: "O fluxo já tem um gatilho",
          description: "Remova o gatilho atual para trocar por outro.",
          tone: "warning",
        });
        return;
      }
      const id = newId();
      const spec = nodeCatalog[kind];
      const firstOutput = spec.outputs[0];
      const insertEdge = context?.insert ? edges.find((edge) => edge.id === context.insert) : null;
      let position: { x: number; y: number };
      let glideAfter: Record<string, { x: number; y: number }> | null = null;
      let nextEdges = edges;
      const nextNodes = nodes.map((entry) => ({ ...entry, selected: false }));

      if (insertEdge) {
        const target = nodes.find((node) => node.id === insertEdge.target);
        const moved = downstream(insertEdge.target);
        position = target ? { ...target.position } : centerSpot();
        /* O resto do caminho anda para a direita com movimento, abrindo o espaço do passo novo. */
        glideAfter = Object.fromEntries(nextNodes.filter((node) => moved.has(node.id)).map((node) => [node.id, { x: node.position.x + NEXT_GAP, y: node.position.y }]));
        nextEdges = edges.filter((edge) => edge.id !== insertEdge.id);
        nextEdges = [
          ...nextEdges,
          {
            id: edgeId(insertEdge.source, id, insertEdge.sourceHandle),
            type: "flow",
            source: insertEdge.source,
            target: id,
            sourceHandle: insertEdge.sourceHandle ?? "next",
          },
          {
            id: edgeId(id, insertEdge.target, firstOutput),
            type: "flow",
            source: id,
            target: insertEdge.target,
            sourceHandle: firstOutput,
          },
        ];
      } else if (context?.from) {
        const source = nodes.find((node) => node.id === context.from?.id);
        const branch = context.from.branch;
        const wanted =
          context.at ??
          (source
            ? {
                x: source.position.x + NEXT_GAP,
                y: source.position.y + (branch === "yes" ? -BRANCH_GAP / 2 : branch === "no" ? BRANCH_GAP / 2 : 0),
              }
            : centerSpot());
        position = freeSpot(wanted);
        if (source)
          nextEdges = [
            ...edges,
            {
              id: edgeId(source.id, id, branch ?? "next"),
              type: "flow",
              source: source.id,
              target: id,
              sourceHandle: branch ?? "next",
            },
          ];
      } else {
        position = freeSpot(context?.at ?? centerSpot());
      }

      setNodes([
        ...nextNodes,
        {
          id,
          type: "step",
          position,
          data: { kind, config: { ...spec.defaults } },
          selected: true,
        },
      ]);
      setEdges(nextEdges);
      setCreating(null);
      if (glideAfter) {
        const targets = glideAfter;
        requestAnimationFrame(() => glide(targets, touch));
      } else touch();
      // Como no n8n: o passo novo que tem o que configurar já abre a janela dele.
      if (spec.fields.length > 0) setDetailsId(id);
    },
    [hasTrigger, edges, nodes, downstream, centerSpot, freeSpot, setNodes, setEdges, toast, touch, glide],
  );

  const updateConfig = useCallback(
    (id: string, patch: NodeConfig) => {
      setNodes((current) =>
        current.map((node) =>
          node.id === id
            ? {
                ...node,
                data: {
                  ...node.data,
                  config: { ...node.data.config, ...patch },
                },
              }
            : node,
        ),
      );
      touch();
    },
    [setNodes, touch],
  );

  const renameNode = useCallback(
    (id: string, title: string) => {
      setNodes((current) => current.map((node) => (node.id === id ? { ...node, data: { ...node.data, title } } : node)));
      touch();
    },
    [setNodes, touch],
  );

  const removeNode = useCallback(
    (id: string) => {
      void deleteElements({ nodes: [{ id }] });
      setDetailsId((current) => (current === id ? null : current));
    },
    [deleteElements],
  );

  const openCreator = useCallback(() => setCreating({ mode: hasTrigger ? "step" : "trigger" }), [hasTrigger]);

  const undo = useCallback(() => {
    const previous = past.current.at(-1);
    if (!previous) return;
    past.current = past.current.slice(0, -1);
    future.current = [...future.current, committed.current];
    restoring.current = true;
    setNodes(previous.nodes);
    setEdges(previous.edges);
    touch();
  }, [setNodes, setEdges, touch]);

  const redo = useCallback(() => {
    const next = future.current.at(-1);
    if (!next) return;
    future.current = future.current.slice(0, -1);
    past.current = [...past.current, committed.current];
    restoring.current = true;
    setNodes(next.nodes);
    setEdges(next.edges);
    touch();
  }, [setNodes, setEdges, touch]);

  const tidy = useCallback(() => {
    if (latest.current.nodes.length === 0) return;
    glide(tidyLayout(latest.current.nodes, latest.current.edges), () => {
      touch();
      void fitView({ padding: 0.3, maxZoom: 1, duration: 320 });
    });
  }, [glide, touch, fitView]);

  const toggleDisabled = useCallback(
    (id: string) => {
      const node = latest.current.nodes.find((entry) => entry.id === id);
      if (node) updateConfig(id, { disabled: node.data.config.disabled !== true });
    },
    [updateConfig],
  );

  const duplicate = useCallback(
    (id: string) => {
      const node = latest.current.nodes.find((entry) => entry.id === id);
      if (!node) return;
      if (isTrigger(node.data.kind)) {
        toast({
          title: "O gatilho não se duplica",
          description: "Um fluxo tem um gatilho só.",
          tone: "warning",
        });
        return;
      }
      const copy: CanvasNodeType = {
        ...node,
        id: newId(),
        selected: true,
        position: freeSpot({
          x: node.position.x + 40,
          y: node.position.y + NODE_SIZE + 80,
        }),
        data: { ...node.data, config: { ...node.data.config } },
      };
      setNodes((current) => [...current.map((entry) => ({ ...entry, selected: false })), copy]);
      touch();
    },
    [freeSpot, setNodes, toast, touch],
  );

  const testStep = useCallback(
    async (id: string) => {
      setTestingStep(id);
      setStepRuns((current) => ({ ...current, [id]: "running" }));
      if (dirty.current && !(await save())) {
        setTestingStep(null);
        setStepRuns((current) => ({ ...current, [id]: "failed" }));
        return;
      }
      const result = await callAction(testAutomationStepAction({ id: automation.id, nodeId: id }));
      setTestingStep(null);
      if (!result.ok) {
        setStepRuns((current) => ({ ...current, [id]: "failed" }));
        toast({
          title: "Não deu para testar o passo",
          description: result.error,
          tone: "danger",
        });
        return;
      }
      setStepRuns((current) => ({ ...current, [id]: result.outcome.status }));
      setStepResults((current) => ({ ...current, [id]: result.outcome }));
    },
    [automation.id, save, toast],
  );

  const editorActions = useMemo<EditorActions>(
    () => ({
      pickNext: (from, branch) => setCreating({ mode: "step", from: { id: from, branch } }),
      insertOn: (edge) => setCreating({ mode: "step", insert: edge }),
      open: (id) => setDetailsId(id),
      remove: removeNode,
      disconnect: (edge) => {
        setEdges((current) => current.filter((entry) => entry.id !== edge));
        touch();
      },
      testStep: (id) => void testStep(id),
      toggleDisabled,
      duplicate,
      readOnly: view === "executions",
    }),
    [removeNode, setEdges, touch, testStep, toggleDisabled, duplicate, view],
  );

  /* Os atalhos do n8n: Tab abre o leque, Enter abre o passo escolhido, D desativa, Ctrl+D duplica, Ctrl+Z desfaz,
     Ctrl+Shift+Z refaz, 1 enquadra, + e - aproximam. Nada disso vale com o foco num campo ou numa janela aberta. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.closest("input, textarea, select, [contenteditable='true'], [role='dialog']") || creating || detailsId)) return;
      const mod = event.metaKey || event.ctrlKey;
      const selected = latest.current.nodes.find((node) => node.selected);
      const key = event.key.toLowerCase();
      // No modo Execuções o quadro é só de leitura: valem só enquadrar e aproximar.
      if (view === "executions" && !(!mod && ["1", "+", "=", "-"].includes(key))) return;
      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (mod && key === "y") {
        event.preventDefault();
        redo();
      } else if (mod && key === "d" && selected) {
        event.preventDefault();
        duplicate(selected.id);
      } else if (!mod && key === "d" && selected) {
        toggleDisabled(selected.id);
      } else if (key === "enter" && selected) {
        setDetailsId(selected.id);
      } else if (key === "tab") {
        event.preventDefault();
        openCreator();
      } else if (!mod && key === "1") {
        void fitView({ padding: 0.3, maxZoom: 1, duration: 300 });
      } else if (!mod && (key === "+" || key === "=")) {
        void zoomIn({ duration: 200 });
      } else if (!mod && key === "-") {
        void zoomOut({ duration: 200 });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, creating, detailsId, undo, redo, duplicate, toggleDisabled, openCreator, fitView, zoomIn, zoomOut]);

  /* A execução de cada aba: no editor, a última que rodou aqui; em Execuções, a escolhida na lista (ou a mais nova). */
  const readOnly = view === "executions";
  const execution = readOnly ? (runs.find((run) => run.id === executionId) ?? runs[0] ?? null) : null;
  const logRun = readOnly ? execution : lastRun;
  const shownReplay = useMemo(() => (readOnly ? (execution ? settledReplay(execution, edges) : null) : replay), [readOnly, execution, edges, replay]);

  /* O quadro recebe os nós com as saídas já ligadas (para o "+" sumir delas) e com o estado da execução. */
  const shownNodes = useMemo(
    () =>
      nodes.map((node) => {
        const linked = { next: false, yes: false, no: false };
        for (const edge of edges) if (edge.source === node.id) linked[(edge.sourceHandle as "next" | "yes" | "no") ?? "next"] = true;
        const run = shownReplay?.nodes[node.id] ?? (readOnly ? undefined : stepRuns[node.id]);
        return {
          ...node,
          ...(readOnly ? { selected: node.id === logStep, draggable: false } : {}),
          data: { ...node.data, linked, run },
        };
      }),
    [nodes, edges, shownReplay, stepRuns, readOnly, logStep],
  );
  const shownEdges = useMemo(
    () =>
      shownReplay
        ? edges.map((edge) => ({
            ...edge,
            data: { run: shownReplay.edges[edge.id] ?? "idle" },
          }))
        : edges,
    [edges, shownReplay],
  );

  /* Trocar de aba muda a largura do quadro (a lista de execuções entra à esquerda): reenquadra depois de medir. */
  useEffect(() => {
    const frameId = requestAnimationFrame(() => void fitView({ padding: 0.3, maxZoom: 1, duration: 240 }));
    return () => cancelAnimationFrame(frameId);
  }, [view, fitView]);

  /* Os dados que passam por cada passo, para a janela: o evento de exemplo andado pelo fluxo. */
  const flow = useMemo(() => fromFlow(nodes, edges), [nodes, edges]);
  const sampleContext = useMemo(() => sampleRunContext("Sua equipe"), []);
  const data = useMemo(() => flowData(flow.nodes, flow.edges, sampleContext, name), [flow, name, sampleContext]);
  const detailsNode = detailsId ? (flow.nodes.find((node) => node.id === detailsId) ?? null) : null;
  /* O que rodou nesta tela, como os dados de execução do n8n: no editor, o teste do fluxo e os testes de passo (o mais
     novo vale; testar o fluxo limpa os de passo); em Execuções, a escolhida. Um passo novo não rodou e fica sem saída. */
  const sessionRun = readOnly ? execution : lastRun;
  const ran = useMemo(() => new Set([...(readOnly ? [] : Object.keys(stepResults)), ...(sessionRun?.steps.map((step) => step.nodeId).filter(Boolean) ?? [])]), [readOnly, stepResults, sessionRun]);
  const detailsResult = detailsId ? ((!readOnly ? stepResults[detailsId] : undefined) ?? sessionRun?.steps.find((step) => step.nodeId === detailsId) ?? null) : null;

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes(NODE_DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    const kind = event.dataTransfer.getData(NODE_DRAG_TYPE) as NodeKind | "";
    if (!kind || !(kind in nodeCatalog)) return;
    event.preventDefault();
    const position = screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    });
    addNode(kind, {
      ...(creating ?? { mode: "step" }),
      insert: undefined,
      from: undefined,
      at: { x: position.x - NODE_SIZE / 2, y: position.y - NODE_SIZE / 2 },
    });
  };

  const toggle = async () => {
    setToggling(true);
    if (dirty.current && !(await save())) {
      setToggling(false);
      return;
    }
    const result = await callAction(
      setAutomationStatusAction({
        id: automation.id,
        status: status === "active" ? "paused" : "active",
      }),
    );
    setToggling(false);
    if (!result.ok) {
      toast({
        title: "Não deu para ativar",
        description: result.error,
        tone: "danger",
      });
      return;
    }
    setStatus(result.automation.status);
    toast({
      title: result.automation.status === "active" ? "Automação ativa" : "Automação pausada",
      description: result.automation.status === "active" ? "Ela roda sozinha a partir de agora." : "O fluxo fica guardado, mas não roda.",
      tone: result.automation.status === "active" ? "success" : "neutral",
    });
  };

  /* A execução encenada no quadro: cada passo acende por um instante, a ligação que levou até ele muda de cor, e o
     nó fica com o resultado. Outro teste no meio cancela a encenação anterior. */
  const animateRun = useCallback(
    async (run: AutomationRun) => {
      const token = ++replayToken.current;
      const visited: string[] = [];
      let state: Replay = { nodes: {}, edges: {} };
      setReplay(state);
      for (const step of run.steps) {
        if (!step.nodeId) continue;
        const incoming = edges.filter((edge) => edge.target === step.nodeId && visited.includes(edge.source)).map((edge) => edge.id);
        state = {
          nodes: { ...state.nodes, [step.nodeId]: "running" },
          edges: {
            ...state.edges,
            ...Object.fromEntries(incoming.map((id) => [id, "active" as EdgeRunState])),
          },
        };
        setReplay(state);
        await sleep(STEP_PAUSE);
        if (replayToken.current !== token) return;
        const settled: EdgeRunState = step.status === "failed" ? "failed" : "done";
        state = {
          nodes: { ...state.nodes, [step.nodeId]: step.status },
          edges: {
            ...state.edges,
            ...Object.fromEntries(incoming.map((id) => [id, settled])),
          },
        };
        setReplay(state);
        visited.push(step.nodeId);
        await sleep(STEP_GAP);
        if (replayToken.current !== token) return;
      }
    },
    [edges],
  );

  const test = async () => {
    setTesting(true);
    if (dirty.current && !(await save())) {
      setTesting(false);
      return;
    }
    const result = await callAction(testAutomationAction({ id: automation.id }));
    if (!result.ok) {
      setTesting(false);
      toast({
        title: "Não deu para testar",
        description: result.error,
        tone: "danger",
      });
      return;
    }
    setRuns(result.automation.runs);
    setLastRun(result.run);
    setStepResults({});
    setLogStep(null);
    setLogsOpen(true);
    setDetailsId(null);
    await animateRun(result.run);
    setTesting(false);
    toast({
      title: result.run.status === "failed" ? "O teste parou num passo" : "Teste concluído",
      description: result.run.status === "failed" ? "Abra o passo com o selo vermelho para ver por quê." : "Os e-mails do fluxo foram para você, e não para o cliente.",
      tone: result.run.status === "failed" ? "warning" : "success",
    });
  };

  useFloatingActionsRegistration(
    mobile
      ? {
          primary: {
            label: testing ? "Testando" : "Testar fluxo",
            icon: <FlaskIcon />,
            loading: testing,
            onClick: () => void test(),
          },
          extras: [
            {
              label: "Adicionar passo",
              icon: <PlusIcon weight="bold" />,
              onClick: openCreator,
            },
          ],
          cancel: {
            label: "Voltar às automações",
            onClick: () => router.push("/automacoes" as Route),
          },
        }
      : null,
  );

  const statusMeta = automationStatuses[status];
  const saveLabel = saveState === "saving" ? "Salvando" : saveState === "error" ? "Não salvou" : saveState === "saved" && savedAt ? `Salvo às ${savedAt}` : "Salvo";

  return (
    <EditorActionsContext.Provider value={editorActions}>
      <CredentialsContext.Provider value={credentialsState}>
        {/* O "Testar fluxo" no topo fixo da casa, ao lado do Buscar, como a ação principal das outras telas (2026-12-06,
            a pedido). Só no Editor; no celular quem testa é a barra flutuante. */}
        {!readOnly && !mobile && (
          <HeaderSlot position="action">
            <HeaderAction label={testing ? "Testando" : "Testar fluxo"} icon={FlaskIcon} loading={testing} disabled={nodes.length === 0} onClick={() => void test()} />
          </HeaderSlot>
        )}
        <div className={styles.editor}>
          <header className={styles.bar}>
            <IconButton label="Voltar às automações" variant="ghost" size="sm" href="/automacoes">
              <ArrowLeftIcon />
            </IconButton>
            <nav className={styles.crumbs} aria-label="Onde a automação mora">
              <Link href="/automacoes" className={styles.crumb}>
                Automações
              </Link>
              <span className={styles.slash} aria-hidden="true">
                /
              </span>
              <input
                className={styles.nameInput}
                type="text"
                value={name}
                maxLength={automationLimits.name}
                aria-label="Nome da automação"
                placeholder="Nome da automação"
                onChange={(event) => {
                  setName(event.target.value);
                  touch();
                }}
              />
              <Badge tone={statusMeta.tone} size="sm" icon={<statusMeta.icon />} className={styles.statusBadge}>
                {statusMeta.label}
              </Badge>
            </nav>
            <Text as="span" variant="caption1" tone={saveState === "error" ? "danger" : "secondary"} className={styles.saveState} role="status">
              {saveLabel}
            </Text>
            <div className={styles.viewTabs} role="tablist" aria-label="Partes da automação">
              <button type="button" role="tab" className={styles.viewTab} aria-selected={view === "editor"} onClick={() => setView("editor")}>
                Editor
              </button>
              <button type="button" role="tab" className={styles.viewTab} aria-selected={view === "executions"} onClick={() => setView("executions")}>
                Execuções
              </button>
            </div>
            <div className={styles.barActions}>
              <Switch size="sm" checked={status === "active"} disabled={toggling} onChange={() => void toggle()}>
                <span className={styles.switchLabel}>{status === "active" ? "Ativa" : "Inativa"}</span>
              </Switch>
            </div>
          </header>

          <div className={styles.workspace} data-view={view}>
            {readOnly && (
              <ExecutionsList
                runs={runs}
                selected={execution?.id ?? null}
                onSelect={(id) => {
                  setExecutionId(id);
                  setLogStep(null);
                }}
              />
            )}

            <div className={styles.stage}>
              <section ref={canvasRef} className={styles.canvas} data-readonly={readOnly || undefined} aria-label={readOnly ? "Quadro da execução" : "Quadro do fluxo"}>
                <ReactFlow<CanvasNodeType, CanvasEdgeType>
                  onDragOver={readOnly ? undefined : onDragOver}
                  onDrop={readOnly ? undefined : onDrop}
                  nodes={shownNodes}
                  edges={shownEdges}
                  nodeTypes={nodeTypes}
                  edgeTypes={edgeTypes}
                  onNodesChange={onNodesChange}
                  onEdgesChange={onEdgesChange}
                  onConnect={onConnect}
                  onConnectEnd={onConnectEnd}
                  onNodeClick={(event, node) => {
                    // O "+" da saída e as ações do hover são botões dentro do nó: o clique neles não abre a janela.
                    if (event.target instanceof Element && event.target.closest("button")) return;
                    // Na execução, o clique escolhe o passo no painel de registros, como no n8n.
                    if (readOnly) {
                      setLogStep(node.id);
                      setLogsOpen(true);
                      return;
                    }
                    setDetailsId(node.id);
                  }}
                  onNodeDoubleClick={(_, node) => readOnly && setDetailsId(node.id)}
                  onPaneClick={() => setCreating(null)}
                  nodesDraggable={!readOnly}
                  nodesConnectable={!readOnly}
                  elementsSelectable={!readOnly}
                  isValidConnection={isValidConnection}
                  onInit={frame}
                  minZoom={0.25}
                  maxZoom={2}
                  snapToGrid
                  snapGrid={[20, 20]}
                  deleteKeyCode={readOnly ? null : ["Backspace", "Delete"]}
                  defaultEdgeOptions={{ type: "flow" }}
                  connectionRadius={44}
                  zoomOnDoubleClick={false}
                  proOptions={{ hideAttribution: true }}
                >
                  <Background variant={BackgroundVariant.Dots} gap={20} size={1.4} />
                </ReactFlow>

                {nodes.length === 0 && !readOnly && (
                  <div className={styles.emptyCanvas}>
                    <button type="button" className={styles.emptyAdd} aria-label="Adicionar o primeiro passo" onClick={openCreator}>
                      <PlusIcon aria-hidden="true" />
                    </button>
                    <Text variant="callout" weight="medium">
                      Adicionar o primeiro passo…
                    </Text>
                  </div>
                )}

                {readOnly && !execution && (
                  <div className={styles.emptyCanvas}>
                    <Text variant="callout" weight="medium">
                      Nenhuma execução para mostrar
                    </Text>
                    <Text variant="footnote" tone="secondary">
                      Quando o fluxo rodar, a execução aparece na lista e aqui no quadro.
                    </Text>
                  </div>
                )}

                {!readOnly && (
                  <div className={styles.canvasTools} role="toolbar" aria-orientation="vertical" aria-label="Passos">
                    <IconButton label="Adicionar passo (Tab)" variant="outline" size="sm" radius="md" onClick={openCreator}>
                      <PlusIcon />
                    </IconButton>
                    <IconButton label="Buscar passos" variant="outline" size="sm" radius="md" onClick={openCreator}>
                      <MagnifyingGlassIcon />
                    </IconButton>
                  </div>
                )}

                <div className={styles.controls} role="toolbar" aria-label="Ferramentas do quadro">
                  <IconButton label="Enquadrar o fluxo (1)" variant="outline" size="sm" radius="md" onClick={() => void fitView({ padding: 0.3, maxZoom: 1, duration: 300 })}>
                    <CornersOutIcon />
                  </IconButton>
                  <IconButton label="Aproximar (+)" variant="outline" size="sm" radius="md" onClick={() => void zoomIn({ duration: 200 })}>
                    <MagnifyingGlassPlusIcon />
                  </IconButton>
                  <IconButton label="Afastar (-)" variant="outline" size="sm" radius="md" onClick={() => void zoomOut({ duration: 200 })}>
                    <MagnifyingGlassMinusIcon />
                  </IconButton>
                  {!readOnly && (
                    <IconButton label="Organizar o fluxo" variant="outline" size="sm" radius="md" disabled={nodes.length < 2} onClick={tidy}>
                      <TreeStructureIcon />
                    </IconButton>
                  )}
                </div>
              </section>

              <LogsPanel
                run={logRun}
                open={logsOpen}
                onToggle={() => setLogsOpen((current) => !current)}
                onClear={
                  readOnly
                    ? undefined
                    : () => {
                        replayToken.current += 1;
                        setReplay(null);
                        setStepRuns({});
                        setStepResults({});
                        setLastRun(null);
                      }
                }
                nodes={flow.nodes}
                data={data}
                selected={logStep}
                onSelect={setLogStep}
                onOpen={readOnly ? (id) => setDetailsId(id) : undefined}
              />

              <NodeCreator open={creating !== null && !readOnly} mode={creating?.mode ?? "step"} onPick={(kind) => addNode(kind, creating)} onClose={() => setCreating(null)} />
            </div>
          </div>

          <NodeDetails
            node={detailsNode}
            nodes={flow.nodes}
            edges={flow.edges}
            data={data}
            result={detailsResult}
            ran={ran}
            testing={testing}
            onRunPrevious={() => void test()}
            onClose={() => setDetailsId(null)}
            onNavigate={(id) => setDetailsId(id)}
            onConfigure={updateConfig}
            onRename={renameNode}
            testingStep={testingStep !== null && testingStep === detailsId}
            onTestStep={() => detailsId && void testStep(detailsId)}
            preview={(text) => render(text, sampleContext)}
            onToggleDisabled={toggleDisabled}
            readOnly={readOnly}
            showData={!readOnly || execution?.mode === "test"}
          />
        </div>
      </CredentialsContext.Provider>
    </EditorActionsContext.Provider>
  );
}
