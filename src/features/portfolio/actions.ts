"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, guardAction } from "@/features/organizations/context";
import { portfolioProjectSchema, portfolioSlugSchema } from "./schemas";
import { setPortfolioProject, setPortfolioSlug } from "./service";

type ActionError = { ok: false; error: string; field?: string };

/** Põe ou tira um projeto do portfólio de quem está na tela; o dos colegas não muda. */
export async function setPortfolioProjectAction(input: unknown): Promise<{ ok: true } | ActionError> {
  const guard = await guardAction("portfolio-project");
  if (!guard.ok) return { ok: false, error: guard.error };

  const parsed = portfolioProjectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const saved = await setPortfolioProject(guard.context.supabase, guard.context.user.id, parsed.data.id, parsed.data.shown);
  if (!saved.ok) return { ok: false, error: saved.error };

  revalidatePath("/portfolio");
  return { ok: true };
}

export async function setPortfolioSlugAction(input: unknown): Promise<{ ok: true; slug: string; publicUrl: string } | ActionError> {
  const guard = await guardAction("portfolio-slug");
  if (!guard.ok) return { ok: false, error: guard.error };

  const parsed = portfolioSlugSchema.safeParse(input);
  if (!parsed.success) return { ok: false, ...firstIssue(parsed.error) };

  const saved = await setPortfolioSlug(guard.context.supabase, guard.context.user.id, parsed.data.slug);
  if (!saved.ok) return { ok: false, error: saved.error, field: "slug" };

  revalidatePath("/portfolio");
  revalidatePath("/configuracoes/dominio");
  return { ok: true, ...saved.data };
}
