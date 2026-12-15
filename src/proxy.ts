import { NextResponse, type NextRequest } from "next/server";
import { isHouseHost, PORTFOLIO_DOMAIN_HEADER } from "@/features/portfolio/domain";
import { CONFIRM_EMAIL_PATH, MFA_PATH, publicAuthPaths, RESET_PASSWORD_PATH } from "@/lib/auth-paths";
import { isHomologation } from "@/lib/env";
import { siteConfig } from "@/lib/metadata";
import { hasSkippedMfa, MFA_SKIP_COOKIE } from "@/lib/mfa";
import { applyContentSecurityPolicy, buildContentSecurityPolicy, createNonce } from "@/lib/security/csp";
import { isLegalPath, isSiteHost, LOCAL_SITE_HOST, SITE_PATH } from "@/lib/site-host";
import { updateSession } from "@/lib/supabase/proxy";

// A vitrine monta as telas de MFA de verdade, que chamam as actions: fora de homologação ela fica atrás do login.
const openPaths = isHomologation() ? new Set(["/componentes"]) : new Set<string>();
const authPaths = new Set<string>(publicAuthPaths);
const sharedPrefixes = ["/p/", "/orcamento/", "/contrato/", "/cobranca/", "/acompanhar/", "/formulario/", "/avaliacao/", "/aprovacao/", "/pesquisa/", "/descadastro/", "/ficha/"];
const openPrefixes = ["/auth/"];

function isPublic(pathname: string) {
  return (
    openPaths.has(pathname) ||
    isLegalPath(pathname) ||
    openPrefixes.some((prefix) => pathname.startsWith(prefix)) ||
    sharedPrefixes.some((prefix) => pathname.startsWith(prefix))
  );
}

function requestHost(request: NextRequest) {
  return (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(":")[0].toLowerCase();
}

/* Qualquer nome que não seja da casa é o domínio próprio de uma pessoa. */
function isPortfolioHost(host: string) {
  return host !== "" && !isHouseHost(host);
}

/* Serve outra página no mesmo endereço, sem passar pelo login, com a CSP e o caminho que o layout lê. */
function rewriteTo(request: NextRequest, path: string, portfolio: boolean) {
  const nonce = createNonce();
  const csp = buildContentSecurityPolicy(nonce);
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("x-pathname", path);
  if (portfolio) headers.set(PORTFOLIO_DOMAIN_HEADER, "1");
  else headers.delete(PORTFOLIO_DOMAIN_HEADER);
  headers.set("Content-Security-Policy", csp);
  const target = request.nextUrl.clone();
  target.pathname = path;
  return applyContentSecurityPolicy(NextResponse.rewrite(target, { request: { headers } }), csp);
}

/* O mesmo caminho no endereço do aplicativo, que pede login. */
function redirectToApp(request: NextRequest, host: string) {
  const url = request.nextUrl.clone();
  if (host === LOCAL_SITE_HOST) {
    url.hostname = "localhost";
  } else {
    const app = new URL(siteConfig.url);
    url.protocol = app.protocol;
    url.host = app.host;
  }
  return NextResponse.redirect(url);
}

function redirectWithCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}

// O token do e-mail vive na query, e withNext zera a busca: sem carregar a query no next,
// o link de confirmação morre no caminho do step-up.
function mfaTarget(pathname: string, search: string, isAuthPath: boolean) {
  if (!isAuthPath || pathname === RESET_PASSWORD_PATH) return pathname;
  if (pathname === CONFIRM_EMAIL_PATH) return `${pathname}${search}`;
  return "/dashboard";
}

