"use client";

import type { ComponentPropsWithoutRef, ReactNode, Ref } from "react";
import { useTabList } from "@/hooks/use-tab-list";
import { ArrowsOutCardinalIcon, CopyIcon, TrashIcon, XIcon, type Icon } from "../icon";
import { IconButton } from "../icon-button";
import { Switch } from "../switch";
import styles from "./builder.module.css";

/** A área de trabalho do construtor: o painel de um lado e o palco do outro. */
export function BuilderWorkspace({ children }: { children: ReactNode }) {
  return <div className={styles.workspace}>{children}</div>;
}

export function BuilderSidebar({ label, children }: { label: string; children: ReactNode }) {
  return (
    <aside className={styles.sidebar} aria-label={label}>
      {children}
    </aside>
  );
}

export type BuilderTab<T extends string> = { value: T; label: string; icon: Icon };

/** As partes do painel, em abas iguais de ponta a ponta. */
export function BuilderTabs<T extends string>({ label, tabs, value, onChange }: { label: string; tabs: readonly BuilderTab<T>[]; value: T; onChange: (value: T) => void }) {
  const list = useTabList(
    tabs.map((tab) => tab.value),
    value,
    onChange,
  );
  return (
    <div className={styles.tabs} aria-label={label} {...list.listProps}>
      {tabs.map(({ value: entry, label: name, icon: Glyph }) => (
        <button key={entry} type="button" className={styles.tab} {...list.tabProps(entry)} onClick={() => onChange(entry)}>
          <Glyph aria-hidden="true" />
          {name}
        </button>
      ))}
    </div>
  );
}

/** O miolo do painel, que rola por conta. */
export function BuilderBody({ children }: { children: ReactNode }) {
  return <div className={styles.body}>{children}</div>;
}

export function BuilderPalette({ children }: { children: ReactNode }) {
  return <div className={styles.palette}>{children}</div>;
}

export type BuilderPaletteItemProps = Omit<ComponentPropsWithoutRef<"button">, "children" | "type" | "className"> & {
  icon: Icon;
  label: string;
  dragging?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

/** Uma peça do painel: clica para adicionar, arrasta para escolher onde cai. Quem liga o arrastar é a tela. */
export function BuilderPaletteItem({ icon: Glyph, label, dragging = false, ref, ...props }: BuilderPaletteItemProps) {
  return (
    <button type="button" ref={ref} className={styles.paletteItem} data-dragging={dragging || undefined} title="Arraste ou clique para adicionar" {...props}>
      <Glyph aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

/** A etiqueta que acompanha o ponteiro enquanto algo é arrastado. */
export function BuilderDragChip({ children }: { children: ReactNode }) {
  return <span className={styles.dragChip}>{children}</span>;
}

/** O topo das propriedades: o que está selecionado e o que se faz com ele. */
export function BuilderPropsHead({ title, onDuplicate, onRemove, onClose }: { title: string; onDuplicate?: () => void; onRemove?: () => void; onClose: () => void }) {
  return (
    <header className={styles.propsHead}>
      <strong>{title}</strong>
      {onDuplicate && (
        <IconButton label="Duplicar" variant="ghost" size="sm" onClick={onDuplicate}>
          <CopyIcon />
        </IconButton>
      )}
      {onRemove && (
        <IconButton label="Excluir" variant="ghost" size="sm" onClick={onRemove}>
          <TrashIcon />
        </IconButton>
      )}
      <IconButton label="Fechar as propriedades" variant="ghost" size="sm" onClick={onClose}>
        <XIcon />
      </IconButton>
    </header>
  );
}

export function BuilderProps({ children }: { children: ReactNode }) {
  return <div className={styles.props}>{children}</div>;
}

export function BuilderSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

/** Uma propriedade numa linha: o nome à esquerda e o controle à direita. */
export function BuilderRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <span>{label}</span>
      {children}
    </div>
  );
}

export function BuilderHint({ children }: { children: ReactNode }) {
  return <p className={styles.hint}>{children}</p>;
}

export function BuilderListRow({ children }: { children: ReactNode }) {
  return <div className={styles.listRow}>{children}</div>;
}

/** Uma linha de interruptor: o que ele faz escrito ao lado, em duas linhas. */
export function BuilderSwitchRow({ title, description, checked, onChange }: { title: string; description?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className={styles.toggle}>
      <span>
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
      <Switch size="sm" aria-label={title} checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </div>
  );
}

/** Uma lista de lugares do que se constrói (páginas, telas): cada linha abre um e leva as ações dela. */
export function BuilderList({ children }: { children: ReactNode }) {
  return <ol className={styles.list}>{children}</ol>;
}

export function BuilderListItem({ title, caption, current = false, onOpen, actions }: { title: string; caption?: string; current?: boolean; onOpen: () => void; actions?: ReactNode }) {
  return (
    <li className={styles.listItem} data-current={current || undefined}>
      <button type="button" className={styles.listOpen} aria-current={current ? "page" : undefined} onClick={onOpen}>
        <strong>{title}</strong>
        {caption && <small>{caption}</small>}
      </button>
      {actions}
    </li>
  );
}

export type BuilderDevice = "desktop" | "mobile" | "bare";

/** O palco: o que se constrói, dentro do aparelho, e a barra flutuante no pé. */
export function BuilderStage({ label, device, dock, children }: { label: string; device: BuilderDevice; dock?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.stage} aria-label={label}>
      <div className={styles.scroll} data-device={device}>
        {children}
      </div>
      {dock}
    </section>
  );
}

