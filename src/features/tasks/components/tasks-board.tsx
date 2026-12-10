"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type Announcements,
  type ClientRect,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type ScreenReaderInstructions,
} from "@dnd-kit/core";
import { restrictToWindowEdges } from "@dnd-kit/modifiers";
import { ArrowCounterClockwiseIcon, FlagIcon, KanbanIcon, ListChecksIcon, PlusIcon, TableIcon, WarningCircleIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import dynamic from "next/dynamic";
import { startTransition, useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { useFloatingPagerRegistration } from "@/components/layout/floating-actions";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { useOpenedOnce } from "@/hooks/use-opened-once";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import type { DropdownSection } from "@/components/ui/dropdown-menu";
import { Text } from "@/components/ui/text";
import { saveStageOverrides, type StageOverrides } from "../board-cookie";
import {
  DEADLINE_PARAM,
  DEFAULT_COLUMN_SORT,
  OVERDUE_PARAM,
  PRIORITY_PARAM,
  QUERY_PARAM,
  TASK_PARAM,
  activeTasksFilters,
  clearedFilters,
  columnSortIcons,
  deadlineOptions,
  defaultQuery,
  priorityFilterLabels,
  priorityFilterValues,
  sortColumn,
  type TasksBoardData,
  type TasksColumnSort,
  type TasksQuery,
} from "../list-options";
import { stageHue, stageIcon, type TaskStage, type TaskStageId } from "../stages";
import { dueOf, priorityLabels, priorityTones } from "../labels";
import type { AppRecord } from "@/features/records/records";
import type { Task, TaskPerson } from "../summary";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/providers/toast-provider";
import { createTaskAction, deleteTaskAction, loadTaskAction, moveTaskAction, setProjectStagesAction } from "../actions";
import { changeTask, trackCreation } from "../changes";
import { searchTerms, taskMatches } from "../search";
import { CardEditContext, type CardEdit, type CardPatch } from "./card-edit";
import { DEFAULT_TASK_TITLE } from "../schemas";
import type { ProjectHue } from "@/features/projects/summary";
import type { ProjectGlyph } from "../tree";
import { StagesDialog } from "./stages-dialog";
import { TaskCard } from "./task-card";
import { kanbanStyles } from "@/components/ui/kanban";
import { TaskColumn } from "./task-column";
import { TaskCreated } from "./task-created";
import { TaskMenu } from "./task-menu";
import type { TaskProjectOption } from "./task-dialog";
import styles from "./tasks-board.module.css";
import { callAction } from "@/lib/action";
import { randomId } from "@/lib/utils/id";

/* A janela da tarefa entra por importação dinâmica, montada só na primeira abertura (varredura de peso de
   2026-09-21): o quadro desenha as colunas e os cartões sem ela. */
const loadTaskDialog = () => import("./task-dialog");
const TaskDialog = dynamic(() => loadTaskDialog().then((module) => module.TaskDialog), { loading: () => null });

export type TasksBoardProps = {
  board: TasksBoardData;
  query: TasksQuery;
  /** O que o cookie guardou de decidido em cada etapa, para o quadro nascer do jeito que a pessoa deixou. */
  collapsed: StageOverrides;
  /** Onde o filtro é escrito: `/tarefas`, ou `/tarefas/<slug>` na página de um projeto. */
  basePath: string;
  /** Quem pode assumir uma tarefa, para os seletores da janela; sem a equipe, valem as pessoas da tarefa. */
  team?: TaskPerson[];
  /** Quem está vendo, para a ficha. */
  viewer?: TaskPerson;
  /** A tarefa que o endereço pede aberta (`?tarefa=`), pelo identificador ou pelo id. */
  openTask?: string;
  /** O índice do que existe na aplicação, para vincular e para marcar no comentário. */
  records?: AppRecord[];
  /** O projeto deste quadro; nulo no balde de tarefas soltas, que é o que `/tarefas` mostra. */
  projectId?: string | null;
  /** Para onde a tarefa pode ir quando o quadro não é de um projeto; vazio esconde o campo na ficha. */
  projects?: TaskProjectOption[];
  /** O catálogo de etapas da equipe: o que se pode ligar no quadro, editar, criar e apagar. */
  stages: TaskStage[];
  /** As etapas que este projeto escolheu; vazio é o projeto que acompanha o catálogo da equipe. */
  projectStages?: TaskStage[];
  /** O projeto deste quadro, para trocar a cor e o glifo dele aqui mesmo. */
  project?: { id: string; name: string; hue: ProjectHue; glyph: ProjectGlyph } | null;
};

/** Quanto o campo espera parar de digitar antes de refazer a busca no servidor. */
const TYPING_PAUSE = 320;

/**
 * Quanto o ponteiro precisa andar para o gesto virar arraste (2026-09-10): o cartão inteiro é a alça **e** o
 * botão que abre a ficha, então sem essa folga um clique com a mão trêmula abriria um arraste de um pixel e
 * comeria o clique.
 */
const DRAG_START = 6;

/**
 * Pelo teclado, as setas andam **de etapa em etapa**, e não de 25 em 25 pixels, que é o padrão do sensor: com
 * colunas de 19rem, uma seta não saía do lugar e mover uma tarefa pediria doze toques. A conta é feita sobre
 * os retângulos que o próprio arraste já mediu, ordenados como estão na tela, então ela vale igual com etapa
 * recolhida no meio do caminho.
 */
const byStage: KeyboardCoordinateGetter = (event, { context, currentCoordinates }) => {
  const step = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
  if (step === 0) return undefined;
  event.preventDefault();

  const rails = context.droppableContainers
    .getEnabled()
    .map((container) => ({ id: container.id, rect: context.droppableRects.get(container.id) }))
    .filter((entry): entry is { id: string | number; rect: ClientRect } => Boolean(entry.rect))
    .sort((a, b) => a.rect.left - b.rect.left);
  if (rails.length === 0) return undefined;

  /* De onde se parte: a etapa sob o cartão, ou a que contém o ponto em que ele está. */
  const from = rails.findIndex((rail) =>
    context.over ? rail.id === context.over.id : currentCoordinates.x >= rail.rect.left && currentCoordinates.x <= rail.rect.right,
  );
  const next = rails[Math.min(rails.length - 1, Math.max(0, (from < 0 ? 0 : from) + step))];
  return { x: next.rect.left + next.rect.width / 2, y: currentCoordinates.y };
};

/* Enter abre a ficha da tarefa, então quem pega o cartão é o Espaço. */
const screenReaderInstructions: ScreenReaderInstructions = {
  draggable:
    "Para mover a tarefa de etapa, aperte Espaço. Use as setas para escolher a etapa e aperte Espaço de novo para soltar. Esc cancela. Enter abre a tarefa.",
};

/* No celular o quadro não arrasta, e a concha do `DndContext` fica montada sem sensor nenhum: ela segue
   servindo o `DragOverlay` e os avisos de leitor de tela sem escutar o toque, que ali é da rolagem. */

/* Toda coluna abre na ordem padrão da casa, o prazo; o que a pessoa escolher fica aqui, por etapa. Sem lista
   fechada de etapas, o mapa nasce vazio e quem não está nele usa o padrão. */
type ColumnSorts = Record<TaskStageId, TasksColumnSort>;

type View = "board" | "table";

/** Quantos rostos a linha da tabela mostra antes de resumir o resto, o mesmo do cartão. */
const SHOWN_FACES = 3;

const priorityOrder: Task["priority"][] = ["urgent", "high", "normal", "low"];

// O quadro de tarefas: a barra de busca e filtros em cima, como em toda tela da aplicação, e embaixo o
// trilho com as cinco etapas. O filtro vive na URL e quem faz o trabalho é o servidor, então a página é
// compartilhável e volta igual pelo histórico do navegador; aqui ficam só a espera do campo de busca, o
// filtro adiantado, a ordem de cada coluna e quais etapas estão recolhidas.
//
// A ficha da tarefa é **uma só para o quadro inteiro**, guardando quem está aberto, e não uma por cartão:
// com vinte e quatro cartões seriam vinte e quatro janelas montadas, que é a mesma decisão da gaveta da base
// de clientes.
export function TasksBoard({ board, query, collapsed: saved, basePath, team, viewer, openTask, records, projectId = null, projects, stages, projectStages, project }: TasksBoardProps) {
  const dragContextId = useId();
  const router = useRouter();
  const { toast } = useToast();

  const [search, setSearch] = useState(query.search);
  // O filtro em vigor na tela, adiantado: a escolha marca na hora e a URL vai atrás, senão o check só
  // aparecia quando o servidor devolvia o quadro. Quando a resposta chega, o que veio da URL passa a valer,
  // ajustado durante o render, que é como o React pede para reagir a prop nova.
  const [live, setLive] = useState(query);
  const [seen, setSeen] = useState(query);
  if (seen !== query) {
    setSeen(query);
    setLive(query);
  }
  const [overrides, setOverrides] = useState<StageOverrides>(saved);
  const [sorts, setSorts] = useState<ColumnSorts>({});
  /* A ficha que o endereço pede já nasce aberta, se a tarefa está no quadro; se não está (outro filtro, outro
     quadro), ela é buscada pelo id logo abaixo. */
  const [open, setOpen] = useState<Task | null>(() =>
    openTask ? (board.columns.flatMap((column) => column.tasks).find((task) => task.reference === openTask || task.id === openTask) ?? null) : null,
  );

  useEffect(() => {
    if (!openTask || open) return;
    let alive = true;
    void loadTaskAction(openTask).then((task) => {
      if (alive && task) setOpen(task);
    });
    return () => {
      alive = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Cada tarefa tem endereço (2026-09-22, a pedido): abrir a ficha escreve `?tarefa=` com o identificador que a
   * pessoa lê, e fechar tira. É o histórico do navegador, e não uma navegação: a ficha abre na hora e o quadro
   * não é pedido de novo ao servidor. O link copiado da barra abre a mesma tarefa em outra aba ou aparelho.
   */
  const writeTaskParam = (value: string | null) => {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(TASK_PARAM, value);
    else url.searchParams.delete(TASK_PARAM);
    /* `null`, e não o estado atual (2026-09-23, correção do recarregar ao abrir): o estado atual carrega a
       marca interna do Next, e com ela o Next toma a troca como dele e não sincroniza o roteador, que segue
       achando que está no endereço antigo. Com `null` ele copia o que precisa e só atualiza a URL. */
    window.history.replaceState(null, "", url);
  };

  const showTask = (task: Task) => {
    openId.current = task.id;
    setOpen(task);
    writeTaskParam(task.reference && task.reference !== "Nova" ? task.reference : task.id);
  };
  /* A janela nasce só na primeira abertura, e segue montada depois, para a saída animar. */
  const taskReady = useOpenedOnce(open !== null);

  /* A exclusão, no desenho das outras telas: o leque do cartão pede, a janela da casa pergunta, e só então a
     action grava. */
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  /**
   * Criar uma tarefa é pôr a tarefa no lugar e abrir a ficha dela (2026-09-22, a pedido: "ao invés de abrir
   * um modal independente, ele já abrir a visualização de uma tarefa mesmo, e lá de dentro ele vai
   * preenchendo"). O formulário à parte saiu: ele pedia oito campos antes de deixar a tarefa existir, e quem
   * cria uma tarefa no meio de uma reunião quer o cartão no quadro agora e os detalhes depois.
   *
   * A tarefa nasce com o nome padrão e o prazo de hoje, e a ficha grava sozinha o que for preenchido.
   */
  /* As tarefas criadas nesta tela que o servidor ainda não mandou de volta: o cartão aparece na coluna na
     hora, e some daqui quando o quadro se refaz com ele dentro. */
  const [added, setAdded] = useState<Task[]>([]);
  /* O retorno de tarefa criada, com o código que o banco deu a ela. */
  const [celebrated, setCelebrated] = useState<{ id: string; reference: string } | null>(null);
  const clearCelebrated = useCallback(() => setCelebrated(null), []);
  /* A tarefa que acabou de ser arrastada para uma etapa que conclui, enquanto o cartão dela mostra o check. */
  const [finished, setFinished] = useState<string | null>(null);
  const clearFinished = useCallback(() => setFinished(null), []);
  const pendingCelebration = useRef<{ id: string; reference: string } | null>(null);
  /* Qual ficha está aberta, lida fora do desenho: a confirmação da criação chega depois, por promessa. */
  const openId = useRef<string | null>(null);
  /* Algo foi gravado desde a última vez que o quadro veio do servidor: ele se refaz quando a ficha fecha. */
  const dirty = useRef(false);
  const markDirty = useCallback(() => {
    dirty.current = true;
  }, []);

  /**
   * O que a ficha aberta mudou, por tarefa, até o quadro voltar do servidor (2026-09-22, a pedido de o cartão
   * refletir na hora): título, etiquetas, prazo, responsável, vínculos e subtarefas aparecem no cartão
   * enquanto a pessoa mexe. Quando o quadro novo chega, ele já traz tudo isso, e a camada sai.
   */
  const [edited, setEdited] = useState<Record<string, Task>>({});
  const [seenBoard, setSeenBoard] = useState(board);
  if (seenBoard !== board) {
    setSeenBoard(board);
    setEdited({});
  }
  const trackDraft = useCallback((task: Task) => setEdited((current) => (current[task.id] === task ? current : { ...current, [task.id]: task })), []);

  /**
   * A troca feita no próprio cartão (2026-09-23, a pedido): aparece na hora pela mesma camada da ficha, e a
   * mudança vai ao servidor por trás. Recusada, o cartão volta ao que era e o aviso diz por quê.
   */
  const editCard = useCallback(
    (task: Task, patch: CardPatch) => {
      trackDraft({ ...task, ...patch });
      const change = patch.priority
        ? ({ op: "priority", priority: patch.priority } as const)
        : patch.dueDate
          ? ({ op: "due", dueDate: patch.dueDate } as const)
          : patch.tags
          ? ({ op: "tags", tags: patch.tags } as const)
          : ({ op: "people", userIds: (patch.people ?? []).flatMap((person) => (person.id && person.id !== task.owner.id ? [person.id] : [])) } as const);
      void changeTask(task.id, change).then((result) => {
        if (result.ok) return router.refresh();
        trackDraft(task);
        toast({ title: "Não deu para salvar a tarefa", description: result.error, tone: "danger" });
      });
    },
    [router, toast, trackDraft],
  );
  const cardEdit = useMemo<CardEdit>(() => ({ team: team ?? [], edit: editCard }), [team, editCard]);

  /**
   * A tarefa nasce **na hora** (2026-09-22, a pedido de tudo responder no mesmo segundo): o id sai daqui, a
   * ficha abre com a tarefa montada na tela, e o banco grava por trás. As gravações da ficha esperam essa
   * criação terminar, então nada se perde se a pessoa sair digitando antes da resposta.
   */
  const createTask = (stage: TaskStage) => {
    const id = randomId();
    const slug = basePath.split("/").at(2);
    const task: Task = {
      id,
      reference: "Nova",
      title: DEFAULT_TASK_TITLE,
      description: "",
      descriptionDoc: null,
      dueDate: format(new Date(), "yyyy-MM-dd"),
      stage,
      priority: "normal",
      owner: { name: "Sem responsável", avatarUrl: null },
      people: [],
      project: projectId && project && slug ? { id: projectId, name: project.name, reference: "", slug } : undefined,
      links: [],
      tags: [],
      subtasks: [],
      attachments: [],
      activity: [],
      loaded: true,
    };

    setAdded((current) => [...current, task]);
    showTask(task);
    dirty.current = true;
    if (overrides[stage.id] === true || (overrides[stage.id] === undefined && countOf(stage.id) === 0)) changeCollapsed(stage.id, false);

    const created = callAction(createTaskAction({ id, projectId, stageId: stage.id }));
    trackCreation(id, created);
    void created.then((result) => {
      if (!result.ok) {
        setAdded((current) => current.filter((entry) => entry.id !== id));
        setOpen((current) => (current?.id === id ? null : current));
        toast({ title: "Não deu para criar a tarefa", description: result.error, tone: "danger" });
        return;
      }
      const reference = result.reference ?? task.reference;
      /* O aviso espera a ficha da tarefa nova fechar, para não atrapalhar quem está preenchendo; se ela já
         fechou, ele aparece agora. */
      if (openId.current === id) pendingCelebration.current = { id, reference };
      else setCelebrated({ id, reference });
      setAdded((current) => current.map((entry) => (entry.id === id ? { ...entry, reference } : entry)));
      setOpen((current) => {
        if (current?.id !== id) return current;
        writeTaskParam(reference);
        return { ...current, reference };
      });
    });
  };

  /* Ao fechar a ficha, o quadro vem de novo do servidor só se algo mudou, e em transição: a tela segue
     respondendo enquanto a resposta chega. */
  const closeTask = () => {
    const waiting = pendingCelebration.current;
    if (waiting && waiting.id === openId.current) setCelebrated(waiting);
    pendingCelebration.current = null;
    openId.current = null;
    setOpen(null);
    writeTaskParam(null);
    if (!dirty.current) return;
    dirty.current = false;
    startTransition(() => router.refresh());
  };
  /* A etapa que vai sair do quadro, esperando a confirmação: as tarefas dela ficam no banco e voltam quando a
     etapa voltar, mas somem da vista, e isso merece a pergunta. */
  /** A janela das etapas e a da cor, abertas pela barra. */
  const [arranging, setArranging] = useState(false);
  const [removingStage, setRemovingStage] = useState<TaskStage | null>(null);
  const [removingStageBusy, setRemovingStageBusy] = useState(false);
  const [hiddenStages, setHiddenStages] = useState<TaskStageId[]>([]);

  const removeStage = async () => {
    if (!removingStage || !projectId) return;
    const target = removingStage;
    setHiddenStages((current) => [...new Set([...current, target.id])]);
    setRemovingStage(null);
    setRemovingStageBusy(true);
    const result = await callAction(
      setProjectStagesAction({ id: projectId, stageIds: board.columns.map((column) => column.stage.id).filter((id) => id !== target.id) }),
    );
    setRemovingStageBusy(false);
    if (!result.ok) {
      setHiddenStages((current) => current.filter((id) => id !== target.id));
      toast({ title: "Não deu para tirar a etapa", description: result.error, tone: "danger" });
      return;
    }
    toast({ title: "Etapa retirada", description: `${target.name} saiu do quadro. Ligue de novo em Etapas quando quiser.`, tone: "success" });
  };
  const [removing, setRemoving] = useState(false);

  const removeTask = async () => {
    if (!deleting) return;
    const target = deleting;
    setHidden((current) => [...new Set([...current, target.id])]);
    setDeleting(null);
    setOpen((current) => (current?.id === target.id ? null : current));
    setRemoving(true);
    const result = await callAction(deleteTaskAction(target.id));
    setRemoving(false);

    if (!result.ok) {
      setHidden((current) => current.filter((id) => id !== target.id));
      toast({ title: "Não deu para excluir", description: result.error, tone: "danger" });
      return;
    }

    toast({ title: "Tarefa excluída", description: `${target.title} saiu do quadro.`, tone: "success" });
  };

  /**
   * No celular o cartão **não se arrasta** (2026-09-11, a pedido): a coluna ocupa quase a tela inteira e o
   * trilho rola na horizontal, então o mesmo gesto servia para arrastar o cartão e para passar de etapa, e
   * quem só queria ver a coluna seguinte saía carregando uma tarefa. Quem move ali é a ficha da tarefa e o
   * "Mover para" do leque do cartão, que valem no toque e no teclado.
   */
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [view, setView] = useState<View>("board");
  const asTable = view === "table" && !mobile;
  /**
   * Para onde cada tarefa foi arrastada, por id (2026-09-10, a pedido). É um mapa de destinos, e não uma
   * cópia da lista: o quadro em si continua vindo do servidor a cada filtro, e uma cópia sairia de sincronia
   * na primeira busca. **Vale só na tela**, como o resto do que a ficha muda; quem ligar a tabela troca este
   * `setMoved` por uma Server Action com o mesmo par (tarefa, etapa).
   */
  const [moved, setMoved] = useState<Record<string, TaskStageId>>({});
  /** A tarefa na mão, para o cartão que flutua sob o ponteiro e para saber de onde ela saiu. */
  const [dragging, setDragging] = useState<{ task: Task; from: TaskStage } | null>(null);
  /** Em que coluna ela cairia agora, para a etapa acender e abrir o lugar dele. */
  const [landing, setLanding] = useState<TaskStageId | null>(null);
  const typing = useRef<number | undefined>(undefined);
  /** O trilho, para a barra flutuante levar o quadro até a etapa escolhida e para saber qual está à vista. */
  const rail = useRef<HTMLDivElement>(null);
  /** Qual etapa está no centro da tela agora, contada de 1, como a barra de paginação conta páginas. */
  const [stagePage, setStagePage] = useState(1);

  useEffect(() => () => window.clearTimeout(typing.current), []);

  /* O quadro existe para abrir tarefas: o código da janela desce assim que a tela fica ociosa, e a primeira
     abertura não espera pelo arquivo (2026-10-25). */
  useEffect(() => {
    const idle = window.setTimeout(() => void loadTaskDialog(), 1200);
    return () => window.clearTimeout(idle);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: DRAG_START } }),
    useSensor(KeyboardSensor, { coordinateGetter: byStage }),
  );

  const go = useCallback(
    (next: Partial<TasksQuery>) => {
      const merged = { ...live, ...next };
      setLive(merged);
      const params = new URLSearchParams();
      if (merged.search) params.set(QUERY_PARAM, merged.search);
      if (merged.priority !== defaultQuery.priority) params.set(PRIORITY_PARAM, merged.priority);
      if (merged.deadline !== defaultQuery.deadline) params.set(DEADLINE_PARAM, merged.deadline);
      if (merged.overdue) params.set(OVERDUE_PARAM, "1");

      const search = params.toString();
      startTransition(() => router.replace((search ? `${basePath}?${search}` : basePath) as Route, { scroll: false }));
    },
    [live, router, basePath],
  );

  // Cada tecla refaz o quadro no servidor, então o campo espera a pessoa parar de digitar: sem isso seria
  // uma ida ao servidor por letra.
  const onSearch = (value: string) => {
    setSearch(value);
    window.clearTimeout(typing.current);
    typing.current = window.setTimeout(() => go({ search: value }), TYPING_PAUSE);
  };

  /**
   * **Etapa vazia nasce fechada** (2026-09-10, a pedido): numa lista de oito etapas, as que não têm nada só
   * empurravam as que têm para fora da vista, e o quadro abria pedindo rolagem para nada. O que a pessoa
   * decide no clique vale mais que o padrão e vai para o cookie, então abrir uma vazia sobrevive à recarga e
   * fechar uma cheia também.
   */
  /* Desde 2026-09-23 a vazia nasce **aberta**, como na referência: é nela que o "Adicionar tarefa" mora, e
     fechada ela escondia justamente o convite. Quem fechou uma continua com ela fechada, pelo cookie. */
  const isCollapsed = (stage: TaskStageId) => overrides[stage] ?? false;

  const changeCollapsed = (stage: TaskStageId, on: boolean) => {
    const next = { ...overrides, [stage]: on };
    setOverrides(next);
    saveStageOverrides(next);
  };

  const changeSort = (stage: TaskStageId, sort: TasksColumnSort) => setSorts((current) => ({ ...current, [stage]: sort }));

  /**
   * As colunas como elas estão na tela: as do servidor com os destinos do arraste aplicados. A tarefa entra
   * na coluna de destino e sai da de origem, e a ordem de dentro segue sendo a que a coluna escolheu, porque
   * é ela quem manda na pilha; arrastar muda a etapa, e não o lugar na fila.
   */
  const arranged = useMemo(() => {
    const served = new Set(board.columns.flatMap((column) => column.tasks.map((task) => task.id)));
    const fresh = added.filter((task) => !served.has(task.id));
    const visibleColumns = board.columns
      .filter((column) => !hiddenStages.includes(column.stage.id))
      .map((column) => {
        const mine = fresh.filter((task) => task.stage.id === column.stage.id);
        const tasks = mine.length > 0 ? [...column.tasks, ...mine] : column.tasks;
        /* A coluna é a do servidor; o conteúdo do cartão é o que a ficha mudou. */
        const shown = Object.keys(edited).length > 0 ? tasks.map((task) => (edited[task.id] ? { ...edited[task.id], stage: task.stage } : task)) : tasks;
        return shown === column.tasks ? column : { ...column, tasks: shown };
      });
    if (Object.keys(moved).length === 0 && hidden.length === 0) return visibleColumns;
    const known = new Map(visibleColumns.map((column) => [column.stage.id, column.stage]));
    const piles = new Map<TaskStageId, Task[]>(visibleColumns.map((column) => [column.stage.id, []]));
    for (const column of visibleColumns) {
      for (const task of column.tasks) {
        if (hidden.includes(task.id)) continue;
        const to = moved[task.id];
        /* Destino que este quadro não tem (o filtro mudou, o projeto é outro) fica de fora: a tarefa
           continua onde o servidor a pôs. */
        const target = (to && known.get(to)) || column.stage;
        piles.get(target.id)?.push(target.id === task.stage.id ? task : { ...task, stage: target });
      }
    }
    return visibleColumns.map((column) => ({ ...column, tasks: piles.get(column.stage.id) ?? [] }));
  }, [board.columns, moved, hidden, hiddenStages, added, edited]);

  /* A busca filtra na tela enquanto a pessoa digita (2026-09-23), com a mesma regra do servidor: o quadro
     encolhe na hora, e a volta do servidor só completa o que o recorte anterior não tinha. O valor adiado
     deixa a tecla responder antes de a lista redesenhar. */
  const typed = useDeferredValue(search);
  const columns = useMemo(() => {
    const terms = searchTerms(typed);
    if (terms.length === 0) return arranged;
    return arranged.map((column) => {
      const tasks = column.tasks.filter((task) => taskMatches(task, terms));
      return tasks.length === column.tasks.length ? column : { ...column, tasks };
    });
  }, [arranged, typed]);

  /**
   * Qual coluna está centrada, lida da rolagem do próprio trilho: a barra mostra "3/8" e as setas andam a
   * partir dali, então o número precisa acompanhar o dedo, e não só o toque na seta. A conta é a distância
   * do centro da tela ao centro de cada coluna, que é a mesma medida que o encaixe usa, então ela vale
   * igual com etapa recolhida no meio do caminho, que é mais estreita que as outras.
   *
   * Só no celular: acima disso o trilho mostra várias colunas e "a coluna em vigor" não quer dizer nada.
   */
  useEffect(() => {
    const node = rail.current;
    if (!node || !mobile) return;

    const read = () => {
      const middle = node.scrollLeft + node.clientWidth / 2;
      const columns = Array.from(node.children) as HTMLElement[];
      let nearest = 0;
      let best = Infinity;
      columns.forEach((column, index) => {
        const distance = Math.abs(column.offsetLeft + column.offsetWidth / 2 - middle);
        if (distance < best) {
          best = distance;
          nearest = index;
        }
      });
      /* Só quando muda de verdade: `read` roda a cada quadro da rolagem, e marcar o mesmo número de novo
         redesenharia o quadro inteiro dezenas de vezes no meio de um gesto de dedo. */
      setStagePage((current) => (current === nearest + 1 ? current : nearest + 1));
    };

    read();
    node.addEventListener("scroll", read, { passive: true });
    return () => node.removeEventListener("scroll", read);
  }, [mobile, columns.length, board.matched]);

  /* Levar o quadro até a etapa que a barra pediu: o trilho rola até ela ficar no centro, que é onde o
     encaixe a deixaria de qualquer jeito. */
  const goToStage = (page: number) => {
    const node = rail.current;
    const column = node?.children[page - 1] as HTMLElement | undefined;
    if (!node || !column) return;
    node.scrollTo({ left: column.offsetLeft + column.offsetWidth / 2 - node.clientWidth / 2, behavior: "smooth" });
  };

  const onDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as { task?: Task; stage?: TaskStage } | undefined;
    if (data?.task && data.stage) setDragging({ task: data.task, from: data.stage });
  };

  /* Enquanto o cartão está no ar, a etapa sob ele acende; a de origem não, porque soltar ali não é mover. */
  const onDragOver = (event: { over: { id: string | number } | null }) => {
    const over = event.over?.id;
    setLanding(typeof over === "string" && over !== dragging?.from.id ? over : null);
  };

  /**
   * Levar uma tarefa para outra etapa, venha o pedido de onde vier: do arraste, do "Mover para" do leque do
   * cartão ou da ficha. Fica num lugar só porque a etapa de destino recolhida precisa abrir nos três casos,
   * senão a tarefa some no trilho fechado logo depois de a pessoa mandar ela para lá.
   */
  const moveTask = (task: Task, to: TaskStage, from: TaskStage, persist = true) => {
    if (to.id === from.id) return;
    setMoved((current) => ({ ...current, [task.id]: to.id }));
    if (overrides[to.id] === true || (overrides[to.id] === undefined && countOf(to.id) === 0)) changeCollapsed(to.id, false);
    dirty.current = true;
    /* Da ficha quem grava é o salvar dela, que já leva a etapa; do quadro, grava aqui, e o cartão volta para
       onde estava se o banco recusar. */
    if (!persist) return;
    void callAction(moveTaskAction({ id: task.id, stageId: to.id, position: countOf(to.id) })).then((result) => {
      if (result.ok) return;
      setMoved((current) => ({ ...current, [task.id]: from.id }));
      toast({ title: "Não deu para mover a tarefa", description: result.error, tone: "danger" });
    });
  };

  const stageOf = (id: string | number | undefined) => columns.find((column) => column.stage.id === id)?.stage;

  const onDragEnd = (event: DragEndEvent) => {
    const to = stageOf(event.over?.id);
    const task = dragging?.task;
    const from = dragging?.from;
    setDragging(null);
    setLanding(null);
    if (!task || !to || !from) return;
    /* Só o arraste até uma etapa que conclui acende o check no cartão; mover pelo menu ou pela ficha não. */
    if (to.id !== from.id && to.kind === "done" && from.kind !== "done") setFinished(task.id);
    moveTask(task, to, from);
  };

  const countOf = (stage: TaskStageId) => columns.find((column) => column.stage.id === stage)?.tasks.length ?? 0;

  /* O que o leitor de tela ouve em cada passo do gesto, nas palavras da casa. */
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Pegou ${nameOf(active.id)}. Use as setas para escolher a etapa.`,
    onDragOver: ({ over }) => (over ? `Sobre a etapa ${stageOf(over.id)?.name ?? ""}.` : "Fora das etapas."),
    onDragEnd: ({ active, over }) =>
      over ? `${nameOf(active.id)} foi para ${stageOf(over.id)?.name ?? ""}.` : `${nameOf(active.id)} ficou onde estava.`,
    onDragCancel: ({ active }) => `Arraste de ${nameOf(active.id)} cancelado.`,
  };

  const nameOf = (id: string | number) =>
    columns.flatMap((column) => column.tasks).find((task) => task.id === id)?.title ?? "a tarefa";

  const active = activeTasksFilters(live);
  /* Sem busca e sem filtro, um quadro vazio quer dizer quadro sem tarefa nenhuma. */
  const filtering = Boolean(live.search) || active.length > 0;
  const clearAll = () => {
    setSearch("");
    go({ ...clearedFilters, search: "" });
  };

  /* A tabela lê as mesmas colunas do quadro, na ordem das etapas e na ordem que cada coluna escolheu. */
  const boardStages = board.columns.map((column) => column.stage);
  const tableRows = useMemo(() => columns.flatMap((column) => sortColumn(column.tasks, sorts[column.stage.id] ?? DEFAULT_COLUMN_SORT)), [columns, sorts]);
  const stagePosition = new Map(columns.map((column, index) => [column.stage.id, index]));

  const tableColumns: DataTableColumn<Task>[] = [
    {
      id: "title",
      header: "Tarefa",
      sortable: true,
      sortValue: (task) => task.title,
      cell: (task) => <DataTableTitle title={task.title} caption={task.project ? `${task.project.name} / ${task.reference}` : task.reference} onClick={() => showTask(task)} />,
    },
    {
      id: "stage",
      header: "Etapa",
      sortable: true,
      sortValue: (task) => stagePosition.get(task.stage.id) ?? 99,
      cell: (task) => {
        const Glyph = stageIcon(task.stage);
        return (
          <Badge size="sm" hue={stageHue(task.stage)} icon={<Glyph />}>
            {task.stage.name}
          </Badge>
        );
      },
    },
    {
      id: "priority",
      header: "Prioridade",
      hideBelow: "md",
      sortable: true,
      sortValue: (task) => priorityOrder.indexOf(task.priority),
      cell: (task) => (
        <Badge tone={priorityTones[task.priority]} size="sm" icon={<FlagIcon />}>
          {priorityLabels[task.priority]}
        </Badge>
      ),
    },
    {
      id: "due",
      header: "Prazo",
      sortable: true,
      sortValue: (task) => task.dueDate,
      cell: (task) => {
        const due = dueOf(task);
        return (
          <Badge tone={due.tone} size="sm">
            {due.label}
          </Badge>
        );
      },
    },
    {
      id: "people",
      header: "Envolvidos",
      hideBelow: "lg",
      cell: (task) => {
        const faces = task.people.slice(0, SHOWN_FACES);
        const rest = task.people.length - faces.length;
        if (faces.length === 0) {
          return (
            <Text as="span" variant="footnote" tone="tertiary">
              Ninguém
            </Text>
          );
        }
        return (
          <span className={styles.people} title={task.people.map((person) => person.name).join(", ")}>
            <AvatarGroup>
              {faces.map((person) => (
                <Avatar key={person.name} name={person.name} src={person.avatarUrl ?? undefined} size="xs" />
              ))}
            </AvatarGroup>
            {rest > 0 && (
              <Text as="span" variant="caption1" tone="secondary">
                +{rest}
              </Text>
            )}
          </span>
        );
      },
    },
  ];

  const notFound = (
    <EmptyState
      icon={ListChecksIcon}
      title="Nenhuma tarefa encontrada"
      description="Nada bateu com o que você procurou. Tente outro título, etiqueta ou nome de quem está envolvido, ou limpe a busca."
    >
      <Button variant="secondary" size="sm" radius="md" iconStart={<ArrowCounterClockwiseIcon />} onClick={clearAll}>
        Limpar busca
      </Button>
    </EmptyState>
  );

  const tableMenu = (task: Task) => (
    <TaskMenu task={task} onOpen={() => showTask(task)} stages={boardStages} onMove={(stage) => moveTask(task, stage, task.stage)} onDelete={() => setDeleting(task)} />
  );

  /**
   * O quadro pendura a **navegação das etapas** na barra flutuante do celular (2026-09-11, a pedido), pelo
   * modo de paginação que a barra já tem: anterior, "3/8" e próxima, no lugar da busca e do sino. É o encaixe
   * certo aqui porque no celular só uma etapa cabe na tela de cada vez, e sem isso a única forma de chegar na
   * oitava coluna era arrastar o trilho sete vezes às cegas, sem saber quantas faltam.
   *
   * As ações de janela ficam para a ficha, que é janela de verdade: numa tela de lista o X da barra não tem
   * para onde sair. E a paginação some sozinha quando a ficha abre, porque janela manda na lista, então as
   * duas nunca disputam a barra.
   */
  useFloatingPagerRegistration(
    mobile && board.matched > 0 && columns.length > 1
      ? { page: stagePage, pageCount: columns.length, onPageChange: goToStage, label: "Etapas do quadro" }
      : null,
  );

  /* O menu de filtros, tudo num lugar só: prioridade e prazo em escolha única, marcadas pelo check, e "só
     atrasadas" em interruptor, porque é sim ou não. Cada escolha vale na hora e não fecha o menu, porque a
     pessoa costuma ajustar mais de uma coisa antes de sair; limpar volta tudo ao padrão e só aparece com
     algo em vigor. */
  const filterSections: DropdownSection[] = [
    {
      id: "priority",
      label: "Prioridade",
      items: priorityFilterValues.map((value) => ({
        id: `priority-${value}`,
        label: priorityFilterLabels[value],
        selected: live.priority === value,
        keepOpen: true,
        onSelect: () => go({ priority: value }),
      })),
    },
    {
      id: "deadline",
      label: "Prazo",
      items: deadlineOptions.map((option) => ({
        id: `deadline-${option.value}`,
        label: option.label,
        icon: columnSortIcons.deadline,
        selected: live.deadline === option.value,
        keepOpen: true,
        onSelect: () => go({ deadline: option.value }),
      })),
    },
    {
      id: "state",
      label: "Situação",
      items: [
        {
          kind: "toggle",
          id: "overdue",
          label: "Só atrasadas",
          icon: WarningCircleIcon,
          checked: live.overdue,
          onChange: (overdue) => go({ overdue }),
        },
      ],
    },
    ...(active.length > 0
      ? [{ id: "reset", items: [{ id: "reset", label: "Limpar filtros", icon: ArrowCounterClockwiseIcon, onSelect: () => go(clearedFilters) }] }]
      : []),
  ];

  return (
    <CardEditContext.Provider value={cardEdit}>
    <div className={styles.board}>
      <PageToolbar
        search={{ value: search, onChange: onSearch, placeholder: "Buscar tarefas", label: "Buscar tarefa" }}
        filters={filterSections}
        activeFilters={active.map((filter) => ({ id: filter.id, label: filter.label, icon: filter.icon, onClear: () => go(filter.clear) }))}
        view={{
          value: view,
          onChange: (next) => setView(next === "table" ? "table" : "board"),
          label: "Jeito de ver as tarefas",
          options: [
            { value: "board", label: "Quadro", icon: <KanbanIcon /> },
            { value: "table", label: "Tabela", icon: <TableIcon /> },
          ],
        }}
        action={<HeaderAction label="Nova tarefa" onClick={() => createTask(columns[0]?.stage ?? stages[0])} />}
      />

      {/* Busca sem resultado troca o trilho pela frase: colunas vazias lado a lado leriam como quadro
          quebrado, e não como "nada bateu". **Quadro sem tarefa nenhuma é outra coisa** (2026-09-20, a
          pedido): ali as etapas ficam, vazias, porque coluna é lugar e não conteúdo, e é vendo o caminho
          inteiro que a pessoa entende onde a primeira tarefa vai nascer. Cada coluna já traz o "+" dela. */}
      {board.matched === 0 && filtering ? (
        notFound
      ) : asTable ? (
        <div className={styles.table}>
          <DataTable
            label="Tarefas"
            rows={tableRows}
            rowKey={(task) => task.id}
            columns={tableColumns}
            onRowClick={showTask}
            actions={tableMenu}
            fill
            empty={
              filtering || typed ? (
                notFound
              ) : (
                <EmptyState icon={ListChecksIcon} title="Nenhuma tarefa ainda" description="As tarefas do quadro aparecem aqui, uma por linha, com a etapa, a prioridade e o prazo.">
                  <Button size="sm" radius="md" iconStart={<PlusIcon />} onClick={() => createTask(columns[0]?.stage ?? stages[0])}>
                    Nova tarefa
                  </Button>
                </EmptyState>
              )
            }
          />
        </div>
      ) : (
        // O arraste do quadro: pegar o cartão, passear pelas etapas e soltar. `closestCorners` acha a coluna
        // pela quina mais perto, que é o que funciona com alvos altos e estreitos lado a lado, e o cartão que
        // flutua fica preso à janela pelo modificador.
        <DndContext
          id={dragContextId}
          sensors={sensors}
          collisionDetection={closestCorners}
          accessibility={{ announcements, screenReaderInstructions }}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
          onDragCancel={() => {
            setDragging(null);
            setLanding(null);
          }}
        >
          <div ref={rail} className={kanbanStyles.rail} data-dragging={dragging ? "" : undefined}>
            {columns.map((column) => (
              <TaskColumn
                key={column.stage.id}
                celebrating={finished}
                onCelebrated={clearFinished}
                stage={column.stage}
                tasks={sortColumn(column.tasks, sorts[column.stage.id] ?? DEFAULT_COLUMN_SORT)}
                collapsed={isCollapsed(column.stage.id)}
                onCollapsedChange={(on) => changeCollapsed(column.stage.id, on)}
                sort={sorts[column.stage.id] ?? DEFAULT_COLUMN_SORT}
                onSortChange={(sort) => changeSort(column.stage.id, sort)}
                onOpen={showTask}
                onAdd={() => createTask(column.stage)}
                onRemoveStage={projectId && columns.length > 1 ? () => setRemovingStage(column.stage) : undefined}
                onEditStage={() => setArranging(true)}
                landing={landing === column.stage.id}
                draggable={!mobile}
                stages={board.columns.map((entry) => entry.stage)}
                onMove={(task, to) => moveTask(task, to, column.stage)}
                onDelete={setDeleting}
              />
            ))}
          </div>

          {/* O cartão na mão, sob o ponteiro: o mesmo desenho, inclinado e erguido, para ficar claro que ele
              saiu da pilha e está sendo levado. */}
          <DragOverlay modifiers={[restrictToWindowEdges]} dropAnimation={null}>
            {dragging && (
              <ul className={styles.flying}>
                <TaskCard task={dragging.task} onOpen={() => undefined} overlay />
              </ul>
            )}
          </DragOverlay>
        </DndContext>
      )}

      {/* Fica montada e vazia depois de fechar, para a saída animar. As etapas que a janela oferece são as
          deste quadro, e não as do catálogo: mover a tarefa para uma etapa que o projeto não tem a deixaria
          sem coluna onde cair. */}
      {taskReady && (
        <TaskDialog
          task={open}
          projects={projects ?? []}
          open={Boolean(open)}
          onClose={closeTask}
          stages={board.columns.map((column) => column.stage)}
          team={team}
          viewer={viewer}
          records={records}
          onChanged={markDirty}
          onDraftChange={trackDraft}
          onStageChange={(stage) => {
            if (!open) return;
            moveTask(open, stage, open.stage, false);
            setOpen({ ...open, stage });
          }}
        />
      )}
      {celebrated && <TaskCreated key={celebrated.id} reference={celebrated.reference} onDone={clearCelebrated} />}
      <ConfirmDialog
        open={removingStage !== null}
        pending={removingStageBusy}
        title={`Tirar ${removingStage?.name ?? "a etapa"} do quadro?`}
        description="As tarefas que estão nela não somem: ficam guardadas e voltam a aparecer quando a etapa for ligada de novo nas etapas do quadro."
        confirmLabel="Tirar etapa"
        pendingLabel="Tirando"
        onClose={() => setRemovingStage(null)}
        onConfirm={() => void removeStage()}
      />
      <StagesDialog
        open={arranging}
        name={project?.name ?? "Todas as tarefas"}
        stages={projectStages && projectStages.length > 0 ? projectStages : stages}
        projectId={projectId}
        onClose={() => setArranging(false)}
        onSaved={() => router.refresh()}
      />
      <ConfirmDialog
        open={deleting !== null}
        pending={removing}
        title={`Excluir ${deleting?.reference ?? "tarefa"}?`}
        description="A tarefa sai do quadro com as subtarefas, os anexos e a conversa dela. Os registros a que ela estava ligada ficam."
        onClose={() => setDeleting(null)}
        onConfirm={() => void removeTask()}
      />
    </div>
    </CardEditContext.Provider>
  );
}
