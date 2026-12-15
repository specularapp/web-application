import type { ChargeMethod } from "./summary";

/*
 * O recebimento por cliente (2026-12-09, no caminho do SAP B1): o dinheiro que entrou de um cliente numa conta,
 * repartido entre as parcelas em aberto dele, com baixa parcial, desconto e juros por parcela. O que sobra vira
 * crédito do cliente. Módulo sem servidor: a tela e o serviço leem daqui.
 */

export type ReceiptAllocation = {
  installmentId: string;
  chargeTitle: string;
  reference: string;
  number: number;
  amount: number;
  discount: number;
  interest: number;
};

export type FinanceReceipt = {
  id: string;
  number: string;
  clientId: string | null;
  clientName: string;
  clientCompany: string | null;
  avatarUrl: string | null;
  date: string;
  accountId: string;
  method: ChargeMethod;
  /** O que entrou na conta, em centavos. */
  amount: number;
  creditUsed: number;
  /** O que sobrou e ficou de crédito para o cliente. */
  advance: number;
  note: string;
  cancelled: boolean;
  cancelReason: string | null;
  allocations: ReceiptAllocation[];
  createdAt: string;
};

/** Uma parcela em aberto de um cliente, com o que falta dela. */
export type OpenItem = {
  installmentId: string;
  chargeId: string;
  title: string;
  /** O código que a pessoa reconhece: a nota quando a cobrança nasceu de uma, senão a própria cobrança. */
  reference: string;
  number: number;
  count: number;
  amount: number;
  received: number;
  open: number;
  dueDate: string;
};

export type AgingBucket = "current" | "d30" | "d60" | "d90" | "older";

/** A conta corrente do cliente: o que deve, o que venceu, o crédito, o que ainda vai ser faturado e o limite. */
export type ClientStatement = {
  clientId: string;
  name: string;
  company: string | null;
  avatarUrl: string | null;
  creditLimit: number | null;
  receivable: number;
  overdue: number;
  credit: number;
  toInvoice: number;
  aging: Record<AgingBucket, number>;
  openItems: OpenItem[];
};

export type ReceiptsScreenData = {
  receipts: FinanceReceipt[];
  statements: ClientStatement[];
  /** As contas com o banco, o tipo e o matiz, para o seletor mostrar a logo do banco (2026-12-15). */
  accounts: { id: string; name: string; isDefault: boolean; bank: string | null; kind: import("@/features/finance/accounts").AccountKind; hue: import("@/features/finance/accounts").AccountHue }[];
  today: string;
};

export const agingBuckets: { id: AgingBucket; label: string }[] = [
  { id: "current", label: "A vencer" },
  { id: "d30", label: "Até 30 dias" },
  { id: "d60", label: "31 a 60 dias" },
  { id: "d90", label: "61 a 90 dias" },
  { id: "older", label: "Mais de 90 dias" },
];

/** A faixa de atraso de uma parcela, pela distância entre o vencimento e hoje. */
export function agingOf(dueDate: string, today: string): AgingBucket {
  const days = Math.floor((Date.parse(today) - Date.parse(dueDate)) / 86_400_000);
  if (days <= 0) return "current";
  if (days <= 30) return "d30";
  if (days <= 60) return "d60";
  if (days <= 90) return "d90";
  return "older";
}

/** O que o cliente ainda pode comprar a prazo; nulo quando não há limite. */
export const creditAvailable = (statement: Pick<ClientStatement, "creditLimit" | "receivable" | "toInvoice" | "credit">) =>
  statement.creditLimit === null ? null : statement.creditLimit - statement.receivable - statement.toInvoice + statement.credit;
