"use client";

import {
  AddressBookIcon,
  CalendarBlankIcon,
  CheckSquareOffsetIcon,
  ClockCounterClockwiseIcon,
  GlobeSimpleIcon,
  InfoIcon,
  KanbanIcon,
  PencilSimpleIcon,
  ReceiptIcon,
  StackIcon,
  TrashIcon,
  UsersThreeIcon,
} from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { TextLink } from "@/components/ui/link";
import { ProfileList, ProfileRow } from "@/components/ui/profile";
import { Progress } from "@/components/ui/progress";
import { SegmentedWindow, WindowFields, WindowIdentity, type WindowAction, type WindowSegment } from "@/components/ui/segmented-window";
import { Spinner } from "@/components/ui/spinner";
import { Text } from "@/components/ui/text";
import { Timeline } from "@/components/ui/timeline";
import { quoteStatuses } from "@/features/quotes/labels";
import { priorityLabels, priorityTones } from "@/features/tasks/labels";
import { stageIcon } from "@/features/tasks/stages";
import { TimeTrackerButton } from "@/features/time-tracking/components/time-tracker-button";
import { formatMoney } from "@/lib/utils/format";
import { loadProjectAction } from "../actions";
import { budgetLabel, dueOf, projectStatuses, projectTools, shortDate, siteLabel } from "../labels";
import type { Project, ProjectDetails } from "../summary";
import { projectTagHue } from "../tags";
import { ProjectMark } from "./project-mark";
import { ToolTile } from "./tool-tile";
import styles from "./project-dialog.module.css";

export type ProjectDialogProps = {
  /** O projeto aberto; nulo mantém a janela montada e fechada, para a saída animar. */
  project: Project | null;
  onClose: () => void;
  /** Abre a ficha para editar, por cima da janela. */
  onEdit: (project: Project) => void;
  /** Pede a exclusão do projeto aberto; quem confirma é a prancha. */
  onDelete?: (project: Project) => void;
};

/** Quantas tarefas a janela lista antes de mandar para o quadro. */
const SHOWN_TASKS = 8;

/** O canto do azulejo dentro da etiqueta `lg`: o raio `md` dela (12) menos o fio e o recuo que os separam. */
const TAG_TILE_CORNER = 9;

const firstName = (name: string) => name.split(" ")[0] ?? name;
const dayLabel = (iso: string) => format(parseISO(iso), "d MMM.", { locale: ptBR });

/**
 * A janela do projeto (2026-09-13; refeita em 2026-12-07, a pedido: "quero que a visualização do projeto seja no mesmo
 * design que tem em configurações") na janela em segmentos da casa, a mesma do domínio, da chave de API e dos canais.
 * No alto do quadro a identidade: a marca, o nome, quem contratou, desde quando, a entrega, a situação e o cronômetro.
 * À esquerda os segmentos: **Resumo** (os dados em grade, o andamento e a descrição), **Ferramentas** (as marcas e as
 * etiquetas), **Tarefas**, **Orçamentos**, **Equipe** e **Atividade**, os quatro últimos com o que o servidor manda ao
 * abrir. No pé da coluna as ações: o quadro de tarefas, o site, editar e excluir.
 *
 * Uma janela só para a grade inteira, guardando quem está aberto; o segmento volta para Resumo a cada projeto novo.
 */
