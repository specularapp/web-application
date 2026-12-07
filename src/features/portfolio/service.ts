import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProjectHue, ProjectStatus, ProjectTool } from "@/features/projects/summary";
import { dbMessage } from "@/lib/db/message";
import { siteConfig } from "@/lib/metadata";
import { slugify } from "@/lib/utils/slug";
import type { Database } from "@/types/database";

/**
 * O portfólio é da pessoa (2026-12-07, a pedido: "faça o portfólio ser por conta pessoal e não por equipe, só puxar
 * os projetos das equipes"). Cada pessoa escolhe, entre os projetos das equipes de que faz parte, o que entra no
 * dela (`portfolio_projects`), sem mexer no dos colegas. A leitura pública passa pela função `public_portfolio` com a
 * chave secreta, como toda leitura sem sessão da casa.
 */
export type PortfolioClient = SupabaseClient<Database>;

export type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: string };

const SAVE_FAILED = "Não foi possível salvar. Tente de novo em instantes.";

/** Um projeto como a vitrine o mostra: do cliente, só nome e empresa, nunca contato. */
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
  budgetMin: number | null;
  budgetMax: number | null;
  /** `yyyy-MM-dd`. */
  dueAt: string | null;
  /** A equipe em que o projeto foi feito. */
  team: { name: string; logoUrl: string | null } | null;
  client: { name: string; company: string | null; logoUrl: string | null } | null;
};

export type PortfolioLink = { label: string; url: string };

/** Quem é dono do portfólio, como está na conta. Telefone e e-mail nunca saem daqui: são da conta, não da vitrine. */
export type PortfolioOwner = {
  name: string;
  slug: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  headline: string;
  bio: string;
  location: string;
  links: PortfolioLink[];
  /** O ramo da equipe em que a pessoa está, para a apresentação quando ela não escreveu o sobre. */
  industry: string | null;
};

export type Portfolio = { owner: PortfolioOwner; projects: PortfolioProject[] };

type PublicRow = {
  owner: {
    name: string | null;
    slug: string | null;
    avatarUrl: string | null;
    coverUrl: string | null;
    headline: string | null;
    bio: string | null;
    location: string | null;
    links: unknown;
    industry: string | null;
  };
  projects: PortfolioProject[];
};

/* Os links vêm do jsonb da conta: confere a forma de novo, e só endereço http(s) entra na vitrine. */
function publicLinks(value: unknown): PortfolioLink[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const { label, url } = entry as { label?: unknown; url?: unknown };
    return typeof label === "string" && typeof url === "string" && /^https?:\/\//i.test(url) ? [{ label, url }] : [];
  });
}

/**
 * A leitura pública, pelo endereço da pessoa, por um domínio dela já conferido ou, para os links de antes do
 * portfólio pessoal, pelo slug de uma equipe, que leva ao dono dela. Nulo quando não há portfólio nesse endereço.
 */
