"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { ArrowsInLineHorizontalIcon, ArrowsOutLineHorizontalIcon, EyeSlashIcon, PencilSimpleIcon, TrashIcon } from "@/components/ui/icon";
import { memo } from "react";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { useEventCallback } from "@/hooks/use-event-callback";
import { columnSortIcons, columnSortLabels, columnSortValues, type TasksColumnSort } from "../list-options";
import { stageHue, stageGlyphs, type TaskStage } from "../stages";
import type { Task } from "../summary";
import { TaskCard } from "./task-card";
import { KanbanColumn } from "@/components/ui/kanban";

export type TaskColumnProps = {
  /** A tarefa que acabou de chegar arrastada numa etapa que conclui, para o cartão dela mostrar o check. */
  celebrating?: string | null;
  onCelebrated?: () => void;
  stage: TaskStage;
  /** As tarefas da etapa, já filtradas e na ordem que a coluna escolheu. */
  tasks: Task[];
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  sort: TasksColumnSort;
  onSortChange: (sort: TasksColumnSort) => void;
  /** Abre a tarefa na ficha completa, que é uma só para o quadro inteiro. */
  onOpen: (task: Task) => void;
  /** Cria uma tarefa nesta etapa. */
  onAdd: () => void;
  /** Pede a exclusão de uma tarefa; quem confirma é o quadro. */
  onDelete?: (task: Task) => void;
  /**
   * Onde o cartão que está sendo arrastado vai cair, quando é aqui (2026-09-10): a coluna acende e abre o
   * lugar dele no fim da pilha. Vem de fora porque quem sabe disso é o quadro, que conhece as duas pontas do
   * gesto; a coluna só desenha.
   */
  landing?: boolean;
  /**
   * Se o cartão desta coluna se pega com o dedo (2026-09-11): no celular não, porque o mesmo gesto passaria
   * de etapa, e quem move ali é a ficha e o "Mover para" do leque. Sem o arraste o cartão nem chega a ser
   * medido pelo `useDraggable`, então não sobra ouvinte de toque no caminho da rolagem.
   */
  draggable?: boolean;
  /** As etapas deste quadro, para o "Mover para" do leque do cartão oferecer só as que existem aqui. */
  stages?: TaskStage[];
  /** Leva a tarefa para outra etapa, pelo leque do cartão. */
  onMove?: (task: Task, stage: TaskStage) => void;
  /** Tira esta etapa do quadro do projeto; ausente no quadro de todas as tarefas, que não tem dono. */
  onRemoveStage?: () => void;
  /** Abre a etapa para edição: nome, cor, glifo e o ponto do caminho. */
  onEditStage?: () => void;
  /** Apaga a etapa do catálogo da equipe, o que é outra coisa que tirá-la deste quadro. */
  onDeleteStage?: () => void;
};

// Uma coluna do quadro. O cabeçalho é o que esta rodada acertou (2026-09-10, a pedido, sobre uma referência
// do usuário): à esquerda a etiqueta da etapa numa pílula só, com o glifo, o nome e a contagem de tarefas
// **dentro** dela; à direita o chevron duplo da casa, que abre o menu com o que se faz com uma etapa, e o
// "+" que cria uma tarefa aqui. Embaixo, a pilha de cartões, que rola por dentro.
//
// Recolhida, a coluna vira um trilho estreito: a mesma pílula em pé, com o nome na vertical e a contagem,
// e o menu no pé, por onde ela volta a abrir. É a mesma marcação, só de lado, então não existe um segundo
// cabeçalho para sair de sincronia com este.
const DraggableCard = memo(function DraggableCard({
  task,
  stage,
  onOpen,
  stages,
  onMove,
  onDelete,
  celebrating,
  onCelebrated,
}: {
  task: Task;
  stage: TaskStage;
  celebrating?: boolean;
  onCelebrated?: () => void;
  onOpen: (task: Task) => void;
  stages?: TaskStage[];
  onMove?: (task: Task, stage: TaskStage) => void;
  onDelete?: (task: Task) => void;
}) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: task.id,
    data: { task, stage },
    attributes: { roleDescription: "cartão de tarefa" },
  });

  /* As funções vão inteiras para o cartão, sem envolver numa nova aqui: envolver devolveria a identidade
     instável que o `memo` do cartão veio resolver. */
  return (
    <TaskCard
      task={task}
      onOpen={onOpen}
      drag={{ ref: setNodeRef, listeners, attributes, dragging: isDragging }}
      stages={stages}
      onMove={onMove}
      onDelete={onDelete}
      celebrating={celebrating}
      onCelebrated={onCelebrated}
    />
  );
});

