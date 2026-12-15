import type { CSSProperties, ReactNode } from "react";
import type { Icon } from "@/components/ui/icon";
import styles from "./conversation-card.module.css";

export type ConversationCardProps = {
  /** O nome do cartão para leitor de tela, como "Reunião agendada: Reunião com Marina". */
  label: string;
  icon: Icon;
  /** O matiz do azulejo do glifo. */
  hue: string;
  heading: string;
  subtitle: string;
  /** A etiqueta da situação, na ponta do cabeçalho. */
  badge: ReactNode;
  /** A linha grande do cartão: o dia do compromisso, o total do orçamento. */
  headline: string;
  /** A linha de apoio embaixo da grande. */
  detail: string;
  /** O que vem entre o detalhe e as ações, como quem vai. */
  children?: ReactNode;
  /** Uma ou duas ações, em pílula, do mesmo tamanho. */
  actions: ReactNode;
  /** O cartão tem uma ação só, e ela toma a largura toda. */
  single?: boolean;
};

/**
 * O cartão de um registro da casa dentro de uma conversa (2026-12-14), do lado da equipe. Só a equipe vê: ele não é
 * mensagem, e nada dele vai ao contato. Quem o usa passa os botões prontos, no tamanho pequeno e em pílula.
 */
export function ConversationCard({ label, icon: Glyph, hue, heading, subtitle, badge, headline, detail, children, actions, single = false }: ConversationCardProps) {
  return (
    <article className={styles.card} aria-label={label}>
      <header className={styles.cardHead}>
        <span className={styles.cardTile} style={{ "--hue": hue } as CSSProperties} aria-hidden="true">
          <Glyph weight="fill" />
        </span>
        <span className={styles.cardTitle}>
          <strong>{heading}</strong>
          <small>{subtitle}</small>
        </span>
        {badge}
      </header>

      <div className={styles.cardWhen}>
        <span className={styles.cardDay}>{headline}</span>
        <span className={styles.cardTime}>{detail}</span>
      </div>

      {children}

      <div className={styles.cardActions} data-single={single ? "" : undefined}>
        {actions}
      </div>
    </article>
  );
}

/** A linha de quem vai, ou de para quem é: os rostos e o nome. */
export function ConversationCardPeople({ children }: { children: ReactNode }) {
  return <div className={styles.cardPeople}>{children}</div>;
}
