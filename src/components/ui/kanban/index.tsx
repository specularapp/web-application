"use client";

import styled from "@emotion/styled";
import type { ReactNode, Ref } from "react";
import { rounded } from "@/lib/corners";
import { PlusIcon, type Icon } from "../icon";
import { IconButton } from "../icon-button";
import { Text } from "../text";
import { VisuallyHidden } from "../visually-hidden";
import styles from "./kanban.module.css";

export { styles as kanbanStyles };

/* A cor da etapa entra por classe gerada, e não por atributo de estilo, que a política de conteúdo barra. */
const Column = styled.section<{ $hue: string }>`
  --stage-hue: ${({ $hue }) => $hue};
`;

export type KanbanColumnProps = {
  /** Para o quadro que arrasta: a coluna inteira é o alvo de soltar. */
  ref?: Ref<HTMLElement>;
  title: string;
  glyph: Icon;
  /** A cor da etapa, um token: tinge a etiqueta, a contagem e o lugar do cartão que chega. */
  hue: string;
  count: number;
  /** Como se conta o que mora aqui, no singular e no plural: "tarefa", "tarefas". */
  noun: [string, string];
  /** Recolhida, a coluna vira um trilho estreito, e a etiqueta é o botão que abre e fecha. */
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** O cartão arrastado vai cair aqui: a coluna acende e abre o lugar dele no topo. */
  landing?: boolean;
  over?: boolean;
  /** O leque da etapa, ao lado do "+". */
  menu?: ReactNode;
  /** Cria um item nesta etapa: o "+" do cabeçalho e o "Adicionar" do pé. Sem ele, os dois não aparecem. */
  onAdd?: () => void;
  addLabel?: string;
  /** Uma linha de apoio abaixo do cabeçalho, como o que a etapa significa ou um alerta dela. */
  hint?: ReactNode;
  /** O que a pilha mostra quando não há cartão e não há como criar. */
  empty?: ReactNode;
  /** Os cartões, cada um num `li`. */
  children: ReactNode;
};

/**
 * A coluna de quadro da casa, a mesma das tarefas (2026-12-06, a pedido: "satisfação não está usando meu componente
 * padrão de kanban estilo tarefas"): a etiqueta da etapa numa pílula com o glifo, o nome e a contagem dentro, o
 * leque e o "+" na outra ponta e a pilha de cartões rolando por dentro. Recolhida, vira trilho com a pílula em pé.
 * Quem usa põe os cartões na moldura `kanbanStyles.card`/`kanbanStyles.inner`, a mesma do cartão de tarefa.
 */
export function KanbanColumn({
  ref,
  title,
  glyph: Glyph,
  hue,
  count,
  noun,
  collapsed = false,
  onCollapsedChange,
  landing = false,
  over = false,
  menu,
  onAdd,
  addLabel,
  hint,
  empty,
  children,
}: KanbanColumnProps) {
  const counted = count === 1 ? `1 ${noun[0]}` : `${count} ${noun[1]}`;
  const toggle = onCollapsedChange ? () => onCollapsedChange(!collapsed) : undefined;
  const add = addLabel ?? `Adicionar ${noun[0]}`;

  return (
    <Column
      ref={ref}
      className={styles.column}
      $hue={hue}
      data-collapsed={collapsed || undefined}
      data-landing={landing || undefined}
      data-over={over || undefined}
      aria-label={`${title}, ${counted}`}
    >
      <header className={styles.head}>
        <h2 className={styles.heading}>
          {toggle ? (
            <button type="button" className={styles.stage} aria-expanded={!collapsed} onClick={toggle} {...rounded("md", { clip: true })}>
              <Glyph aria-hidden="true" className={styles.glyph} weight="bold" />
              <span className={styles.name}>{title}</span>
              <span className={styles.count} aria-hidden="true" {...rounded("sm", { clip: true })}>
                {count}
              </span>
              <VisuallyHidden>
                {counted}. {collapsed ? "Abrir etapa" : "Recolher etapa"}
              </VisuallyHidden>
            </button>
          ) : (
            <span className={styles.stage} {...rounded("md", { clip: true })}>
              <Glyph aria-hidden="true" className={styles.glyph} weight="bold" />
              <span className={styles.name}>{title}</span>
              <span className={styles.count} aria-hidden="true" {...rounded("sm", { clip: true })}>
                {count}
              </span>
              <VisuallyHidden>{counted}</VisuallyHidden>
            </span>
          )}
        </h2>

        {!collapsed && (menu || onAdd) && (
          <div className={styles.tools}>
            {menu}
            {onAdd && (
              <IconButton label={`${add} em ${title}`} variant="ghost" size="sm" onClick={onAdd}>
                <PlusIcon />
              </IconButton>
            )}
          </div>
        )}
      </header>

      {!collapsed && (
        <div className={styles.body}>
          {hint}
          <ul className={styles.list}>
            {landing && (
              <li className={styles.landing} aria-hidden="true" {...rounded("xl")}>
                <Text as="span" variant="caption1" weight="medium" tone="inherit">
                  Soltar em {title}
                </Text>
              </li>
            )}
            {children}
          </ul>
          {onAdd ? (
            <button type="button" className={styles.add} onClick={onAdd}>
              <PlusIcon aria-hidden="true" weight="bold" />
              {add}
              <VisuallyHidden>em {title}</VisuallyHidden>
            </button>
          ) : (
            count === 0 && empty
          )}
        </div>
      )}
    </Column>
  );
}
