import { CrownIcon, ListChecksIcon, ShieldCheckIcon, UserIcon, type Icon } from "@/components/ui/icon";
import type { BadgeTone } from "@/components/ui/badge";
import type { MemberRole, OrganizationIndustry } from "@/features/organizations/schemas";

export const roleLabels: Record<MemberRole, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  member: "Membro",
  tasks: "Só tarefas",
};

/** O glifo e a cor da etiqueta de cada papel, iguais na conta e na tabela de membros. */
export const roleBadges: Record<MemberRole, { icon: Icon; tone: BadgeTone }> = {
  owner: { icon: CrownIcon, tone: "yellow" },
  admin: { icon: ShieldCheckIcon, tone: "info" },
  member: { icon: UserIcon, tone: "neutral" },
  tasks: { icon: ListChecksIcon, tone: "teal" },
};

export const roleHints: Record<MemberRole, string> = {
  owner: "Controle total, inclusive cobrança e exclusão do time",
  admin: "Gerencia pessoas e conteúdo, sem mexer na cobrança",
  member: "Trabalha nos projetos do time",
  tasks: "Vê só as páginas de tarefa liberadas para ele",
};

export const industryLabels: Record<OrganizationIndustry, string> = {
  web_development: "Desenvolvimento web",
  mobile_development: "Desenvolvimento mobile",
  product_design: "Design de produto",
  brand_design: "Design de marca",
  design_and_development: "Design e desenvolvimento",
  other: "Outra área",
};

export const industryOptions = (Object.keys(industryLabels) as OrganizationIndustry[]).map((value) => ({
  value,
  label: industryLabels[value],
}));

export const invitableRoleOptions = (["admin", "member", "tasks"] as const).map((value) => ({
  value,
  label: roleLabels[value],
}));

export const memberRoleOptions = (["owner", "admin", "member", "tasks"] as const).map((value) => ({
  value,
  label: roleLabels[value],
}));
