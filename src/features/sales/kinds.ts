import type { BadgeTone } from "@/components/ui/badge";
import {
  ArchiveIcon,
  ArrowCounterClockwiseIcon,
  ArrowUUpLeftIcon,
  CheckCircleIcon,
  ClockIcon,
  HandCoinsIcon,
  HourglassIcon,
  LockIcon,
  PackageIcon,
  PauseIcon,
  PencilSimpleIcon,
  PlayIcon,
  ProhibitIcon,
  ReceiptIcon,
  SealCheckIcon,
  ShoppingCartIcon,
  TruckIcon,
  WarningCircleIcon,
  WrenchIcon,
  XCircleIcon,
  type Icon,
} from "@/components/ui/icon";
import { toDeliver, toInvoice, type DocumentKindId, type DocumentStatus, type SalesDocument } from "./types";

export type StatusLook = { label: string; tone: BadgeTone; icon: Icon; /** A cor da coluna do funil. */ hue: string };

/** O que a ficha, a tabela e o funil oferecem para cada documento, conforme a situação dele. */
export type DocumentActionId =
  | "start"
  | "pause"
  | "deliver"
  | "invoice"
  | "edit"
  | "close"
  | "reopen"
  | "cancel"
  | "reconcile"
  | "reject"
  | "cancelInvoice"
  | "credit"
  | "receive";

export type DocumentAction = { id: DocumentActionId; label: string; icon: Icon; tone?: "danger" };

