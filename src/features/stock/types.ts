import type { BadgeTone } from "@/components/ui/badge";
import type { CatalogHue, CatalogUnit, StockMovementKind } from "@/features/catalog/summary";
import { stockMovementLabels } from "@/features/catalog/summary";

/*
 * O controle de estoque (2026-12-10, a pedido: "faça também a parte para controle de estoque"): o saldo de cada produto
 * que controla estoque, o que os pedidos abertos já reservaram, o que sobra para vender, e cada entrada, saída e ajuste
 * com o motivo. Módulo sem servidor: a tela e o serviço leem daqui.
 */

export type StockReason = "purchase" | "production" | "loss" | "damage" | "internal_use" | "sample" | "count" | "other";

/** As três operações que a pessoa faz à mão; os outros movimentos nascem dos documentos de venda. */
export type StockOperation = "entry" | "exit" | "adjustment";

export const operationReasons = {
  entry: ["purchase", "production", "other"],
  exit: ["loss", "damage", "internal_use", "sample", "other"],
  adjustment: ["count", "other"],
} as const satisfies Record<StockOperation, readonly StockReason[]>;

export const reasonLabels: Record<StockReason, string> = {
  purchase: "Compra",
  production: "Produção",
  loss: "Perda",
  damage: "Avaria",
  internal_use: "Uso interno",
  sample: "Amostra ou brinde",
  count: "Contagem de inventário",
  other: "Outro motivo",
};

export const operationLabels: Record<StockOperation, string> = { entry: "Entrada", exit: "Saída", adjustment: "Ajuste" };

/** O nome de cada movimento, o da venda incluído: "Entrega", "Devolução". */
export const movementLabels: Record<StockMovementKind, string> = stockMovementLabels;

/** Esgotado, tudo reservado, abaixo do mínimo ou normal: decidido uma vez para a tabela, o cartão e a janela. */
export type StockStatus = "esgotado" | "reservado" | "baixo" | "normal";

export const statusLooks: Record<StockStatus, { label: string; tone: Extract<BadgeTone, "danger" | "warning" | "success"> }> = {
  esgotado: { label: "Esgotado", tone: "danger" },
  reservado: { label: "Tudo reservado", tone: "danger" },
  baixo: { label: "Estoque baixo", tone: "warning" },
  normal: { label: "Normal", tone: "success" },
};

export function stockStatusOf(level: { onHand: number; available: number; minimum: number }): StockStatus {
  if (level.onHand <= 0) return "esgotado";
  if (level.available <= 0) return "reservado";
  if (level.available <= level.minimum) return "baixo";
  return "normal";
}

/** Um produto que controla estoque, como a tela de saldos o lê. */
export type StockLevel = {
  id: string;
  reference: string;
  name: string;
  sku: string | null;
  category: string;
  unit: CatalogUnit;
  imageUrl: string | null;
  hue: CatalogHue;
  active: boolean;
  /** O que está na prateleira. */
  onHand: number;
  /** O que os pedidos abertos ainda vão entregar. */
  committed: number;
  /** O que sobra para vender: em estoque menos reservado. */
  available: number;
  /** O aviso de estoque baixo. */
  minimum: number;
  /** Quanto cabe quando está cheio, o estoque máximo. */
  capacity: number;
  /** O custo médio por unidade, em centavos; nulo quando a equipe não mede. */
  cost: number | null;
  status: StockStatus;
  /** O dia em que o saldo mexeu pela última vez, no fuso da casa. */
  lastMovementDay: string | null;
};

/** De onde o movimento veio, quando foi um documento de venda. */
export type StockOrigin = { kind: "pedido" | "nota"; id: string; number: string };

export type StockEntry = {
  id: string;
  item: { id: string; name: string; sku: string | null; unit: CatalogUnit; hue: CatalogHue; imageUrl: string | null };
  kind: StockMovementKind;
  reason: StockReason | null;
  /** Com sinal: positivo entrou, negativo saiu. */
  quantity: number;
  note: string;
  supplier: { id: string; name: string } | null;
  /** Em centavos, só na entrada. */
  unitCost: number | null;
  documentNumber: string | null;
  origin: StockOrigin | null;
  createdAt: string;
  /** O dia e a hora no fuso da casa, decididos no servidor para o navegador desenhar o mesmo texto. */
  day: string;
  time: string;
  createdBy: string;
};

export type StockSupplierOption = { id: string; name: string; company: string | null; avatarUrl: string | null };

export type StockLevelsData = { levels: StockLevel[]; suppliers: StockSupplierOption[] };

export type StockMovementsData = { entries: StockEntry[]; levels: StockLevel[]; suppliers: StockSupplierOption[]; today: string };

/** O grupo do movimento na tela: o que entrou, o que saiu, o ajuste e o que veio da venda. */
export type StockGroup = "entradas" | "saidas" | "ajustes" | "vendas";

export function groupOf(kind: StockMovementKind): StockGroup {
  if (kind === "entry") return "entradas";
  if (kind === "exit") return "saidas";
  if (kind === "adjustment" || kind === "opening") return "ajustes";
  return "vendas";
}

/** O valor em estoque: o que há pelo custo médio. */
export const stockValue = (level: Pick<StockLevel, "onHand" | "cost">) => (level.cost === null ? null : Math.max(0, level.onHand) * level.cost);
