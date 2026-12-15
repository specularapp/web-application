/**
 * Os provedores de recebimento que a equipe conecta (2026-12-15, a pedido: "gerar link de pagamento e Pix pela Stripe
 * [...] Mercado Pago também" e "coloque mais meios de pagamento comuns"). Módulo sem servidor: a tela de integrações e
 * a janela do Pix da conversa leem daqui. Cada equipe entra com a chave da própria conta; o dinheiro cai direto nela.
 *
 * O que cada um gera foi conferido nas docs no dia: os quatro criam link de pagamento (no link, o cliente escolhe
 * Pix, cartão ou boleto, conforme a conta); só o Mercado Pago devolve o Pix copia e cola direto, sem link.
 */

export const paymentProviderValues = ["stripe", "mercadopago", "asaas", "pagarme"] as const;

export type PaymentProvider = (typeof paymentProviderValues)[number];

export type PaymentProviderMeta = {
  label: string;
  /** O artigo do nome, para as frases ("a Stripe", "o Mercado Pago"). */
  article: "a" | "o";
  /** A logo oficial em `public/bancos`; `wordmark` é a que tem o nome escrito, larga, e vai num quadro mais comprido. */
  logo: string;
  wordmark: boolean;
  /** O que a conta gera na conversa. */
  makes: { link: boolean; pix: boolean };
  /** O nome do campo da chave e onde a pessoa acha a chave no painel do provedor. */
  keyLabel: string;
  keyPlaceholder: string;
  keyHelp: string;
  keyUrl: string;
};

export const paymentProviders: Record<PaymentProvider, PaymentProviderMeta> = {
  stripe: {
    logo: "/bancos/stripe.svg",
    wordmark: false,
    article: "a",
    label: "Stripe",
    makes: { link: true, pix: false },
    keyLabel: "Chave secreta",
    keyPlaceholder: "sk_live_...",
    keyHelp: "No painel da Stripe: Desenvolvedores, Chaves de API, chave secreta. Uma chave restrita com acesso a Preços e Links de pagamento também serve.",
    keyUrl: "https://dashboard.stripe.com/apikeys",
  },
  mercadopago: {
    logo: "/bancos/mercadopago.svg",
    wordmark: false,
    article: "o",
    label: "Mercado Pago",
    makes: { link: true, pix: true },
    keyLabel: "Access token",
    keyPlaceholder: "APP_USR-...",
    keyHelp: "No Mercado Pago Developers: Suas integrações, a aplicação, Credenciais de produção, Access token.",
    keyUrl: "https://www.mercadopago.com.br/developers/panel/app",
  },
  asaas: {
    logo: "/bancos/asaas.svg",
    wordmark: true,
    article: "o",
    label: "Asaas",
    makes: { link: true, pix: false },
    keyLabel: "Chave de API",
    keyPlaceholder: "$aact_...",
    keyHelp: "No Asaas: Integrações, Chaves de API, gerar chave.",
    keyUrl: "https://www.asaas.com/customerApiAccessToken/index",
  },
  pagarme: {
    logo: "/bancos/pagarme.svg",
    wordmark: true,
    article: "a",
    label: "Pagar.me",
    makes: { link: true, pix: false },
    keyLabel: "Chave secreta",
    keyPlaceholder: "sk_...",
    keyHelp: "Na dashboard da Pagar.me: Configurações, Chaves, chave secreta.",
    keyUrl: "https://dash.pagar.me",
  },
};

/** Uma conta conectada, como a tela vê: sem a chave. */
export type PaymentConnectionView = {
  id: string;
  provider: PaymentProvider;
  accountLabel: string;
  live: boolean;
  connectedAt: string;
};

export const isPaymentProvider = (value: string): value is PaymentProvider => (paymentProviderValues as readonly string[]).includes(value);

/** "a Stripe", "o Mercado Pago"; com `capital`, para o começo da frase. */
export const providerName = (provider: PaymentProvider, capital = false) => {
  const meta = paymentProviders[provider];
  return `${capital ? meta.article.toUpperCase() : meta.article} ${meta.label}`;
};

/** "da Stripe", "do Mercado Pago". */
export const ofProvider = (provider: PaymentProvider) => `d${paymentProviders[provider].article} ${paymentProviders[provider].label}`;
