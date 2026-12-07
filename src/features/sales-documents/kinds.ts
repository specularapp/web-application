import type { BadgeTone } from "@/components/ui/badge";
import {
  ArrowsClockwiseIcon,
  ClockIcon,
  FileDashedIcon,
  PackageIcon,
  PaperPlaneTiltIcon,
  ReceiptIcon,
  SealCheckIcon,
  ShoppingCartIcon,
  TruckIcon,
  WarningCircleIcon,
  WrenchIcon,
  XCircleIcon,
  type Icon,
} from "@/components/ui/icon";
import type { DocumentKindId, DocumentStatus } from "./types";

export type StatusLook = { label: string; tone: BadgeTone; icon: Icon; /** A cor da coluna do funil. */ hue: string };

/** O passo que leva o documento à situação seguinte, oferecido na ficha. */
export type DocumentStep = { label: string; to: DocumentStatus; icon: Icon; tone?: "danger" };

/**
 * O que muda de um documento para o outro na mesma prancha: os nomes, as situações na ordem do caminho, a data que
 * manda e os passos que a ficha oferece. O resto (busca, filtros, tabela, funil, cartão) é igual.
 */
export type DocumentKind = {
  id: DocumentKindId;
  title: string;
  singular: string;
  plural: string;
  newLabel: string;
  /** A coluna vazia do funil, no gênero do documento. */
  none: string;
  icon: Icon;
  stages: DocumentStatus[];
  statuses: Partial<Record<DocumentStatus, StatusLook>>;
  keyDateLabel: string;
  originLabel: string;
  searchPlaceholder: string;
  searchLabel: string;
  emptyDescription: string;
  steps: (status: DocumentStatus) => DocumentStep[];
};

export const ordersKind: DocumentKind = {
  id: "pedidos",
  title: "Pedidos",
  singular: "pedido",
  plural: "pedidos",
  newLabel: "Novo pedido",
  none: "Nenhum pedido",
  icon: ShoppingCartIcon,
  stages: ["aberto", "producao", "faturado", "entregue", "cancelado"],
  statuses: {
    aberto: { label: "Aberto", tone: "accent", icon: ClockIcon, hue: "var(--color-accent)" },
    producao: { label: "Em produção", tone: "info", icon: WrenchIcon, hue: "var(--sys-cyan)" },
    faturado: { label: "Faturado", tone: "warning", icon: ReceiptIcon, hue: "var(--sys-orange)" },
    entregue: { label: "Entregue", tone: "success", icon: PackageIcon, hue: "var(--sys-green)" },
    cancelado: { label: "Cancelado", tone: "danger", icon: XCircleIcon, hue: "var(--sys-red)" },
  },
  keyDateLabel: "Entrega",
  originLabel: "Orçamento",
  searchPlaceholder: "Buscar pedidos",
  searchLabel: "Buscar pedido por número, título ou cliente",
  emptyDescription: "O pedido nasce do orçamento aprovado e acompanha a produção até a entrega.",
  steps: (status) =>
    status === "aberto"
      ? [
          { label: "Iniciar produção", to: "producao", icon: WrenchIcon },
          { label: "Cancelar pedido", to: "cancelado", icon: XCircleIcon, tone: "danger" },
        ]
      : status === "producao"
        ? [{ label: "Faturar", to: "faturado", icon: ReceiptIcon }]
        : status === "faturado"
          ? [{ label: "Marcar como entregue", to: "entregue", icon: TruckIcon }]
          : [],
};

export const invoicesKind: DocumentKind = {
  id: "notas",
  title: "Notas fiscais",
  singular: "nota",
  plural: "notas",
  newLabel: "Nova nota fiscal",
  none: "Nenhuma nota",
  icon: ReceiptIcon,
  stages: ["rascunho", "processando", "autorizada", "rejeitada", "cancelada"],
  statuses: {
    rascunho: { label: "Rascunho", tone: "neutral", icon: FileDashedIcon, hue: "var(--sys-gray)" },
    processando: { label: "Processando", tone: "info", icon: ArrowsClockwiseIcon, hue: "var(--sys-cyan)" },
    autorizada: { label: "Autorizada", tone: "success", icon: SealCheckIcon, hue: "var(--sys-green)" },
    rejeitada: { label: "Rejeitada", tone: "warning", icon: WarningCircleIcon, hue: "var(--sys-orange)" },
    cancelada: { label: "Cancelada", tone: "danger", icon: XCircleIcon, hue: "var(--sys-red)" },
  },
  keyDateLabel: "Vencimento",
  originLabel: "Pedido",
  searchPlaceholder: "Buscar notas fiscais",
  searchLabel: "Buscar nota por número, título ou cliente",
  emptyDescription: "A nota nasce do pedido faturado e segue para a prefeitura ou a Sefaz autorizar.",
  steps: (status) =>
    status === "rascunho"
      ? [{ label: "Emitir nota", to: "autorizada", icon: PaperPlaneTiltIcon }]
      : status === "rejeitada"
        ? [{ label: "Corrigir e reenviar", to: "autorizada", icon: ArrowsClockwiseIcon }]
        : status === "autorizada"
          ? [{ label: "Cancelar nota", to: "cancelada", icon: XCircleIcon, tone: "danger" }]
          : [],
};

export const documentKinds: Record<DocumentKindId, DocumentKind> = { pedidos: ordersKind, notas: invoicesKind };

export const statusLook = (kind: DocumentKind, status: DocumentStatus): StatusLook =>
  kind.statuses[status] ?? { label: status, tone: "neutral", icon: FileDashedIcon, hue: "var(--sys-gray)" };
