import "server-only";
import { AUTHENTICATOR_APPS_KEY, authenticatorAppOf, type AuthenticatorAppId } from "./authenticator-apps";
import type { AppNotification } from "@/components/layout/notifications";
import { listTotpFactors } from "@/features/auth/actions";
import { getBillingState, type BillingState } from "@/features/billing/service";
import { getPointsSummary, getWeeklyChallenge } from "@/features/gamification/service";
import type { PointsSummary } from "@/features/gamification/summary";
import { requireOrganization } from "@/features/organizations/context";
import { getTeamState, getTeamSummary, type Team, type TeamMember, type TeamState } from "@/features/organizations/service";
import type { TeamMember as MemberSummary } from "@/features/organizations/summary";
import type { DomainsOverview } from "./domains";
import { listPortfolioDomains } from "./domains-service";
import { getAccount, getResume, type Account, type Resume } from "./service";

/**
 * O que cada página de configuração precisa, de uma vez. Sem cache: são fichas da própria pessoa, lidas ao
 * abrir a página e escritas ali mesmo, e o cache só atrasaria a leitura do que acabou de ser salvo.
 */

/**
 * A página da conta (2026-09-20): a conta, o currículo e a pessoa **como o bloco de equipe do painel já a
 * mede** (`getTeamSummary`: papel, pontos e os quatro números), em vez de uma conta nova só para esta
 * página. A equipe saiu daqui: ela tem a própria página.
 */
export type AccountSettings = {
  account: Account;
  resume: Resume | null;
  viewer: TeamMember;
  /** A equipe em vigor, para a ficha dizer de qual casa a pessoa é; nula antes dos primeiros passos. */
  team: Team | null;
  /** A pessoa no resumo da equipe; nula enquanto ela não estiver na lista de membros. */
  member: MemberSummary | null;
  /** Os pontos e a sequência de dias, as mesmas leituras do painel, sem registrar a entrada do dia. */
  points: PointsSummary;
  streak: { days: number; since: string };
  /** Como a pessoa entra, a senha e os autenticadores: a antiga página de segurança, agora dentro da conta. */
  security: SecuritySettings;
};

export async function getAccountSettings(): Promise<AccountSettings | null> {
  const { supabase, user, organizationId } = await requireOrganization("/configuracoes");
  const [account, resume, state, summary, points, challenge, security] = await Promise.all([
    getAccount(supabase, user.id),
    getResume(supabase, user.id),
    getTeamState(supabase, user.id),
    getTeamSummary(supabase, organizationId),
    getPointsSummary(supabase),
    getWeeklyChallenge(supabase),
    readSecurity(supabase),
  ]);
  if (!account) return null;
  return {
    account,
    resume,
    viewer: state.viewer,
    team: state.team,
    member: summary.members.find((member) => member.id === user.id) ?? null,
    points,
    streak: { days: challenge.streakDays, since: challenge.since },
    security,
  };
}

export async function getTeamSettings(): Promise<TeamState> {
  const { supabase, user } = await requireOrganization("/configuracoes/equipe");
  return getTeamState(supabase, user.id);
}

export type Authenticator = { id: string; name: string; verified: boolean; createdAt: string; /** O app escolhido pela pessoa, para a logo; nulo enquanto ela não escolher. */ app: AuthenticatorAppId | null };

export type SecuritySettings = {
  email: string | null;
  /** O e-mail novo esperando a confirmação pelo link, quando a pessoa pediu a troca. */
  pendingEmail: string | null;
  /** Como a pessoa entra: por senha, ou só por provedor (Google, GitHub, Apple), em que não há senha para trocar. */
  hasPassword: boolean;
  providers: string[];
  authenticators: Authenticator[];
};

/** Como a pessoa entra e os autenticadores dela: a parte de segurança da página da conta. */
async function readSecurity(supabase: Awaited<ReturnType<typeof requireOrganization>>["supabase"]): Promise<SecuritySettings> {
  const [{ data }, factors] = await Promise.all([supabase.auth.getUser(), listTotpFactors()]);
  const user = data.user;
  const providers = (user?.app_metadata?.providers as string[] | undefined) ?? [];
  const apps = (user?.user_metadata?.[AUTHENTICATOR_APPS_KEY] ?? {}) as Record<string, string>;

  return {
    email: user?.email ?? null,
    pendingEmail: user?.new_email ?? null,
    hasPassword: providers.includes("email"),
    providers: providers.filter((provider) => provider !== "email"),
    authenticators: factors.map((factor) => ({
      id: factor.id,
      name: factor.friendly_name ?? "Autenticador",
      verified: factor.status === "verified",
      createdAt: factor.created_at,
      app: authenticatorAppOf(apps[factor.id])?.id ?? null,
    })),
  };
}

/** Quantas a página mostra: bem mais que a concha, que só traz as recentes. */
const NOTIFICATIONS_LIMIT = 200;

export async function getNotificationsSettings(): Promise<AppNotification[]> {
  const { supabase, organizationId, user } = await requireOrganization("/configuracoes/notificacoes");

  const { data } = await supabase
    .from("notifications")
    .select("id, kind, title, description, actor_name, actor_avatar_url, action_label, action_href, read_at, created_at")
    .eq("organization_id", organizationId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(NOTIFICATIONS_LIMIT);

  return (data ?? []).map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    description: row.description,
    at: row.created_at,
    read: Boolean(row.read_at),
    actor: row.actor_name ? { name: row.actor_name, avatarUrl: row.actor_avatar_url } : undefined,
    action: row.action_label && row.action_href ? { label: row.action_label, href: row.action_href as AppNotification["action"] extends infer A ? (A extends { href: infer H } ? H : never) : never } : undefined,
  }));
}

/* Os domínios do portfólio (2026-10-29): a lista, o plano (o leque de cadastrar é do Pro) e se quem lê pode mexer,
   que é de dono ou administrador; a RLS confere de novo na escrita. */
export type DomainSettings = { overview: DomainsOverview; billing: BillingState | null; canManage: boolean };

export async function getDomainSettings(): Promise<DomainSettings | null> {
  const { supabase, organizationId, role } = await requireOrganization("/configuracoes/dominio");
  const [overview, billing] = await Promise.all([listPortfolioDomains(supabase, organizationId), getBillingState(supabase, organizationId).catch(() => null)]);
  if (!overview) return null;
  return { overview, billing, canManage: role === "owner" || role === "admin" };
}
