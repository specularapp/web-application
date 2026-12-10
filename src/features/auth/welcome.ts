import { cookieString } from "@/lib/cookies";

/**
 * O aviso de que a pessoa acabou de entrar (2026-12-10), para a área logada abrir com a animação da logo uma vez
 * só. Quem conclui a entrada grava (a senha, o retorno do Google e do GitHub, a verificação em duas etapas), a
 * concha lê no servidor para a abertura já vir desenhada no HTML, e a própria abertura apaga ao começar. Não é
 * sessão nem dado pessoal: é um "1" que vive um minuto, legível pelo navegador justamente para poder ser apagado.
 */
export const WELCOME_COOKIE = "sp-boas-vindas";

export const welcomeCookie = { path: "/", sameSite: "lax", secure: true, httpOnly: false, maxAge: 60 } as const;

/** Apaga o aviso no navegador. Vive fora do componente porque escrever em `document` de dentro dele o lint barra. */
export function clearWelcome() {
  document.cookie = cookieString(WELCOME_COOKIE, "", 0);
}
