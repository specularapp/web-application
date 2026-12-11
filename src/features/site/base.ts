import { company } from "@/lib/company";

/** O que não muda com o idioma: os destinos dos botões e os nomes das cores e dos ícones que o texto aponta. */
export const siteLinks = {
  signup: `${company.app}/cadastro`,
  login: `${company.app}/login`,
  contact: `mailto:${company.support}`,
};

export type Tone = "lilac" | "green" | "amber" | "blue" | "coral" | "mint";
export type ModuleIcon = "funnel" | "quote" | "contract" | "charge" | "finance" | "inbox" | "projects" | "tasks" | "stock" | "flows" | "ai" | "portfolio";
export type ChannelIcon = "browser" | "mobile" | "whatsapp" | "instagram" | "api" | "webhooks";
export type TeamIcon = "roles" | "shared" | "assign" | "portfolio";
export type AreaId = "sales" | "finance" | "projects" | "inbox";
