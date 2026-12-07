/** Trocar o endereço público do portfólio pessoal pelo aplicativo (2026-12-07), pelo mesmo serviço da web. */
import { portfolioSlugSchema } from "@/features/portfolio/schemas";
import { setPortfolioSlug } from "@/features/portfolio/service";
import { fromResult, readPayload } from "@/lib/api/domain";
import { authorizeRequest } from "@/lib/api/v1";

export async function PUT(request: Request) {
  const auth = await authorizeRequest(request, "portfolio-slug");
  if ("response" in auth) return auth.response;

  const body = await readPayload(request, portfolioSlugSchema);
  if ("response" in body) return body.response;

  return fromResult(await setPortfolioSlug(auth.session.supabase, auth.session.userId, body.data.slug));
}
