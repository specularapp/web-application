/**
 * O portfólio pessoal para o aplicativo (2026-12-07): o endereço e os projetos das equipes da pessoa, com o que está
 * no portfólio dela marcado. Mesma regra da web, pelo mesmo serviço; aqui só muda a casca, que autentica por Bearer.
 */
import { getPortfolioSettings } from "@/features/portfolio/service";
import { authorizeRequest } from "@/lib/api/v1";

export async function GET(request: Request) {
  const auth = await authorizeRequest(request, "portfolio-load");
  if ("response" in auth) return auth.response;

  const settings = await getPortfolioSettings(auth.session.supabase, auth.session.userId);
  if (!settings) return Response.json({ error: "Perfil não encontrado" }, { status: 404 });
  return Response.json(settings);
}
