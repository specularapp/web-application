import type { QuotePaymentMethod } from "@/features/quotes/summary";

/*
 * O que vem depois do orçamento aprovado: o pedido e a nota fiscal. Os dois são documentos de venda com o mesmo
 * esqueleto (número, cliente, itens, total, situação, datas e de onde nasceram), lidos pela mesma prancha. Por
 * enquanto a tela lê dados de exemplo; quando o banco entrar, só a leitura e as ações trocam.
 */

export type DocumentKindId = "pedidos" | "notas";

export type OrderStatus = "aberto" | "producao" | "faturado" | "entregue" | "cancelado";

export type InvoiceStatus = "rascunho" | "processando" | "autorizada" | "rejeitada" | "cancelada";

export type DocumentStatus = OrderStatus | InvoiceStatus;

export type DocumentPerson = { name: string; avatarUrl: string | null };

export type DocumentClient = DocumentPerson & { company?: string; email?: string; document?: string };

/** Uma linha do documento, com preço unitário em centavos. */
export type DocumentLine = { id: string; name: string; quantity: number; unitPrice: number };

export type SalesDocument = {
  id: string;
  /** O código que a pessoa vê e fala, como "PED-2026-0012" ou "NFS-e 000231". */
  number: string;
  title: string;
  status: DocumentStatus;
  client: DocumentClient;
  owner: DocumentPerson;
  issuedAt: string;
  /** A data que manda no documento: a entrega do pedido ou o vencimento da nota. */
  keyDate: string | null;
  lines: DocumentLine[];
  /** Em centavos. */
  discount: number;
  installments: number;
  paymentMethod: QuotePaymentMethod;
  /** O documento de onde este nasceu: o orçamento do pedido, o pedido da nota. */
  origin?: string;
  /** O que só um dos dois tem, em pares de rótulo e valor: série, chave de acesso, imposto retido. */
  facts?: { label: string; value: string }[];
};

export type DocumentsSample = {
  /** O instante em que a amostra foi montada: as datas relativas da tela partem dele. */
  now: string;
  documents: SalesDocument[];
};

export const documentTotal = (document: SalesDocument) =>
  Math.max(0, document.lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0) - document.discount);
