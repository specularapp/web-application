/*
 * O módulo do WhatsApp além da caixa de entrada (2026-12-09): modelos que a Meta aprova, segmentos que escolhem quem
 * recebe e transmissões que mandam um modelo para um segmento. Módulo sem servidor: a tela e o serviço leem daqui.
 */

export type TemplateStatus = "draft" | "pending" | "approved" | "rejected" | "paused" | "disabled";
export type TemplateCategory = "MARKETING" | "UTILITY" | "AUTHENTICATION";
export type TemplateButton = { type: "QUICK_REPLY" | "URL"; text: string; url?: string };

export type WhatsappTemplate = {
  id: string;
  name: string;
  language: string;
  category: TemplateCategory;
  headerText: string | null;
  body: string;
  footer: string | null;
  buttons: TemplateButton[];
  examples: string[];
  status: TemplateStatus;
  rejectionReason: string | null;
  syncedAt: string | null;
  updatedAt: string;
};

/** De onde vêm os contatos do segmento e os filtros de cada fonte. */
export type SegmentRules = {
  source: "clients" | "conversations" | "both";
  /** Clientes: tipo de relação, etiquetas (qualquer uma), cidade (contém), só ativos, só favoritos. */
  kinds: ("customer" | "supplier" | "both")[];
  tags: string[];
  city: string;
  activeOnly: boolean;
  favoritesOnly: boolean;
  /** Conversas do WhatsApp: situação e há quantos dias foi o último contato (nulo é qualquer tempo). */
  statuses: ("aberta" | "aguardando" | "resolvida")[];
  lastContactDays: number | null;
};

export type WhatsappSegment = { id: string; name: string; description: string; rules: SegmentRules; updatedAt: string };

/** Quem recebe: o telefone com DDI, só dígitos, e o que preenche as variáveis. */
export type SegmentContact = { phone: string; name: string; company: string | null; clientId: string | null };

export type VariableSource = "name" | "firstName" | "company" | "fixed";
export type BroadcastVariable = { source: VariableSource; value: string };

export type BroadcastStatus = "sending" | "done" | "cancelled" | "failed";

export type WhatsappBroadcast = {
  id: string;
  number: string;
  name: string;
  templateId: string | null;
  segmentId: string | null;
  variables: BroadcastVariable[];
  templateName: string;
  templateBody: string;
  segmentName: string;
  status: BroadcastStatus;
  startedAt: string;
  finishedAt: string | null;
  createdBy: string;
  stats: { total: number; pending: number; sent: number; delivered: number; read: number; failed: number };
};

export type BroadcastRecipient = { id: string; phone: string; name: string; status: "pending" | "sent" | "delivered" | "read" | "failed"; error: string | null; sentAt: string | null };

export type WhatsappModuleData = {
  connected: boolean;
  /** Quem aparece no topo da conversa da prévia: o nome verificado do número, ou a equipe, com a logo. */
  sender: { name: string; logoUrl: string | null };
  connectionError: string | null;
  templates: WhatsappTemplate[];
  segments: (WhatsappSegment & { count: number })[];
  broadcasts: WhatsappBroadcast[];
};

export const emptyRules = (): SegmentRules => ({ source: "clients", kinds: ["customer", "both"], tags: [], city: "", activeOnly: true, favoritesOnly: false, statuses: [], lastContactDays: null });

/** Quantas variáveis o corpo pede ({{1}}, {{2}}…). */
export const variableCount = (body: string) => new Set(body.match(/\{\{\d+\}\}/g) ?? []).size;

/** O corpo com as variáveis trocadas pelos valores, na ordem. */
export const fillBody = (body: string, values: string[]) => body.replace(/\{\{(\d+)\}\}/g, (match, index: string) => values[Number(index) - 1] ?? match);

/** O valor de uma variável para um contato. */
export function variableValue(variable: BroadcastVariable, contact: Pick<SegmentContact, "name" | "company">) {
  if (variable.source === "fixed") return variable.value;
  if (variable.source === "company") return contact.company || contact.name;
  if (variable.source === "firstName") return contact.name.trim().split(/\s+/)[0] || contact.name;
  return contact.name;
}

export const variableSourceLabels: Record<VariableSource, string> = { name: "Nome do contato", firstName: "Primeiro nome", company: "Empresa (ou nome)", fixed: "Texto fixo" };

export const templateStatusLabels: Record<TemplateStatus, string> = { draft: "Rascunho", pending: "Em análise", approved: "Aprovado", rejected: "Rejeitado", paused: "Pausado", disabled: "Desativado" };

export const categoryLabels: Record<TemplateCategory, string> = { MARKETING: "Marketing", UTILITY: "Utilidade", AUTHENTICATION: "Autenticação" };