export async function getPublicPortfolio(admin: PortfolioClient, slug: string): Promise<Portfolio | null> {
  const { data } = await admin.rpc("public_portfolio", { p_slug: slug });
  if (!data || typeof data !== "object") return null;
  const row = data as unknown as PublicRow;

  return {
    owner: {
      name: row.owner.name?.trim() ?? "",
      slug: row.owner.slug ?? slug,
      avatarUrl: row.owner.avatarUrl,
      coverUrl: row.owner.coverUrl,
      headline: row.owner.headline?.trim() ?? "",
      bio: row.owner.bio?.trim() ?? "",
      location: row.owner.location?.trim() ?? "",
      links: publicLinks(row.owner.links),
      industry: row.owner.industry,
    },
    projects: row.projects,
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
  /** Está no portfólio de quem lê. */
  shown: boolean;
  team: string;
  client: { name: string; company: string | null } | null;
};

export type PortfolioSettings = {
  publicUrl: string;
  slug: string;
  projects: PortfolioPick[];
};

export const portfolioUrl = (slug: string) => `${siteConfig.url}/p/${slug}`;

const SLUG_TAKEN = "Esse endereço já é de outra pessoa. Escolha outro.";

/* Grava o endereço; o `unique` do banco é quem diz se ele já tem dono, porque a pessoa não enxerga os perfis de fora
   das equipes dela. */
async function writeSlug(client: PortfolioClient, userId: string, slug: string): Promise<ServiceResult<string>> {
  const { error } = await client.from("profiles").update({ portfolio_slug: slug }).eq("id", userId);
  if (!error) return { ok: true, data: slug };
  if (error.code === "23505") return { ok: false, error: SLUG_TAKEN };
  return { ok: false, error: dbMessage(error, SAVE_FAILED) };
}

/**
 * O endereço de quem ainda não tem um: o nome (ou o começo do e-mail) em slug, com um número na ponta quando já tem
 * dono. Quem chega ao portfólio sempre sai com um endereço, para o link existir desde a primeira visita.
 */
export async function ensurePortfolioSlug(client: PortfolioClient, userId: string): Promise<string | null> {
  const { data: profile } = await client.from("profiles").select("portfolio_slug, full_name, email").eq("id", userId).maybeSingle();
  if (!profile) return null;
  if (profile.portfolio_slug) return profile.portfolio_slug;

  const named = slugify(profile.full_name ?? "", 34) || slugify((profile.email ?? "").split("@")[0], 34);
  const base = named.length >= 3 ? named : `portfolio-${named || "pessoal"}`.slice(0, 34);
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt < 3 ? attempt + 1 : crypto.randomUUID().slice(0, 4)}`;
    const saved = await writeSlug(client, userId, candidate);
    if (saved.ok) return candidate;
    if (saved.error !== SLUG_TAKEN) return null;
  }
  return null;
}

/**
 * A lista interna: os projetos de todas as equipes da pessoa (a RLS de `projects` já limita ao que ela enxerga), com
 * o que está no portfólio dela marcado, para ligar e desligar.
 */
export async function getPortfolioSettings(client: PortfolioClient, userId: string): Promise<PortfolioSettings | null> {
  const [slug, { data: projects }, { data: chosen }] = await Promise.all([
    ensurePortfolioSlug(client, userId),
    client
      .from("projects")
      .select("id, name, description, cover_url, logo_url, hue, status, organizations(name), clients(name, company)")
      .eq("board_only", false)
      .order("started_at", { ascending: false })
      .limit(300),
    client.from("portfolio_projects").select("project_id").eq("user_id", userId),
  ]);
  if (!slug) return null;

  const shown = new Set((chosen ?? []).map((row) => row.project_id));
  return {
    slug,
    publicUrl: portfolioUrl(slug),
    projects: (projects ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      coverUrl: row.cover_url,
      logoUrl: row.logo_url,
      hue: row.hue as ProjectHue,
      status: row.status,
      shown: shown.has(row.id),
      team: row.organizations?.name ?? "",
      client: row.clients ? { name: row.clients.name, company: row.clients.company } : null,
    })),
  };
}

/** Põe ou tira um projeto do portfólio da pessoa. A policy confere que ela é da equipe do projeto e o enxerga. */
export async function setPortfolioProject(client: PortfolioClient, userId: string, projectId: string, shown: boolean): Promise<ServiceResult<{ id: string; shown: boolean }>> {
  if (!shown) {
    const { error } = await client.from("portfolio_projects").delete().eq("user_id", userId).eq("project_id", projectId);
    return error ? { ok: false, error: dbMessage(error, SAVE_FAILED) } : { ok: true, data: { id: projectId, shown } };
  }

  const { data: project } = await client.from("projects").select("organization_id").eq("id", projectId).eq("board_only", false).maybeSingle();
  if (!project) return { ok: false, error: "Esse projeto não está mais nas suas equipes." };

  const { error } = await client.from("portfolio_projects").upsert({ user_id: userId, project_id: projectId, organization_id: project.organization_id }, { onConflict: "user_id,project_id", ignoreDuplicates: true });
  return error ? { ok: false, error: dbMessage(error, SAVE_FAILED) } : { ok: true, data: { id: projectId, shown } };
}

/** Troca o endereço público da pessoa. O antigo deixa de funcionar na hora. */
export async function setPortfolioSlug(client: PortfolioClient, userId: string, slug: string): Promise<ServiceResult<{ slug: string; publicUrl: string }>> {
  const saved = await writeSlug(client, userId, slug);
  return saved.ok ? { ok: true, data: { slug: saved.data, publicUrl: portfolioUrl(saved.data) } } : saved;
}