export function ProjectDialog({ project, onClose, onEdit, onDelete }: ProjectDialogProps) {
  const router = useRouter();
  const [segment, setSegment] = useState("summary");
  const [seen, setSeen] = useState(project?.id);
  const [full, setFull] = useState<ProjectDetails | null>(null);
  if (project && project.id !== seen) {
    setSeen(project.id);
    setSegment("summary");
    setFull(null);
  }

  /* A ficha completa é buscada a cada projeto que chega, e não só a cada id: depois de editar, o projeto volta do
     servidor como outro objeto com o mesmo id, e a janela acompanha sem piscar. */
  useEffect(() => {
    if (!project) return;
    let current = true;
    void loadProjectAction(project.id).then((data) => {
      if (current) setFull(data);
    });
    return () => {
      current = false;
    };
  }, [project]);

  if (!project) return <SegmentedWindow open={false} onClose={onClose} eyebrow="Projeto" title="" segments={[]} />;

  const status = projectStatuses[project.status];
  const due = dueOf(project);
  const board = `/tarefas/${project.slug}` as Route;
  const site = project.url;
  const details = full && full.id === project.id ? full : null;
  const waiting = (
    <div className={styles.loading}>
      <Spinner size="md" label="Carregando o projeto" />
    </div>
  );

  const summary = (
    <div className={styles.stack}>
      <WindowFields
        sections={[
          {
            fields: [
              {
                label: "Cliente",
                span: 2,
                strong: true,
                value: project.client ? <TextLink href={`/clientes/${project.client.id}` as Route}>{project.client.company ?? project.client.name}</TextLink> : "Projeto independente",
              },
              {
                label: "Responsável",
                span: 2,
                value: (
                  <span className={styles.person}>
                    <Avatar name={project.owner.name} src={project.owner.avatarUrl ?? undefined} size="xs" />
                    {project.owner.name}
                  </span>
                ),
              },
              { label: "Começo", value: shortDate(project.startedAt) },
              { label: "Entrega", value: project.dueAt ? shortDate(project.dueAt) : "Sem prazo" },
              { label: "Valor", span: 2, value: project.budget ? budgetLabel(project.budget) : "A combinar" },
              ...(site
                ? [
                    {
                      label: "Site",
                      span: 2 as const,
                      value: (
                        <TextLink href={site as Route} target="_blank" rel="noreferrer">
                          {siteLabel(site)}
                        </TextLink>
                      ),
                    },
                  ]
                : []),
              { label: "Identificador", span: 2, value: <code>{project.reference}</code> },
              ...(details ? [{ label: "Tarefas abertas", value: `${details.openTasks} de ${details.totalTasks}` }, { label: "Orçamentos", value: String(details.quotes.length) }] : []),
            ],
          },
        ]}
      />
      <div className={styles.progress}>
        <Text as="span" variant="caption1" tone="secondary">
          Andamento
        </Text>
        <div className={styles.progressBar}>
          <Progress value={project.progress} size="sm" variant="bar" tone={project.status === "done" ? "success" : "accent"} aria-label={`${project.progress}% do projeto concluído`} />
          <Text as="span" variant="subheadline" weight="semibold" numeric>
            {project.progress}%
          </Text>
        </div>
      </div>
      {project.description && (
        <Text variant="callout" tone="secondary">
          {project.description}
        </Text>
      )}
    </div>
  );

  const tools = (
    <div className={styles.stack}>
      <Group title="Ferramentas">
        {project.tools.length === 0 ? (
          <Empty>Ferramentas não informadas</Empty>
        ) : (
          <div className={styles.tags}>
            {project.tools.map((tool) => (
              <Badge key={tool} variant="outline" size="lg" className={styles.toolTag} icon={<ToolTile tool={tool} radius={TAG_TILE_CORNER} />}>
                {projectTools[tool]}
              </Badge>
            ))}
          </div>
        )}
      </Group>
      <Group title="Etiquetas">
        {project.tags.length === 0 ? (
          <Empty>Nenhuma etiqueta escolhida</Empty>
        ) : (
          <div className={styles.tags}>
            {project.tags.map((tag) => (
              <Badge key={tag} size="md" hue={projectTagHue(tag)}>
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </Group>
    </div>
  );

  const tasks = !details ? (
    waiting
  ) : details.tasks.length === 0 ? (
    <Empty>Nenhuma tarefa no quadro ainda</Empty>
  ) : (
    <ProfileList>
      {details.tasks.slice(0, SHOWN_TASKS).map((task) => (
        <ProfileRow
          key={task.id}
          href={board}
          icon={stageIcon(task.stage)}
          title={task.title}
          caption={`${task.stage.name}, prazo ${dayLabel(task.dueDate)}`}
          end={
            <Badge tone={priorityTones[task.priority]} size="sm">
              {priorityLabels[task.priority]}
            </Badge>
          }
        />
      ))}
    </ProfileList>
  );

  const quotes = !details ? (
    waiting
  ) : details.quotes.length === 0 ? (
    <Empty>Nenhum orçamento vinculado ainda</Empty>
  ) : (
    <ProfileList>
      {details.quotes.map((quote) => {
        const quoteStatus = quoteStatuses[quote.status];
        return (
          <ProfileRow
            key={quote.id}
            href={`/orcamentos/${quote.id}` as Route}
            icon={ReceiptIcon}
            title={quote.title}
            caption={`${quote.number}, ${shortDate(quote.date)}`}
            end={
              <>
                <Text as="span" variant="subheadline" weight="semibold">
                  {formatMoney(quote.amount)}
                </Text>
                <Badge tone={quoteStatus.tone} size="sm" icon={<quoteStatus.icon />}>
                  {quoteStatus.label}
                </Badge>
              </>
            }
          />
        );
      })}
    </ProfileList>
  );

  const people = !details ? (
    waiting
  ) : (
    <ul className={styles.people}>
      {details.people.map((person) => (
        <li key={person.id} className={styles.personRow}>
          <Avatar name={person.name} src={person.avatarUrl ?? undefined} size="sm" />
          <span className={styles.personCopy}>
            <Text as="span" variant="subheadline" weight="medium" truncate>
              {person.name}
            </Text>
            <Text as="span" variant="caption1" tone="secondary" truncate>
              {person.role}
            </Text>
          </span>
        </li>
      ))}
    </ul>
  );

  const activity = !details ? (
    waiting
  ) : details.activity.length === 0 ? (
    <Empty>Nada registrado ainda</Empty>
  ) : (
    <Timeline
      label="Atividade do projeto"
      entries={details.activity.map((event) => ({
        id: event.id,
        at: event.at,
        icon: CheckSquareOffsetIcon,
        hue: "var(--sys-blue)",
        title: `${firstName(event.person.name)} ${event.action}`,
        meta: event.task ? (
          <>
            <Avatar name={event.person.name} src={event.person.avatarUrl ?? undefined} size="xs" />
            <Text as="span" variant="caption1" tone="secondary" truncate>
              em {event.task}
            </Text>
          </>
        ) : undefined,
      }))}
    />
  );

  const segments: WindowSegment[] = [
    { id: "summary", label: "Resumo", icon: InfoIcon, content: summary },
    { id: "tools", label: "Ferramentas", icon: StackIcon, count: project.tools.length + project.tags.length, content: tools },
    { id: "tasks", label: "Tarefas", icon: KanbanIcon, count: details?.openTasks, content: tasks },
    { id: "quotes", label: "Orçamentos", icon: ReceiptIcon, count: details?.quotes.length, content: quotes },
    { id: "people", label: "Equipe", icon: UsersThreeIcon, count: details?.people.length, content: people },
    { id: "activity", label: "Atividade", icon: ClockCounterClockwiseIcon, content: activity },
  ];

  const actions: WindowAction[] = [
    { label: "Quadro de tarefas", icon: KanbanIcon, onClick: () => router.push(board) },
    ...(site ? [{ label: "Abrir o site", icon: GlobeSimpleIcon, onClick: () => window.open(site, "_blank", "noreferrer") }] : []),
    { label: "Editar projeto", icon: PencilSimpleIcon, onClick: () => onEdit(project) },
    ...(onDelete ? [{ label: "Excluir projeto", icon: TrashIcon, tone: "danger" as const, onClick: () => onDelete(project) }] : []),
  ];

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Projeto"
      title={project.name}
      segment={segment}
      onSegmentChange={setSegment}
      identity={
        <WindowIdentity
          media={<ProjectMark project={project} size="lg" />}
          title={project.name}
          lines={[
            project.client
              ? { icon: AddressBookIcon, label: project.client.company ?? project.client.name, href: `/clientes/${project.client.id}` }
              : { icon: AddressBookIcon, label: "Projeto independente" },
            { icon: CalendarBlankIcon, label: `Desde ${shortDate(project.startedAt)}, ${due.label.toLocaleLowerCase("pt-BR")}` },
          ]}
          badges={
            <>
              <Badge tone={status.tone} size="sm">
                {status.label}
              </Badge>
              <TimeTrackerButton projectId={project.id} label={project.name} />
            </>
          }
        />
      }
      segments={segments}
      actions={actions}
    />
  );
}

/** Um grupo dentro do segmento, com o título pequeno em cima. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.group} aria-label={title}>
      <Text as="h3" variant="caption1" weight="semibold" tone="secondary">
        {title}
      </Text>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <Text variant="footnote" tone="secondary">
      {children}
    </Text>
  );
}