export function BuilderDock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.dock} role="toolbar" aria-label={label}>
      {children}
    </div>
  );
}

export function BuilderDockGroup({ children }: { children: ReactNode }) {
  return <span className={styles.dockGroup}>{children}</span>;
}

export function BuilderDockNote({ children }: { children: ReactNode }) {
  return <span className={styles.dockNote}>{children}</span>;
}

export type BuilderBlockProps = {
  /** O nome do que está ali, na etiqueta e para o leitor de tela: "Pergunta 2". */
  tag: string;
  selected: boolean;
  onSelect: () => void;
  dragging?: boolean;
  /** Quem recebe o soltar, quando a tela liga o arrastar. */
  ref?: Ref<HTMLDivElement>;
  /** As props da alça de arrastar; sem elas o bloco não tem alça. */
  handle?: ComponentPropsWithoutRef<"button"> & { ref?: Ref<HTMLButtonElement> };
  onDuplicate?: () => void;
  onRemove?: () => void;
  children: ReactNode;
};

/**
 * Um bloco selecionável dentro do palco: o contorno de edição, a etiqueta com o nome e as ferramentas (arrastar,
 * duplicar, excluir), que só aparecem no hover ou na seleção. O teclado chega nele por um botão invisível que o
 * Tab alcança; o mouse clica no próprio bloco.
 */
export function BuilderBlock({ tag, selected, onSelect, dragging = false, ref, handle, onDuplicate, onRemove, children }: BuilderBlockProps) {
  return (
    <div
      ref={ref}
      role="presentation"
      className={styles.block}
      data-selected={selected || undefined}
      data-dragging={dragging || undefined}
      onClick={(event) => {
        event.stopPropagation();
        if (!selected) onSelect();
      }}
    >
      {!selected && <button type="button" className={styles.pick} aria-label={`Selecionar ${tag}`} onClick={onSelect} />}
      {children}
      <span className={styles.blockTag}>{tag}</span>
      {(handle || onDuplicate || onRemove) && (
        <div role="presentation" className={styles.blockTools} onClick={(event) => event.stopPropagation()}>
          {handle && (
            <button type="button" aria-label={`Arrastar ${tag}`} title="Arrastar" {...handle} className={styles.blockHandle}>
              <ArrowsOutCardinalIcon />
            </button>
          )}
          {onDuplicate && (
            <button type="button" aria-label={`Duplicar ${tag}`} title="Duplicar" onClick={onDuplicate}>
              <CopyIcon />
            </button>
          )}
          {onRemove && (
            <button type="button" aria-label={`Excluir ${tag}`} title="Excluir" onClick={onRemove}>
              <TrashIcon />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** A linha que mostra onde o que está sendo arrastado vai cair. */
export function BuilderDropLine({ label }: { label?: string }) {
  return (
    <div className={styles.dropLine} aria-hidden="true">
      {label && <span>{label}</span>}
    </div>
  );
}
