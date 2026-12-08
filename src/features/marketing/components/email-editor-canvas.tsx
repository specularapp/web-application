"use client";

import { useDndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import { ArrowDownIcon, ArrowUpIcon, ArrowsOutCardinalIcon, CopyIcon, PlusIcon, TrashIcon } from "@/components/ui/icon";
import { memo, useMemo, type CSSProperties, type ReactNode } from "react";
import { blockLabel } from "../email-blocks";
import { blockHtml } from "../email-render";
import type { Block, EmailDocument, EmailSettings, HeadingBlock, Row, TextBlock } from "../email-document";
import styles from "./email-editor.module.css";
import { EmailMarkup } from "./email-markup";
import { RichText } from "./email-editor-rich-text";
import type { Selection } from "./use-email-doc";

/** Onde o que está sendo arrastado vai cair: entre blocos de uma coluna, ou entre linhas. */
export type DropTarget = { type: "block"; columnId: string; index: number } | { type: "row"; index: number } | null;

export type CanvasActions = {
  select: (selection: Selection) => void;
  changeBlock: (id: string, patch: Partial<Block>, key?: string) => void;
  duplicateBlock: (id: string) => void;
  removeBlock: (id: string) => void;
  duplicateRow: (id: string) => void;
  removeRow: (id: string) => void;
  moveRow: (id: string, direction: -1 | 1) => void;
};

const box = (spacing: Block["padding"]) => `${spacing.top}px ${spacing.right}px ${spacing.bottom}px ${spacing.left}px`;

/** O estilo do texto em edição, igual ao que o `blockHtml` escreve, para o bloco não "pular" ao clicar. */
function textStyle(block: TextBlock | HeadingBlock, settings: EmailSettings): CSSProperties {
  return {
    fontFamily: settings.fontFamily,
    fontSize: block.size,
    lineHeight: block.kind === "heading" ? 1.25 : block.lineHeight,
    fontWeight: block.kind === "heading" ? 700 : undefined,
    color: block.color || settings.textColor,
    textAlign: block.align,
  };
}

const Indicator = ({ label }: { label?: string }) => (
  <div className={styles.dropLine} aria-hidden="true">
    {label && <span>{label}</span>}
  </div>
);

/* ---------------------------------------------- bloco ---------------------------------------------- */

type BlockViewProps = { block: Block; columnId: string; index: number; settings: EmailSettings; selected: boolean; actions: CanvasActions };

const BlockView = memo(function BlockView({ block, columnId, index, settings, selected, actions }: BlockViewProps) {
  const { setNodeRef: dragRef, listeners, attributes, isDragging } = useDraggable({ id: `block:${block.id}`, data: { type: "block", id: block.id, label: blockLabel(block) } });
  const { setNodeRef: dropRef } = useDroppable({ id: `drop-block:${block.id}`, data: { accept: "block", columnId, index } });
  const name = blockLabel(block);
  const editingText = selected && (block.kind === "text" || block.kind === "heading");
  const markup = useMemo(() => (editingText ? "" : blockHtml(block, settings, { editing: true })), [block, settings, editingText]);

  return (
    <div
      ref={dropRef}
      role="presentation"
      className={styles.block}
      data-selected={selected || undefined}
      data-dragging={isDragging || undefined}
      onClick={(event) => {
        event.stopPropagation();
        if (!selected) actions.select({ kind: "block", id: block.id });
      }}
    >
      {!selected && <button type="button" className={styles.pick} aria-label={`Selecionar ${name}`} onClick={() => actions.select({ kind: "block", id: block.id })} />}
      {editingText ? (
        <div style={{ padding: box(block.padding), background: block.background || undefined, ["--pad-top" as string]: `${block.padding.top}px` }}>
          <RichText
            key={block.id}
            html={block.html}
            inline={block.kind === "heading"}
            style={textStyle(block, settings)}
            className={styles.textArea}
            onChange={(html) => actions.changeBlock(block.id, { html }, `text:${block.id}`)}
          />
        </div>
      ) : (
        <EmailMarkup className={styles.blockContent} html={markup} />
      )}

      <span className={styles.blockTag}>{name}</span>
      <div role="presentation" className={styles.blockTools} onClick={(event) => event.stopPropagation()}>
        <button type="button" className={styles.handle} aria-label={`Arrastar ${name}`} title="Arrastar" {...listeners} {...attributes} ref={dragRef}>
          <ArrowsOutCardinalIcon />
        </button>
        <button type="button" aria-label="Duplicar o bloco" title="Duplicar" onClick={() => actions.duplicateBlock(block.id)}>
          <CopyIcon />
        </button>
        <button type="button" aria-label="Excluir o bloco" title="Excluir" onClick={() => actions.removeBlock(block.id)}>
          <TrashIcon />
        </button>
      </div>
    </div>
  );
});

/* ---------------------------------------------- coluna ---------------------------------------------- */

function ColumnView({ row, columnIndex, settings, selection, actions, target, mobile }: { row: Row; columnIndex: number; settings: EmailSettings; selection: Selection; actions: CanvasActions; target: DropTarget; mobile: boolean }) {
  const column = row.columns[columnIndex];
  const total = row.layout.reduce((sum, part) => sum + part, 0);
  const width = mobile && row.stack ? "100%" : `${(row.layout[columnIndex] / total) * 100}%`;
  const { setNodeRef, isOver } = useDroppable({ id: `drop-col:${column.id}`, data: { accept: "block", columnId: column.id, index: column.blocks.length } });
  const here = target?.type === "block" && target.columnId === column.id ? target.index : -1;

  return (
    <div ref={setNodeRef} className={styles.column} style={{ width, alignSelf: row.valign === "middle" ? "center" : row.valign === "bottom" ? "flex-end" : "flex-start" }} data-over={(isOver && column.blocks.length === 0) || undefined}>
      {column.blocks.length === 0 && here < 0 && <div className={styles.emptyColumn}>Arraste um bloco para cá</div>}
      {column.blocks.map((block, index) => (
        <div key={block.id}>
          {here === index && <Indicator />}
          <BlockView block={block} columnId={column.id} index={index} settings={settings} selected={selection?.kind === "block" && selection.id === block.id} actions={actions} />
        </div>
      ))}
      {here === column.blocks.length && <Indicator label={column.blocks.length === 0 ? "Solte aqui" : undefined} />}
    </div>
  );
}

/* ---------------------------------------------- linha ---------------------------------------------- */

type RowViewProps = { row: Row; index: number; count: number; settings: EmailSettings; selection: Selection; actions: CanvasActions; target: DropTarget; mobile: boolean; width: number | string };

function RowView({ row, index, count, settings, selection, actions, target, mobile, width }: RowViewProps) {
  const { setNodeRef: dragRef, listeners, attributes, isDragging } = useDraggable({ id: `row:${row.id}`, data: { type: "row", id: row.id, label: "Linha" } });
  const { setNodeRef: dropRef } = useDroppable({ id: `drop-row:${row.id}`, data: { accept: "row", index } });
  const selected = selection?.kind === "row" && selection.id === row.id;
  const hidden = (mobile && row.hideOn === "mobile") || (!mobile && row.hideOn === "desktop");

  return (
    <div
      ref={dropRef}
      role="presentation"
      className={styles.row}
      data-selected={selected || undefined}
      data-dragging={isDragging || undefined}
      data-hidden={hidden || undefined}
      style={{ background: row.background || undefined }}
      onClick={() => actions.select({ kind: "row", id: row.id })}
    >
      {!selected && <button type="button" className={styles.pick} aria-label={`Selecionar a linha ${index + 1}`} onClick={() => actions.select({ kind: "row", id: row.id })} />}
      <div className={styles.rowInner} style={{ width, maxWidth: "100%", background: row.contentBackground || settings.contentBackground, padding: box(row.padding) }}>
        <div className={styles.columns} data-stack={(mobile && row.stack) || undefined}>
          {row.columns.map((column, columnIndex) => (
            <ColumnView key={column.id} row={row} columnIndex={columnIndex} settings={settings} selection={selection} actions={actions} target={target} mobile={mobile} />
          ))}
        </div>
      </div>

      <span className={styles.rowTag}>{hidden ? `Linha escondida no ${mobile ? "celular" : "computador"}` : "Linha"}</span>
      <button type="button" className={styles.rowHandle} aria-label="Arrastar a linha" title="Arrastar a linha" ref={dragRef} {...listeners} {...attributes} onClick={(event) => event.stopPropagation()}>
        <ArrowsOutCardinalIcon />
      </button>
      <div role="presentation" className={styles.rowTools} onClick={(event) => event.stopPropagation()}>
        <button type="button" aria-label="Subir a linha" title="Subir" disabled={index === 0} onClick={() => actions.moveRow(row.id, -1)}>
          <ArrowUpIcon />
        </button>
        <button type="button" aria-label="Descer a linha" title="Descer" disabled={index === count - 1} onClick={() => actions.moveRow(row.id, 1)}>
          <ArrowDownIcon />
        </button>
        <button type="button" aria-label="Duplicar a linha" title="Duplicar" onClick={() => actions.duplicateRow(row.id)}>
          <CopyIcon />
        </button>
        <button type="button" aria-label="Excluir a linha" title="Excluir" onClick={() => actions.removeRow(row.id)}>
          <TrashIcon />
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------- tela ---------------------------------------------- */

function EndZone({ children }: { children: ReactNode }) {
  const { setNodeRef } = useDroppable({ id: "drop-end", data: { accept: "row", index: Number.POSITIVE_INFINITY } });
  return (
    <div ref={setNodeRef} className={styles.endZone}>
      {children}
    </div>
  );
}

type CanvasProps = { doc: EmailDocument; selection: Selection; actions: CanvasActions; target: DropTarget; device: "desktop" | "mobile"; /** Sem a moldura do aparelho: o e-mail ocupa a largura de quem o hospeda. */ bare?: boolean; onAddRow: () => void };

/**
 * O e-mail no editor, sempre dentro da moldura do aparelho e desenhado com o mesmo HTML do envio. Clicar escolhe a linha ou o bloco (o painel ao
 * lado mostra as propriedades), a alça arrasta e o texto edita no lugar. Enquanto algo é arrastado, uma
 * linha laranja mostra onde vai cair. O HTML de cada bloco passa pela limpeza antes de entrar na tela.
 */
export function Canvas({ doc, selection, actions, target, device, bare = false, onAddRow }: CanvasProps) {
  const { settings } = doc;
  const mobile = device === "mobile";
  const width = bare ? "100%" : mobile ? 375 : settings.width;
  const { active } = useDndContext();
  const rowTarget = target?.type === "row" ? Math.min(target.index, doc.rows.length) : -1;

  return (
    <div role="presentation" className={styles.stage} style={{ background: settings.background, fontFamily: settings.fontFamily, color: settings.textColor, ["--link" as string]: settings.linkColor }} onClick={() => actions.select(null)} data-dragging={active ? "" : undefined} data-device={device} data-scheme="light">
      <div className={styles.paper} style={{ width: mobile && !bare ? 375 : "100%" }}>
        {settings.webVersion && (
          <p className={styles.webVersion}>
            Não está vendo direito? <u>Veja como página web</u>
          </p>
        )}

        {doc.rows.map((row, index) => (
          <div key={row.id}>
            {rowTarget === index && <Indicator label="Nova linha aqui" />}
            <RowView row={row} index={index} count={doc.rows.length} settings={settings} selection={selection} actions={actions} target={target} mobile={mobile} width={width} />
          </div>
        ))}
        {rowTarget === doc.rows.length && <Indicator label="Nova linha aqui" />}

        <EndZone>
          {doc.rows.length === 0 ? (
            <p className={styles.emptyDoc}>Arraste uma linha ou um bloco do painel para começar.</p>
          ) : (
            <button
              type="button"
              className={styles.addRow}
              onClick={(event) => {
                event.stopPropagation();
                onAddRow();
              }}
            >
              <PlusIcon aria-hidden="true" /> Adicionar linha
            </button>
          )}
        </EndZone>

        <footer className={styles.mailFooter} style={{ width, maxWidth: "100%" }}>
          {settings.footer.company && (
            <>
              Enviado por {settings.footer.company}
              <br />
            </>
          )}
          {settings.footer.address && (
            <>
              {settings.footer.address}
              <br />
            </>
          )}
          Não quer mais receber nossos e-mails? <u>Cancele a sua inscrição</u>.
        </footer>
      </div>
    </div>
  );
}
