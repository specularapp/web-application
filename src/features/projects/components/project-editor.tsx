"use client";

import { CheckIcon, XIcon } from "@/components/ui/icon";
import { useRef } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import type { Project, ProjectClient, ProjectOwnerOption } from "../summary";
import { ProjectForm } from "./project-form-dialog";
import styles from "./project-editor.module.css";

export type ProjectEditorProps = {
  /** O projeto que está sendo editado; ausente é um novo. */
  project?: Project;
  clients: ProjectClient[];
  owners: ProjectOwnerOption[];
  /** Sair sem salvar: volta para a lista. */
  onLeave: () => void;
  /** Salvo, com o id: quem monta leva à ficha do projeto. */
  onSaved: (id: string) => void;
};

/**
 * O editor de projeto em tela inteira (2026-09-17; enxugado em 2026-12-07, a pedido: "deixe a página de criar projeto
 * mais minimalista e otimizada, sem esse preview"). Só a ficha, rolando sozinha, com o conteúdo numa coluna de leitura
 * no meio. Cancelar e Criar moram no topo fixo da casa, como em toda página de configurações (a pedido, no mesmo dia:
 * "o botão de criar e cancelar no header padrão"); o caminho no topo já diz onde se está. No celular salvar e sair
 * moram na barra flutuante da casa, registrada pelo próprio formulário.
 */
export function ProjectEditor({ project, clients, owners, onLeave, onSaved }: ProjectEditorProps) {
  const mobile = useMediaQuery(MOBILE_QUERY);
  const form = useRef<HTMLFormElement>(null);
  const editing = Boolean(project);

  return (
    <div className={styles.editor}>
      {!mobile && (
        <HeaderSlot position="action">
          <HeaderAction variant="secondary" label="Cancelar" icon={XIcon} onClick={onLeave} />
          <HeaderAction label={editing ? "Salvar" : "Criar projeto"} icon={CheckIcon} onClick={() => form.current?.requestSubmit()} />
        </HeaderSlot>
      )}

      <div className={styles.body}>
        <div className={styles.form}>
          <ProjectForm project={project} clients={clients} owners={owners} frame="screen" formRef={form} onClose={onLeave} onSaved={onSaved} />
        </div>
      </div>
    </div>
  );
}
