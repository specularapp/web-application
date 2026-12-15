import type { CatalogKind, CatalogUnit } from "@/features/catalog/summary";
import type { QuotePaymentMethod } from "@/features/quotes/summary";

export type { CatalogKind, CatalogUnit };

/*
 * A venda depois do orçamento aprovado, no caminho do SAP B1 (2026-12-09): pedido de venda, entrega, nota fiscal de
 * saída e devolução. Pedido e nota dividem o esqueleto (número, cliente, itens, total, situação, datas e de onde
 * nasceram), lido pela mesma prancha; o que só um tem fica no bloco dele (`order` ou `invoice`).
 *
 * Módulo sem servidor: a tela e o serviço leem daqui.
 */

export type DocumentKindId = "pedidos" | "notas";

/**
 * A situação do pedido não é gravada: sai das linhas (quanto já foi entregue e faturado) e das marcas do pedido.
 * "Em andamento" é o pedido com parte entregue ou faturada; "concluído" é tudo entregue e faturado; "fechado" é o
 * fechar do B1, que dá o que falta por encerrado.
 */
export type OrderStatus = "aberto" | "producao" | "andamento" | "faturado" | "concluido" | "fechado" | "cancelado";

export type InvoiceStatus = "aguardando" | "autorizada" | "rejeitada" | "cancelada";

export type DocumentStatus = OrderStatus | InvoiceStatus;

export type InvoiceKind = "nfse" | "nfe";

export type DocumentPerson = { name: string; avatarUrl: string | null };

export type DocumentClient = DocumentPerson & { id: string | null; company?: string; email?: string; document?: string };

/** Uma linha do documento, com preço unitário em centavos e o quanto dela já seguiu adiante. */
export type DocumentLine = {
  id: string;
  name: string;
  description: string;
  unit: CatalogUnit;
  /** Produto ou serviço, pela unidade (2026-12-10): é o que decide se a linha vai na NF-e ou na NFS-e. */
  kind: CatalogKind;
  quantity: number;
  unitPrice: number;
  catalogItemId: string | null;
  trackStock: boolean;
  /** No pedido: quanto já saiu nas entregas. */
  delivered: number;
  /** No pedido: quanto já entrou em nota. */
  invoiced: number;
  /** Na nota: quanto já voltou em devolução. */
  credited: number;
};

export type OrderDelivery = {
  id: string;
  number: string;
  date: string;
  note: string;
  cancelled: boolean;
  lines: { lineId: string; name: string; quantity: number }[];
};

export type OrderInvoiceRef = { id: string; number: string; status: InvoiceStatus; total: number; issuedAt: string };

export type InvoiceInstallment = { id: string; number: number; amount: number; received: number; dueDate: string; paidAt: string | null };

export type InvoiceCreditNote = { id: string; number: string; date: string; amount: number; reason: string; returnStock: boolean };

export type InvoiceFiscal = {
  kind: InvoiceKind;
  number: string | null;
  series: string | null;
  accessKey: string | null;
  verificationCode: string | null;
  protocol: string | null;
  provider: string | null;
  authorizedAt: string | null;
  rejectionReason: string | null;
  pdfUrl: string | null;
  xmlUrl: string | null;
};

export type SalesDocument = {
  id: string;
  kind: DocumentKindId;
  /** O código que a pessoa vê e fala, como "PED-2026-0012" ou "NF-2026-0003". */
  number: string;
  title: string;
  status: DocumentStatus;
  client: DocumentClient;
  owner: DocumentPerson;
  issuedAt: string;
  /** A data que manda no documento: a entrega do pedido ou o primeiro vencimento da nota. */
  keyDate: string | null;
  lines: DocumentLine[];
  /** Em centavos. */
  subtotal: number;
  discount: number;
  total: number;
  installments: number;
  paymentMethod: QuotePaymentMethod;
  notes: string;
  /** O documento de onde este nasceu: o orçamento do pedido, o pedido da nota. */
  origin: { id: string; number: string } | null;
  cancelReason: string | null;
  order?: {
    deliveries: OrderDelivery[];
    invoices: OrderInvoiceRef[];
    productionStartedAt: string | null;
    closedAt: string | null;
  };
  invoice?: {
    fiscal: InvoiceFiscal;
    chargeId: string | null;
    installments: InvoiceInstallment[];
    creditNotes: InvoiceCreditNote[];
  };
};

export type SalesClientOption = {
  id: string;
  name: string;
  company: string | null;
  avatarUrl: string | null;
  document: string | null;
  creditLimit: number | null;
};

export type SalesCatalogOption = {
  id: string;
  name: string;
  kind: CatalogKind;
  unit: CatalogUnit;
  price: number;
  trackStock: boolean;
  onHand: number;
  committed: number;
};

export type SalesQuoteOption = { id: string; number: string; title: string; clientName: string };

export type SalesLookups = {
  clients: SalesClientOption[];
  catalog: SalesCatalogOption[];
  /** Orçamentos aprovados que ainda não viraram pedido nem cobrança direta. */
  quotes: SalesQuoteOption[];
  /** As contas com o banco, o tipo e o matiz, para o seletor mostrar a logo do banco (2026-12-15). */
  accounts: { id: string; name: string; isDefault: boolean; bank: string | null; kind: import("@/features/finance/accounts").AccountKind; hue: import("@/features/finance/accounts").AccountHue }[];
  categories: { id: string; name: string }[];
};

export type DocumentsData = {
  /** O instante da leitura: as datas relativas da tela partem dele. */
  now: string;
  documents: SalesDocument[];
  lookups: SalesLookups;
};

/** O nome de cada tipo numa linha da venda (2026-12-10): produto vai na NF-e, serviço na NFS-e. */
export const lineKindLabels: Record<CatalogKind, string> = { product: "Produto", service: "Serviço" };

export const lineTotal = (line: Pick<DocumentLine, "quantity" | "unitPrice">) => Math.round(line.quantity * line.unitPrice);

/** O que ainda falta entregar e faturar de uma linha do pedido. */
export const toDeliver = (line: DocumentLine) => Math.max(0, line.quantity - line.delivered);
export const toInvoice = (line: DocumentLine) => Math.max(0, line.quantity - line.invoiced);
export const toCredit = (line: DocumentLine) => Math.max(0, line.quantity - line.credited);

/** A quantidade como se lê: sem casas quando é inteira, com vírgula quando não é. */
export const quantityLabel = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

/** Quanto a nota ainda tem em aberto no título a receber. */
export const invoiceOpen = (document: SalesDocument) =>
  (document.invoice?.installments ?? []).reduce((sum, installment) => sum + (installment.paidAt ? 0 : installment.amount - installment.received), 0);

/** Quanto a nota já recebeu (dinheiro, crédito ou devolução). */
export const invoiceReceived = (document: SalesDocument) => (document.invoice?.installments ?? []).reduce((sum, installment) => sum + installment.received, 0);
