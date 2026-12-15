import type { NextResponse } from "next/server";

const isDev = process.env.NODE_ENV === "development";

export function createNonce() {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}

export function buildContentSecurityPolicy(nonce: string) {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    // As duas últimas origens são a entrega de mídia da Meta (2026-12-14): é de lá que saem a imagem e o vídeo das
    // publicações do Instagram da equipe, que a tela de comentários mostra para a pessoa saber o que está respondendo.
    "img-src 'self' blob: data: https://*.supabase.co https://avatars.githubusercontent.com https://lh3.googleusercontent.com https://*.stripe.com https://*.facebook.com https://*.cdninstagram.com https://*.fbcdn.net",
    "font-src 'self' data:",
    // O áudio gravado na conversa da tarefa e o arquivo anexado por upload vivem em `blob:` até o
    // armazenamento existir, e sem isto o `default-src` recusaria os dois: o player ficava mudo.
    "media-src 'self' blob: data: https://*.cdninstagram.com https://*.fbcdn.net",
    // O Payment Element fala com api.stripe.com, manda telemetria para r.stripe.com e busca a
    // configuração de meios de pagamento em merchant-ui-api.stripe.com. Sem os três, o formulário
    // monta e não carrega o cartão.
    // O SDK da Meta (cadastro incorporado do WhatsApp, 2026-12-09) fala com connect.facebook.net e com o facebook.com;
    // o popup do login abre numa janela da própria Meta.
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.stripe.com https://r.stripe.com https://merchant-ui-api.stripe.com https://challenges.cloudflare.com https://connect.facebook.net https://*.facebook.com",
    "frame-src 'self' blob: https:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (!isDev) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

export function applyContentSecurityPolicy(response: NextResponse, csp: string) {
  response.headers.set("Content-Security-Policy", csp);
  return response;
}
