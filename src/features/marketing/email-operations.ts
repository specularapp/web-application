import { cloneWithIds, createRow, relayout } from "./email-blocks";
import type { Block, EmailDocument, EmailSettings, Row } from "./email-document";

/*
 * Os gestos do editor sobre o documento, um por função e sem efeito colateral: cada uma recebe o
 * documento e devolve outro. O editor só chama estas funções (e guarda a anterior para desfazer), então
 * mexer em como algo funciona é mexer num lugar só.
 */

type Doc = EmailDocument;

const mapRows = (doc: Doc, fn: (row: Row) => Row): Doc => ({ ...doc, rows: doc.rows.map(fn) });

const mapBlocks = (doc: Doc, fn: (block: Block) => Block): Doc => mapRows(doc, (row) => ({ ...row, columns: row.columns.map((column) => ({ ...column, blocks: column.blocks.map(fn) })) }));

export function findBlock(doc: Doc, blockId: string) {
  for (const row of doc.rows) for (const column of row.columns) {
    const index = column.blocks.findIndex((block) => block.id === blockId);
    if (index >= 0) return { row, column, block: column.blocks[index], index };
  }
  return null;
}

export const findRow = (doc: Doc, rowId: string) => doc.rows.find((row) => row.id === rowId) ?? null;

export const updateSettings = (doc: Doc, patch: Partial<EmailSettings>): Doc => ({ ...doc, settings: { ...doc.settings, ...patch } });

/* ---------------------------------------------- linhas ---------------------------------------------- */

export function insertRow(doc: Doc, row: Row, index = doc.rows.length): Doc {
  const rows = [...doc.rows];
  rows.splice(index, 0, row);
  return { ...doc, rows };
}

export const addRow = (doc: Doc, layout: number[], index?: number) => insertRow(doc, createRow(layout), index);

export function moveRow(doc: Doc, rowId: string, toIndex: number): Doc {
  const from = doc.rows.findIndex((row) => row.id === rowId);
  if (from < 0) return doc;
  const rows = [...doc.rows];
  const [row] = rows.splice(from, 1);
  rows.splice(toIndex > from ? toIndex - 1 : toIndex, 0, row);
  return { ...doc, rows };
}

export const updateRow = (doc: Doc, rowId: string, patch: Partial<Row>): Doc => mapRows(doc, (row) => (row.id === rowId ? { ...row, ...patch } : row));

export const setRowLayout = (doc: Doc, rowId: string, layout: number[]): Doc => mapRows(doc, (row) => (row.id === rowId ? relayout(row, layout) : row));

export function duplicateRow(doc: Doc, rowId: string): { doc: Doc; id: string | null } {
  const index = doc.rows.findIndex((row) => row.id === rowId);
  if (index < 0) return { doc, id: null };
  const copy = cloneWithIds(doc.rows[index]);
  return { doc: insertRow(doc, copy, index + 1), id: copy.id };
}

export const removeRow = (doc: Doc, rowId: string): Doc => ({ ...doc, rows: doc.rows.filter((row) => row.id !== rowId) });

/* ---------------------------------------------- blocos ---------------------------------------------- */

export function insertBlock(doc: Doc, columnId: string, block: Block, index?: number): Doc {
  return mapRows(doc, (row) => ({
    ...row,
    columns: row.columns.map((column) => {
      if (column.id !== columnId) return column;
      const blocks = [...column.blocks];
      blocks.splice(index ?? blocks.length, 0, block);
      return { ...column, blocks };
    }),
  }));
}

/** Leva um bloco para outra posição, na mesma coluna ou em outra. */
export function moveBlock(doc: Doc, blockId: string, columnId: string, index: number): Doc {
  const found = findBlock(doc, blockId);
  if (!found) return doc;
  const sameColumn = found.column.id === columnId;
  const without = mapRows(doc, (row) => ({ ...row, columns: row.columns.map((column) => ({ ...column, blocks: column.blocks.filter((block) => block.id !== blockId) })) }));
  return insertBlock(without, columnId, found.block, sameColumn && index > found.index ? index - 1 : index);
}

export const updateBlock = (doc: Doc, blockId: string, patch: Partial<Block>): Doc => mapBlocks(doc, (block) => (block.id === blockId ? ({ ...block, ...patch } as Block) : block));

export function duplicateBlock(doc: Doc, blockId: string): { doc: Doc; id: string | null } {
  const found = findBlock(doc, blockId);
  if (!found) return { doc, id: null };
  const copy = cloneWithIds(found.block);
  return { doc: insertBlock(doc, found.column.id, copy, found.index + 1), id: copy.id };
}

export const removeBlock = (doc: Doc, blockId: string): Doc => mapRows(doc, (row) => ({ ...row, columns: row.columns.map((column) => ({ ...column, blocks: column.blocks.filter((block) => block.id !== blockId) })) }));

/** Um bloco solto no fim do e-mail (clique no painel, sem arrastar): entra numa linha nova de uma coluna. */
export function appendBlock(doc: Doc, block: Block): Doc {
  const row = createRow([1], [[block]]);
  return insertRow(doc, row);
}
