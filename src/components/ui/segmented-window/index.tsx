"use client";

import { HashIcon, XIcon, type Icon } from "../icon";
import { useState, type ReactNode } from "react";
import { useTabList } from "@/hooks/use-tab-list";
import { Dialog } from "../dialog";
import { IconButton } from "../icon-button";
import styles from "./segmented-window.module.css";

export type WindowSegment = {
  id: string;
  label: string;
  icon: Icon;
  /** O número ao lado do rótulo, como "Chamadas 23"; sem ele, nada é desenhado. */
  count?: number;
  content: ReactNode;
};

/** Uma ação no pé da coluna: o glifo, o verbo e, quando destrói algo, o tom de perigo. */
export type WindowAction = { label: string; icon: Icon; onClick: () => void; tone?: "danger"; disabled?: boolean };

export type SegmentedWindowProps = {
  open: boolean;
  onClose: () => void;
  /** O rótulo pequeno sobre o título, como "Chave de API". */
  eyebrow: string;
  title: string;
  segments: WindowSegment[];
  /** O bloco fixo no alto do quadro, acima do segmento escolhido: a `WindowIdentity`. */
  identity?: ReactNode;
  /** As ações no pé da coluna, uma embaixo da outra, no desenho dos segmentos. */
  actions?: WindowAction[];
  /** Avisado ao trocar de segmento, para quem busca o conteúdo só quando ele é aberto. */
  onSegmentChange?: (id: string) => void;
  /** O segmento aberto ao abrir a janela; sem ele, o primeiro. */
  initialSegment?: string;
  /** O segmento escolhido por quem usa a janela, para trocar de aba por fora (com `onSegmentChange`); sem ele, a janela cuida sozinha. */
  segment?: string;
};

/**
 * A janela de detalhe em segmentos (2026-12-06, a pedido: "abra o refact da fast-erp, clique na linha de um orçamento,
 * quero exatamente aquele design aqui"), trazida da `PreviaLinha` do ERP no modo segmentado: no meio da tela, em dois
 * painéis sobre o fundo agrupado. À esquerda, o rótulo pequeno, o título, "Seções" e os segmentos com o glifo e a
 * contagem, o escolhido em branco com o fio, e as ações no pé; à direita, o quadro branco com o X no canto, a
 * identidade fixa, a linha pontilhada e o segmento escolhido, que rola. No celular a coluna sobe e vira uma fila.
 */
export function SegmentedWindow({ open, onClose, eyebrow, title, segments, identity, actions, onSegmentChange, initialSegment, segment }: SegmentedWindowProps) {
  return (
    <Dialog open={open} onClose={onClose} label={`${eyebrow}: ${title}`} size="xl" surface="solid" focusOnOpen={false} className={styles.window}>
      {open && <WindowBody onClose={onClose} eyebrow={eyebrow} title={title} segments={segments} identity={identity} actions={actions} onSegmentChange={onSegmentChange} initialSegment={initialSegment} segment={segment} />}
    </Dialog>
  );
}