function withNext(request: NextRequest, pathname: string, next: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  url.searchParams.set("next", next);
  return url;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const host = requestHost(request);
  const isFile = /\.[a-z0-9]+$/i.test(pathname);

  // O site público (2026-12-09, a pedido: "o www e a rota normal do domínio é público, o app é privado e vai com
  // login apenas"): a raiz do site mostra a página dele, sem login, e qualquer outro caminho é do aplicativo.
  if (isSiteHost(host) && !isFile) {
    if (pathname === "/") return rewriteTo(request, SITE_PATH, false);
    return isLegalPath(pathname) ? rewriteTo(request, pathname, false) : redirectToApp(request, host);
  }

  // O domínio próprio de uma pessoa (2026-10-29; da pessoa desde 2026-12-07, a pedido: "o cliente acessar o portfólio direto pela URL dele"):
  // qualquer página que chega por ele mostra o portfólio daquele domínio, sem login. Arquivo com extensão segue
  // o caminho dele. A página só aparece se o domínio estiver conferido; senão cai no 404, como todo link público
  // inválido, e a casa não serve o portfólio de quem só apontou um domínio sem ser dono dele.
  if (isPortfolioHost(host) && !isFile) {
    // O caminho segue junto, para a página de cada projeto (`/<id>`) existir também no domínio próprio.
    return rewriteTo(request, `/p/${host}${pathname === "/" ? "" : pathname}`, true);
  }

  // O Supabase cai no Site URL quando o redirect_to não bate com a lista de permitidos, e o
  // código do OAuth aterrissa na raiz. Sem repassar para o callback, o código morre aqui: a
  // conta é criada no provedor, a sessão nunca existe e a pessoa volta para o login.
  const params = request.nextUrl.searchParams;
  if (pathname === "/" && (params.has("code") || params.has("error"))) {
    const callback = request.nextUrl.clone();
    callback.pathname = "/auth/callback";
    return NextResponse.redirect(callback);
  }

  // Só existe o aplicativo: a raiz não tem página e vai direto para o painel, que por sua vez
  // manda para o login quando não há sessão.
  if (pathname === "/") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const nonce = createNonce();
  const csp = buildContentSecurityPolicy(nonce);
  request.headers.set("x-nonce", nonce);
  request.headers.set("x-pathname", pathname);
  request.headers.delete(PORTFOLIO_DOMAIN_HEADER);
  request.headers.set("Content-Security-Policy", csp);

  const { response, claims, mfaPending, mfaMissing } = await updateSession(request);
  const isAuthPath = authPaths.has(pathname);

  if (!claims) {
    if (isAuthPath || isPublic(pathname)) return applyContentSecurityPolicy(response, csp);
    return redirectWithCookies(withNext(request, "/login", pathname), response);
  }

  const bounceToDashboard = isAuthPath && pathname !== CONFIRM_EMAIL_PATH && pathname !== RESET_PASSWORD_PATH;

  // Step-up (`mfaPending`) é obrigatório sempre. Cadastrar autenticador (`mfaMissing`) é convite, e
  // quem já pulou segue direto para o produto até o cookie vencer. A conta de revisão da Meta não vê o
  // convite (2026-12-11, a pedido: "sem 2FA" para o revisor): a marca `mfa_invite: false` fica no
  // `app_metadata`, que só o servidor escreve, e só tira o convite, que já era pulável. Quem tem
  // autenticador cadastrado continua passando pelo step-up.
  const inviteOff = (claims.app_metadata as { mfa_invite?: unknown } | undefined)?.mfa_invite === false;
  const skippedMfa = inviteOff || hasSkippedMfa(request.cookies.get(MFA_SKIP_COOKIE)?.value);

  if (mfaPending || (mfaMissing && !skippedMfa)) {
    if (pathname === MFA_PATH || isPublic(pathname)) return applyContentSecurityPolicy(response, csp);
    return redirectWithCookies(withNext(request, MFA_PATH, mfaTarget(pathname, search, isAuthPath)), response);
  }

  // Sem fator nenhum, `/mfa` continua alcançável de propósito: é por ali que quem pulou volta para
  // cadastrar quando quiser. Com fator já verificado não há o que fazer lá, e a rota devolve ao painel.
  if (bounceToDashboard || (pathname === MFA_PATH && !mfaMissing)) {
    return redirectWithCookies(new URL("/dashboard", request.url), response);
  }

  return applyContentSecurityPolicy(response, csp);
}

// Sem cláusula `missing`: o exemplo da doc do Next isenta requisição de prefetch, e isentar
// significa rota protegida respondendo 200 sem sessão e sem CSP para quem manda o header na mão.
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|icons/|apple-icon|apple-touch-icon|logotipo|banners|bg|brands|3d-icons|emojibase|manifest.webmanifest|robots.txt|sitemap.xml|opengraph-image).*)",
  ],
};