export function TaskColumn({
  celebrating = null,
  onCelebrated,
  stage,
  tasks,
  collapsed,
  onCollapsedChange,
  sort,
  onSortChange,
  onOpen,
  onAdd,
  landing = false,
  draggable = true,
  stages,
  onMove,
  onDelete,
  onRemoveStage,
  onEditStage,
  onDeleteStage,
}: TaskColumnProps) {
  const Glyph = stageGlyphs[stage.glyph];
  const count = tasks.length;
  /* A coluna inteira é o alvo de soltar, cabeçalho incluído: mirar a pilha de uma etapa vazia, que é uma
     frase de cinco linhas de altura, seria pedir precisão que ninguém tem com o cartão na mão. */
  const { setNodeRef, isOver } = useDroppable({ id: stage.id, data: { stage: stage.id } });

  /* As três funções que vão para cada cartão, de identidade fixa (2026-09-17, na rodada de velocidade): o
     quadro as reescreve a cada tecla da busca, e sem isto o `memo` do cartão não seguraria nada, porque uma
     função nova já é prop nova. É aqui, e não no quadro, porque só a coluna sabe qual é a etapa de origem. */
  const open = useEventCallback((task: Task) => onOpen(task));
  const move = useEventCallback((task: Task, to: TaskStage) => onMove?.(task, to));
  const remove = useEventCallback((task: Task) => onDelete?.(task));

  /* O menu do chevron duplo: a ordem de dentro da coluna, que vale na hora e não fecha o menu (a pessoa
     costuma experimentar mais de uma), e o que se faz com a etapa em si. Recolher fica no cookie; tirar do
     quadro grava nas etapas do projeto; editar e excluir mexem no catálogo da equipe, que desde 2026-09-21
     é tabela, e por isso valem para todos os quadros dela. */
  const sections: DropdownSection[] = [
    {
      id: "sort",
      label: "Ordenar por",
      items: columnSortValues.map((value) => ({
        id: `sort-${value}`,
        label: columnSortLabels[value],
        icon: columnSortIcons[value],
        selected: sort === value,
        keepOpen: true,
        onSelect: () => onSortChange(value),
      })),
    },
    {
      id: "stage",
      label: "Etapa",
      items: [
        {
          id: "collapse",
          label: collapsed ? "Expandir etapa" : "Recolher etapa",
          icon: collapsed ? ArrowsOutLineHorizontalIcon : ArrowsInLineHorizontalIcon,
          onSelect: () => onCollapsedChange(!collapsed),
        },
        ...(onEditStage ? [{ id: "edit", label: "Editar etapa", icon: PencilSimpleIcon, onSelect: onEditStage }] : []),
      ],
    },
    /* Tirar do quadro e apagar do catálogo são coisas diferentes, e por isso são dois itens: a primeira só
       esconde a coluna deste projeto, com as tarefas esperando lá dentro; a segunda acaba com a etapa para a
       equipe inteira, e por isso pergunta para onde vão as tarefas. */
    ...(onRemoveStage || onDeleteStage
      ? [
          {
            id: "remove",
            items: [
              ...(onRemoveStage ? [{ id: "hide", label: "Tirar do quadro", icon: EyeSlashIcon, onSelect: onRemoveStage }] : []),
              ...(onDeleteStage ? [{ id: "delete", label: "Excluir etapa", icon: TrashIcon, tone: "danger" as const, onSelect: onDeleteStage }] : []),
            ],
          },
        ]
      : []),
  ];

  return (
    <KanbanColumn
      ref={setNodeRef}
      title={stage.name}
      glyph={Glyph}
      hue={stageHue(stage)}
      count={count}
      noun={["tarefa", "tarefas"]}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
      landing={landing}
      over={isOver}
      menu={<DropdownMenu label={`Opções da etapa ${stage.name}`} triggerLabel={`Opções da etapa ${stage.name}`} sections={sections} size="sm" />}
      onAdd={onAdd}
      addLabel="Adicionar tarefa"
    >
      {tasks.map((task) =>
        draggable ? (
          <DraggableCard
            key={task.id}
            celebrating={celebrating === task.id}
            onCelebrated={onCelebrated}
            task={task}
            stage={stage}
            onOpen={open}
            stages={stages}
            onMove={onMove && move}
            onDelete={onDelete && remove}
          />
        ) : (
          <TaskCard key={task.id} task={task} onOpen={open} stages={stages} onMove={onMove && move} onDelete={onDelete && remove} />
        ),
      )}
    </KanbanColumn>
  );
}