function WindowBody({ onClose, eyebrow, title, segments, identity, actions, onSegmentChange, initialSegment, segment }: Omit<SegmentedWindowProps, "open">) {
  const [own, setOwn] = useState(initialSegment ?? segments[0]?.id ?? "");
  const active = segment ?? own;
  const current = segments.find((entry) => entry.id === active) ?? segments[0];
  const choose = (id: string) => {
    setOwn(id);
    onSegmentChange?.(id);
  };
  const tabs = useTabList(
    segments.map((entry) => entry.id),
    current?.id ?? "",
    choose,
  );

  return (
    <>
      <nav className={styles.side} aria-label="Seções">
        <div className={styles.sideTop}>
          <small>{eyebrow}</small>
          <strong title={title}>{title}</strong>
        </div>
        <span className={styles.sideLabel}>Seções</span>
        <div className={styles.segments} {...tabs.listProps}>
          {segments.map(({ id, label, icon: Glyph, count }) => (
            <button key={id} type="button" className={styles.segment} onClick={() => choose(id)} {...tabs.tabProps(id)}>
              <Glyph aria-hidden="true" weight={current?.id === id ? "duotone" : "regular"} />
              <span>{label}</span>
              {count !== undefined && count > 0 && <small>{count}</small>}
            </button>
          ))}
        </div>
        {actions && actions.length > 0 && (
          <div className={styles.actions}>
            <span className={styles.sideLabel}>Ações</span>
            {actions.map(({ label, icon: Glyph, onClick, tone, disabled }) => (
              <button key={label} type="button" className={styles.action} data-tone={tone} disabled={disabled} onClick={onClick}>
                <Glyph aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
      </nav>

      <section className={styles.frame} aria-label={title}>
        <span className={styles.close}>
          <IconButton label="Fechar" variant="ghost" size="sm" onClick={onClose}>
            <XIcon />
          </IconButton>
        </span>
        {identity && <div className={styles.identity}>{identity}</div>}
        <div key={current?.id} className={styles.body} role="tabpanel" aria-label={current?.label}>
          {current?.content}
        </div>
      </section>
    </>
  );
}

export type IdentityLine = { icon: Icon; label: string; href?: string };

/**
 * A identidade no alto do quadro, no desenho da do ERP: a marca de 48px, o título com as pílulas na mesma linha, as
 * linhas de dados com glifo em duas colunas e os selos embaixo.
 */
export function WindowIdentity({ media, title, pills, lines = [], badges }: { media: ReactNode; title: string; pills?: ReactNode; lines?: IdentityLine[]; badges?: ReactNode }) {
  return (
    <div className={styles.who}>
      <span className={styles.media}>{media}</span>
      <div className={styles.whoInfo}>
        <div className={styles.whoTitleRow}>
          <span className={styles.whoTitle} title={title}>
            {title}
          </span>
          {pills}
        </div>
        {lines.length > 0 && (
          <div className={styles.whoLines}>
            {lines.map(({ icon: Glyph, label, href }) =>
              href ? (
                <a key={label} className={styles.whoLine} href={href}>
                  <Glyph aria-hidden="true" />
                  {label}
                </a>
              ) : (
                <span key={label} className={styles.whoLine}>
                  <Glyph aria-hidden="true" />
                  {label}
                </span>
              ),
            )}
          </div>
        )}
        {badges && <div className={styles.whoBadges}>{badges}</div>}
      </div>
    </div>
  );
}

/** A pílula do título: o código em cinza com o "#", ou o valor em verde. */
export function WindowPill({ tone = "code", icon: Glyph = HashIcon, children }: { tone?: "code" | "value"; icon?: Icon; children: ReactNode }) {
  return (
    <span className={styles.pill} data-tone={tone}>
      <Glyph aria-hidden="true" />
      {children}
    </span>
  );
}

export type WindowField = { label: string; value: ReactNode; span?: 1 | 2 | "total"; strong?: boolean };

/**
 * Os campos de um segmento em grade de quatro colunas (duas no celular), o rótulo pequeno em cima e o valor embaixo,
 * em seções separadas pela linha pontilhada, como as da prévia do ERP.
 */
export function WindowFields({ sections }: { sections: { title?: string; fields: WindowField[] }[] }) {
  return (
    <div className={styles.sections}>
      {sections
        .filter((section) => section.fields.length > 0)
        .map((section, index) => (
          <div key={section.title ?? index} className={styles.section}>
            {section.title && <p className={styles.sectionTitle}>{section.title}</p>}
            <dl className={styles.grid}>
              {section.fields.map((field) => (
                <div key={field.label} className={styles.field} data-span={field.span ?? 1}>
                  <dt>{field.label}</dt>
                  <dd data-strong={field.strong || undefined}>{field.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
    </div>
  );
}

export { styles as segmentedWindow };