/**
 * O que muda de um documento para o outro na mesma prancha: os nomes, as situações na ordem do caminho e a data que
 * manda. O resto (busca, filtros, tabela, funil, cartão) é igual.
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
};

export const ordersKind: DocumentKind = {
  id: "pedidos",
  title: "Pedidos",
  singular: "pedido",
  plural: "pedidos",
  newLabel: "Novo pedido",
  none: "Nenhum pedido",
  icon: ShoppingCartIcon,
  stages: ["aberto", "producao", "andamento", "faturado", "concluido", "fechado", "cancelado"],
  statuses: {
    aberto: { label: "Aberto", tone: "accent", icon: ClockIcon, hue: "var(--color-accent)" },
    producao: { label: "Em produção", tone: "info", icon: WrenchIcon, hue: "var(--sys-cyan)" },
    andamento: { label: "Em andamento", tone: "purple", icon: TruckIcon, hue: "var(--sys-purple)" },
    faturado: { label: "Faturado", tone: "warning", icon: ReceiptIcon, hue: "var(--sys-orange)" },
    concluido: { label: "Concluído", tone: "success", icon: PackageIcon, hue: "var(--sys-green)" },
    fechado: { label: "Fechado", tone: "neutral", icon: LockIcon, hue: "var(--sys-gray)" },
    cancelado: { label: "Cancelado", tone: "danger", icon: XCircleIcon, hue: "var(--sys-red)" },
  },
  keyDateLabel: "Entrega",
  originLabel: "Orçamento",
  searchPlaceholder: "Buscar pedidos",
  searchLabel: "Buscar pedido por número, título ou cliente",
  emptyDescription: "O pedido nasce do orçamento aprovado ou direto aqui, e segue pela entrega e pela nota até o recebimento.",
};

export const invoicesKind: DocumentKind = {
  id: "notas",
  title: "Notas fiscais",
  singular: "nota",
  plural: "notas",
  newLabel: "Nova nota",
  none: "Nenhuma nota",
  icon: ReceiptIcon,
  stages: ["aguardando", "autorizada", "rejeitada", "cancelada"],
  statuses: {
    aguardando: { label: "Aguardando conciliação", tone: "info", icon: HourglassIcon, hue: "var(--sys-cyan)" },
    autorizada: { label: "Autorizada", tone: "success", icon: SealCheckIcon, hue: "var(--sys-green)" },
    rejeitada: { label: "Rejeitada", tone: "warning", icon: WarningCircleIcon, hue: "var(--sys-orange)" },
    cancelada: { label: "Cancelada", tone: "danger", icon: XCircleIcon, hue: "var(--sys-red)" },
  },
  keyDateLabel: "Vencimento",
  originLabel: "Pedido",
  searchPlaceholder: "Buscar notas fiscais",
  searchLabel: "Buscar nota por número, título, cliente ou número fiscal",
  emptyDescription: "A nota nasce do pedido ou avulsa, gera o título a receber e espera a conciliação com o número que a prefeitura ou a Sefaz devolver.",
};

export const documentKinds: Record<DocumentKindId, DocumentKind> = { pedidos: ordersKind, notas: invoicesKind };

export const statusLook = (kind: DocumentKind, status: DocumentStatus): StatusLook =>
  kind.statuses[status] ?? { label: status, tone: "neutral", icon: ClockIcon, hue: "var(--sys-gray)" };

/** As ações do pedido, na ordem do caminho: o que dá para fazer agora, sem oferecer o que o banco recusaria. */
function orderActions(document: SalesDocument): DocumentAction[] {
  const order = document.order;
  if (!order || document.status === "cancelado") return [];
  if (document.status === "fechado") return [{ id: "reopen", label: "Reabrir pedido", icon: ArrowCounterClockwiseIcon }];

  const untouched = document.lines.every((line) => line.delivered === 0 && line.invoiced === 0);
  const canDeliver = document.lines.some((line) => toDeliver(line) > 0);
  const canInvoice = document.lines.some((line) => toInvoice(line) > 0);
  const activeDocs = order.deliveries.some((delivery) => !delivery.cancelled) || order.invoices.some((invoice) => invoice.status !== "cancelada");

  return [
    ...(untouched && !order.productionStartedAt ? [{ id: "start" as const, label: "Iniciar produção", icon: PlayIcon }] : []),
    ...(untouched && order.productionStartedAt ? [{ id: "pause" as const, label: "Pausar produção", icon: PauseIcon }] : []),
    ...(canDeliver ? [{ id: "deliver" as const, label: "Registrar entrega", icon: TruckIcon }] : []),
    ...(canInvoice ? [{ id: "invoice" as const, label: "Faturar", icon: ReceiptIcon }] : []),
    ...(untouched ? [{ id: "edit" as const, label: "Editar pedido", icon: PencilSimpleIcon }] : []),
    ...(!untouched && (canDeliver || canInvoice) ? [{ id: "close" as const, label: "Fechar o que falta", icon: ArchiveIcon }] : []),
    ...(!activeDocs ? [{ id: "cancel" as const, label: "Cancelar pedido", icon: ProhibitIcon, tone: "danger" as const }] : []),
  ];
}

function invoiceActions(document: SalesDocument): DocumentAction[] {
  const invoice = document.invoice;
  if (!invoice || document.status === "cancelada") return [];
  const open = invoice.installments.some((installment) => !installment.paidAt);
  const received = invoice.installments.some((installment) => installment.received > 0);
  const creditable = document.lines.some((line) => line.credited < line.quantity);

  return [
    ...(document.status === "aguardando" || document.status === "rejeitada" ? [{ id: "reconcile" as const, label: "Conciliar nota", icon: SealCheckIcon }] : []),
    ...(open && document.client.id ? [{ id: "receive" as const, label: "Receber", icon: HandCoinsIcon }] : []),
    ...(creditable ? [{ id: "credit" as const, label: "Registrar devolução", icon: ArrowUUpLeftIcon }] : []),
    ...(document.status === "aguardando" ? [{ id: "reject" as const, label: "Marcar como rejeitada", icon: WarningCircleIcon }] : []),
    ...(!received && invoice.creditNotes.length === 0 ? [{ id: "cancelInvoice" as const, label: "Cancelar nota", icon: ProhibitIcon, tone: "danger" as const }] : []),
  ];
}

export const documentActions = (document: SalesDocument): DocumentAction[] => (document.kind === "pedidos" ? orderActions(document) : invoiceActions(document));

/** O ícone de concluído, para o andamento da ficha. */
export const doneIcon = CheckCircleIcon;
