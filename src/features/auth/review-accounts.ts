import "server-only";

/*
 * As contas de revisão das lojas e plataformas (2026-12-11, a pedido, para a análise do app da Meta: "sem captcha
 * travando o login"). Para elas o login não exige o Turnstile: o revisor entra de navegadores e redes que a Cloudflare
 * às vezes não consegue verificar, e a verificação falhando trava a análise. O resto da proteção continua igual: o
 * teto de tentativas por endereço e por e-mail, e a senha forte e aleatória que `scripts/meta-reviewer.mjs` gera.
 * Tire o e-mail daqui quando a análise terminar.
 */
const REVIEW_ACCOUNTS = new Set(["revisao.meta@specular.com.br"]);

export const isReviewAccount = (email: string) => REVIEW_ACCOUNTS.has(email.trim().toLowerCase());
