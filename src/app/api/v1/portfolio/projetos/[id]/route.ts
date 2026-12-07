/** Pôr ou tirar um projeto do portfólio pessoal pelo aplicativo (2026-12-07), pelo mesmo serviço da web. */
import { portfolioProjectSchema } from "@/features/portfolio/schemas";
import { setPortfolioProject } from "@/features/portfolio/service";
import { fromResult } from "@/lib/api/domain";
import { authorizeRequest, invalidPayload, readJson } from "@/lib/api/v1";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeRequest(request, "portfolio-project");
  if ("response" in auth) return auth.response;

  const body = await readJson(request);
  const parsed = portfolioProjectSchema.safeParse({ id: (await params).id, shown: body && typeof body === "object" ? (body as { shown?: unknown }).shown : undefined });
  if (!parsed.success) return invalidPayload();

  return fromResult(await setPortfolioProject(auth.session.supabase, auth.session.userId, parsed.data.id, parsed.data.shown));
}
