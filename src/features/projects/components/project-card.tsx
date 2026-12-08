"use client";

import { CalendarBlankIcon, GlobeSimpleIcon } from "@/components/ui/icon";
import type { KeyboardEvent, MouseEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/icon-button";
import { Progress } from "@/components/ui/progress";
import { Text } from "@/components/ui/text";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { rounded, roundedAuto } from "@/lib/corners";
import { dueOf, projectStatuses, siteLabel } from "../labels";
import type { Project } from "../summary";
import { ProjectMark } from "./project-mark";
import { ProjectMenu } from "./project-menu";
import styles from "./project-card.module.css";

export type ProjectCardProps = {
  project: Project;
  /** Abre a janela do projeto. */
  onOpen: () => void;
  /** Abre a ficha para editar. */
  onEdit: () => void;
  /** Pede a exclusão; quem confirma é a janela da casa, com a pergunta e o aviso. */
  onDelete?: () => void;
};

/* Controles com ação própria dentro do cartão: clique que nasce neles não abre a janela. */
const INTERACTIVE = "button, a, input, label, [role='button'], [role='menuitem']";

/* Links que saem da aplicação abrem em outra aba. */
const external = { target: "_blank", rel: "noreferrer" };

/**
 * O cartão do projeto (2026-09-13; refeito duas vezes em 2026-12-07, a pedido: "melhore o card seguindo nossos padrões"
 * e "tire essa interrogação, deixe fazendo mais sentido, minimalista"). Só o que diz quem é e como está: em cima a
 * marca, o nome e o cliente, com o site e o leque na ponta; a descrição em até duas linhas; o andamento em barra com o
 * número; e no pé, depois do fio, a situação, o prazo e quem responde. As ferramentas, que punham a interrogação no
 * cartão quando ninguém informava, moram só na janela do projeto. O cartão inteiro abre a janela.
 */
export function ProjectCard({ project, onOpen, onEdit, onDelete }: ProjectCardProps) {
  const status = projectStatuses[project.status];
  const due = dueOf(project);
  const client = project.client ? (project.client.company ?? project.client.name) : "Projeto independente";

  const onClick = (event: MouseEvent<HTMLElement>) => {
    const control = (event.target as HTMLElement).closest(INTERACTIVE);
    if (control && control !== event.currentTarget) return;
    onOpen();
  };

  // Só o teclado abre por tecla, e só quando o foco está no próprio cartão: dentro dele o Enter é do leque.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <li className={styles.card} data-status={project.status} {...rounded("xl", { clip: true })}>
      <div
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        aria-label={`Abrir ${project.name}, ${project.reference}, ${status.label}`}
        className={styles.inner}
        onClick={onClick}
        onKeyDown={onKeyDown}
        {...roundedAuto({ clip: true })}
      >
        <header className={styles.head}>
          <ProjectMark project={project} size="md" />
          <span className={styles.who}>
            <Text as="h2" variant="subheadline" weight="semibold" truncate>
              {project.name}
            </Text>
            <Text as="span" variant="caption1" tone="secondary" truncate>
              {client}
            </Text>
          </span>
          <span className={styles.end}>
            {project.url && (
              <IconButton label={`Abrir ${siteLabel(project.url)}`} variant="ghost" size="sm" href={project.url} {...external}>
                <GlobeSimpleIcon />
              </IconButton>
            )}
            <ProjectMenu project={project} onOpen={onOpen} onEdit={onEdit} onDelete={onDelete} />
          </span>
        </header>

        {project.description && (
          <Text variant="footnote" tone="secondary" className={styles.description}>
            {project.description}
          </Text>
        )}

        <div className={styles.progress}>
          <Progress value={project.progress} size="xs" variant="bar" tone={project.status === "done" ? "success" : "accent"} aria-label={`Andamento de ${project.name}`} />
          <Text as="span" variant="caption1" weight="medium" tone="secondary" numeric>
            {project.progress}%
          </Text>
        </div>

        <div className={styles.foot}>
          <Badge tone={status.tone} size="sm">
            {status.label}
          </Badge>
          <span className={styles.signals}>
            <span className={styles.due} data-tone={due.tone}>
              <CalendarBlankIcon aria-hidden="true" />
              <Text as="span" variant="caption1" tone="inherit">
                {due.label}
              </Text>
            </span>
            <span className={styles.owner} title={`Responsável: ${project.owner.name}`}>
              <Avatar name={project.owner.name} src={project.owner.avatarUrl ?? undefined} size="xs" />
              <VisuallyHidden>Responsável: {project.owner.name}</VisuallyHidden>
            </span>
          </span>
        </div>
      </div>
    </li>
  );
}
