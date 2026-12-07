import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProjectHue, ProjectStatus, ProjectTool } from "@/features/projects/summary";
import { siteConfig } from "@/lib/metadata";
import type { Database } from "@/types/database";

/**
 * O portfólio: a vitrine pública dos projetos que a equipe marcou como públicos. A leitura pública passa
 * pela função `public_portfolio` com a chave secreta, como toda leitura sem sessão da casa; a leitura interna
 * (a página que escolhe o que entra) é a lista de projetos da equipe com o interruptor de público.
 */
export type PortfolioClient = SupabaseClient<Database>;

/**
 * Um projeto como a vitrine o mostra. Desde 2026-12-06, a pedido, entram também o cliente (nome e empresa, nunca
 * contato), a faixa de valor e o prazo, como no cartão de referência. Os três são opcionais: chegam pela função
 * `public_portfolio` nova, e a vitrine segue de pé num banco que ainda não a tem.
 */
export type PortfolioProject = {
  id: string;
  name: string;
  description: string;
  url: string | null;
  coverUrl: string | null;
  logoUrl: string | null;
  tags: string[];
  tools: ProjectTool[];
  hue: ProjectHue;
  /** `yyyy-MM-dd`. */
  startedAt: string;
  status: ProjectStatus;
  /** Em centavos, como no resto da casa. */
  budgetMin?: number | null;
  budgetMax?: number | null;
  /** `yyyy-MM-dd`. */
  dueAt?: string | null;
  client?: { name: string; company: string | null; logoUrl: string | null } | null;
};

export type PortfolioTeam = {
  name: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  website: string | null;
  industry: string | null;
  /** O perfil de quem é dono da equipe, como está na conta (2026-12-06); só o que já é de vitrine, nunca contato. */
  person?: PortfolioPerson | null;
};

export type PortfolioPerson = {
  name: string;
  headline: string;
  bio: string;
  location: string;
  links: { label: string; url: string }[];
};

export type Portfolio = { team: PortfolioTeam; projects: PortfolioProject[] };

/** A leitura pública, por slug da equipe ou por domínio conferido. Nulo quando não há vitrine nesse endereço. */
export async function getPublicPortfolio(admin: PortfolioClient, slug: string): Promise<Portfolio | null> {
  const { data } = await admin.rpc("public_portfolio", { p_slug: slug });
  if (!data || typeof data !== "object") return null;
  const portfolio = data as unknown as Portfolio;
  const owner = await ownerOf(admin, portfolio.team.slug);
  if (!owner) return portfolio;
  return {
    ...portfolio,
    team: { ...portfolio.team, logoUrl: owner.avatarUrl ?? portfolio.team.logoUrl, bannerUrl: owner.coverUrl ?? portfolio.team.bannerUrl, person: owner.person },
  };
}

/* Os links vêm do jsonb da conta: confere a forma de novo, e só endereço http(s) entra na vitrine. */
function publicLinks(value: unknown): PortfolioPerson["links"] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const { label, url } = entry as { label?: unknown; url?: unknown };
    return typeof label === "string" && typeof url === "string" && /^https?:\/\//i.test(url) ? [{ label, url }] : [];
  });
}

/**
 * O perfil da conta de quem é dono da equipe (2026-12-06, a pedido: "faça o portfólio usar o banner e a foto de
 * perfil que tem na conta", "coloque as infos de acordo com a conta"): a vitrine mostra a pessoa, com a foto, a capa,
 * o nome, o título, o sobre, a cidade e os links que ela mantém na página da conta. O dono é o primeiro membro com
 * papel `owner` (ou quem criou a equipe, se não houver); o que faltar na conta segue com o da equipe. Telefone e
 * e-mail nunca saem daqui: são da conta, não da vitrine.
 */
async function ownerOf(
  admin: PortfolioClient,
  teamSlug: string,
): Promise<{ avatarUrl: string | null; coverUrl: string | null; person: PortfolioPerson } | null> {
  const { data: team } = await admin.from("organizations").select("id, created_by").eq("slug", teamSlug).maybeSingle();
  if (!team) return null;
  const { data: member } = await admin
    .from("organization_members")
    .select("user_id")
    .eq("organization_id", team.id)
    .eq("role", "owner")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  const ownerId = member?.user_id ?? team.created_by;
  if (!ownerId) return null;
  const { data: profile } = await admin.from("profiles").select("avatar_url, cover_url, full_name, headline, bio, location, links").eq("id", ownerId).maybeSingle();
  if (!profile) return null;
  return {
    avatarUrl: profile.avatar_url,
    coverUrl: profile.cover_url,
    person: {
      name: profile.full_name?.trim() ?? "",
      headline: profile.headline?.trim() ?? "",
      bio: profile.bio?.trim() ?? "",
      location: profile.location?.trim() ?? "",
      links: publicLinks(profile.links),
    },
  };
}

/** Um projeto na lista interna: o que a página de escolher mostra por linha. */
export type PortfolioPick = {
  id: string;
  name: string;
  description: string;
  coverUrl: string | null;
  logoUrl: string | null;
  hue: ProjectHue;
  status: ProjectStatus;
  isPublic: boolean;
  client: { name: string; company: string | null } | null;
};

export type PortfolioSettings = {
  publicUrl: string;
  slug: string;
  /** Quantos estão na vitrine. */
  shown: number;
  projects: PortfolioPick[];
};

/** A lista interna: todos os projetos da equipe, com o que já está público marcado, para ligar e desligar. */
export async function getPortfolioSettings(client: PortfolioClient, organizationId: string): Promise<PortfolioSettings | null> {
  const [{ data: team }, { data: projects }] = await Promise.all([
    client.from("organizations").select("slug").eq("id", organizationId).maybeSingle(),
    client
      .from("projects")
      .select("id, name, description, cover_url, logo_url, hue, status, is_public, clients(name, company)")
      .eq("organization_id", organizationId).eq("board_only", false)
      .order("started_at", { ascending: false })
      .limit(200),
  ]);

  if (!team) return null;

  const picks: PortfolioPick[] = (projects ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    coverUrl: row.cover_url,
    logoUrl: row.logo_url,
    hue: row.hue as ProjectHue,
    status: row.status,
    isPublic: row.is_public,
    client: row.clients ? { name: row.clients.name, company: row.clients.company } : null,
  }));

  return {
    slug: team.slug,
    publicUrl: `${siteConfig.url}/p/${team.slug}`,
    shown: picks.filter((pick) => pick.isPublic).length,
    projects: picks,
  };
}
