import type { CSSProperties, ReactNode } from "react";
import { Avatar } from "../avatar";
import type { Icon } from "../icon";
import styles from "./activity-log.module.css";

export type ActivityItem = {
  id: string;
  /** Quando aconteceu, em ISO. */
  at: string;
  icon: Icon;
  /** O matiz do ato (`blue`, `green`, `red`...), que pinta o círculo do ícone. */
  hue: string;
  /** Quem fez; com ele a linha leva o rosto antes da frase. */
  author?: { name: string; avatarUrl?: string | null };
  /** A frase, com quem fez e o que fez em negrito. */
  message: ReactNode;
  /** O que a pessoa escreveu, numa caixa cinza na largura toda. */
  quote?: ReactNode;
  /** Qualquer outra coisa embaixo da linha. */
  content?: ReactNode;
};

const relative = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto", style: "short" });
const dayMonth = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });

/** "agora", "há 5 min", "há 3 h", "ontem", e depois de uma semana "7 de dez.". */
function whenLabel(iso: string, now: Date) {
  const minutes = Math.round((Date.parse(iso) - now.getTime()) / 60_000);
  if (Math.abs(minutes) < 1) return "agora";
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 7) return relative.format(days, "day");
  return dayMonth.format(new Date(iso));
}

/**
 * O registro de atividades (2026-12-07, a pedido: "o registro de informações visível igual as atividades que temos no
 * RH no sistema da fast-erp, no mesmo estilo"), trazido do `Historico` do RH: uma lista com o ícone do ato num círculo
 * no matiz dele, o fio ligando um ícone ao próximo, o rosto de quem fez, a frase com o nome em negrito e, depois da
 * barra, quando; o que a pessoa escreveu vem numa caixa cinza embaixo. Server Component, sem estado.
 */
export function ActivityLog({ items, title, actions, label, empty, now = new Date() }: { items: readonly ActivityItem[]; title?: string; actions?: ReactNode; label?: string; empty?: ReactNode; now?: Date }) {
  return (
    <section className={styles.log} aria-label={label ?? title ?? "Atividade"}>
      {(title || actions) && (
        <header className={styles.head}>
          {title && <h2 className={styles.title}>{title}</h2>}
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      {items.length === 0 ? (
        empty ?? null
      ) : (
        <ol className={styles.list}>
          {items.map((item) => (
            <li key={item.id} className={styles.item}>
              <span className={styles.icon} style={{ "--activity-hue": `var(--sys-${item.hue})` } as CSSProperties} aria-hidden="true">
                <item.icon weight="bold" />
              </span>
              <div className={styles.body}>
                <div className={styles.line}>
                  {item.author && <Avatar name={item.author.name} src={item.author.avatarUrl ?? undefined} seed={item.author.name} size="xs" className={styles.face} />}
                  <p className={styles.message}>
                    {item.message}{" "}
                    <span className={styles.separator} aria-hidden="true">
                      /
                    </span>{" "}
                    <time className={styles.when} dateTime={item.at}>
                      {whenLabel(item.at, now)}
                    </time>
                  </p>
                </div>
                {item.quote && <div className={styles.quote}>{item.quote}</div>}
                {item.content}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
