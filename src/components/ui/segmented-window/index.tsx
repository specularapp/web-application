"use client";

import { HashIcon, XIcon, type Icon } from "../icon";
import { useState, type FormEvent, type ReactNode, type Ref } from "react";
import { useFloatingActionsRegistration, type FloatingActions } from "@/components/layout/floating-actions";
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
  /**
   * Com ele a janela vira formulário (2026-12-08, a pedido: "tudo em cadastro, nos adicionar, precisa usar o mesmo modelo
   * que temos [...] igual tem do adicionar WhatsApp"): o quadro inteiro é um `<form>`, então os campos de todos os
   * segmentos vão juntos no envio, e o `footer` fica preso embaixo do segmento, com cancelar e salvar.
   */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  /** O formulário do quadro, para a barra flutuante do celular disparar o mesmo envio. */
  formRef?: Ref<HTMLFormElement>;
  /** O pé fixo do quadro, abaixo do segmento: no formulário, cancelar e salvar. No celular some, porque a barra flutuante assume. */
  footer?: ReactNode;
  /** Trava o X enquanto algo está sendo salvo. */
  closeDisabled?: boolean;
  /**
   * Salvar e sair na barra flutuante do celular, onde o pé some. Registrado aqui dentro, e não por quem monta a janela:
   * o registro vale pela profundidade da camada, e de fora ele ficava abaixo da bandeja, cujo "Fechar" ganhava.
   */
  floating?: FloatingActions;
};

/**
 * A janela de detalhe em segmentos (2026-12-06, a pedido: "abra o refact da fast-erp, clique na linha de um orçamento,
 * quero exatamente aquele design aqui"), trazida da `PreviaLinha` do ERP no modo segmentado: no meio da tela, em dois
 * painéis sobre o fundo agrupado. À esquerda, o rótulo pequeno, o título, "Seções" e os segmentos com o glifo e a
 * contagem, o escolhido em branco com o fio, e as ações no pé; à direita, o quadro branco com o X no canto, a
 * identidade fixa, a linha pontilhada e o segmento escolhido, que rola. No celular a coluna sobe e vira uma fila.
 */
export function SegmentedWindow({ open, ...rest }: SegmentedWindowProps) {
  return (
    <Dialog open={open} onClose={rest.onClose} label={`${rest.eyebrow}: ${rest.title}`} size="xl" surface="solid" focusOnOpen={false} className={styles.window}>
      {open && <WindowBody {...rest} />}
    </Dialog>
  );
}

function WindowBody({ onClose, eyebrow, title, segments, identity, actions, onSegmentChange, initialSegment, segment, onSubmit, formRef, footer, closeDisabled, floating }: Omit<SegmentedWindowProps, "open">) {
  useFloatingActionsRegistration(floating ?? null);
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

  const frame = (
    <>
      <span className={styles.close}>
        <IconButton label="Fechar" variant="ghost" size="sm" disabled={closeDisabled} onClick={onClose}>
          <XIcon />
        </IconButton>
      </span>
      {identity && <div className={styles.identity}>{identity}</div>}
      <div key={current?.id} className={styles.body} role="tabpanel" data-reveal="" aria-label={current?.label}>
        {current?.content}
      </div>
    </>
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

      {onSubmit ? (
        <form ref={formRef} className={styles.frame} data-form="" aria-label={title} noValidate onSubmit={onSubmit}>
          {frame}
          {footer && <footer className={styles.foot}>{footer}</footer>}
        </form>
      ) : (
        <section className={styles.frame} aria-label={title}>
          {frame}
          {footer && <footer className={styles.foot}>{footer}</footer>}
        </section>
      )}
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

/**
 * Os campos de um formulário na janela, no desenho do conectar do WhatsApp: seções empilhadas, separadas pela mesma
 * linha pontilhada dos campos de leitura, cada uma com o título curto quando agrupa mais de um campo e os campos
 * soltos no quadro, sem painel por baixo e sem linha de dica, como os campos da casa.
 */
export function WindowForm({ children }: { children: ReactNode }) {
  return <div className={styles.sections}>{children}</div>;
}

export function WindowFormSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className={styles.section} aria-label={title}>
      {title && <p className={styles.sectionTitle}>{title}</p>}
      <div className={styles.formFields}>{children}</div>
    </section>
  );
}

/** Campos lado a lado, dois ou três; abaixo de 34rem de quadro eles empilham. */
export function WindowFormRow({ columns = 2, children }: { columns?: 2 | 3; children: ReactNode }) {
  return (
    <div className={styles.formRow} data-columns={columns}>
      {children}
    </div>
  );
}

/** O recado do formulário que não é de um campo só, anunciado. */
export function WindowFormAlert({ children }: { children: ReactNode }) {
  return (
    <p className={styles.formAlert} role="alert">
      {children}
    </p>
  );
}

export { styles as segmentedWindow };
