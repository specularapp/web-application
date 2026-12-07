/**
 * Os aplicativos autenticadores mais usados, para a conta mostrar a logo de cada autenticador cadastrado (2026-12-06, a
 * pedido: "faça ficar com a logo do app que eu usar, mapeie os principais e faça ter como eu editar"). As logos de
 * Google, Microsoft, Authy e Apple já moravam em `public/brands`; as outras vieram do Simple Icons (CC0) para
 * `public/brands/authenticators`. Sem logo, a tela usa o escudo de sempre.
 */
export const authenticatorApps = [
  { id: "google", label: "Google Authenticator", logo: "/brands/google-authenticator.svg" },
  { id: "microsoft", label: "Microsoft Authenticator", logo: "/brands/microsoft-authenticator.svg" },
  { id: "authy", label: "Twilio Authy", logo: "/brands/twilio.svg" },
  { id: "apple", label: "Senhas da Apple", logo: "/brands/apple.svg" },
  { id: "1password", label: "1Password", logo: "/brands/authenticators/1password.svg" },
  { id: "bitwarden", label: "Bitwarden", logo: "/brands/authenticators/bitwarden.svg" },
  { id: "lastpass", label: "LastPass", logo: "/brands/authenticators/lastpass.svg" },
  { id: "proton-pass", label: "Proton Pass", logo: "/brands/authenticators/proton-pass.svg" },
  { id: "2fas", label: "2FAS", logo: "/brands/authenticators/2fas.svg" },
  { id: "okta", label: "Okta Verify", logo: "/brands/authenticators/okta.svg" },
  { id: "duo", label: "Duo Mobile", logo: null },
  { id: "other", label: "Outro aplicativo", logo: null },
] as const;

export type AuthenticatorAppId = (typeof authenticatorApps)[number]["id"];

export const authenticatorAppIds = authenticatorApps.map((app) => app.id) as [AuthenticatorAppId, ...AuthenticatorAppId[]];

export const authenticatorAppOf = (id: string | null | undefined) => authenticatorApps.find((app) => app.id === id) ?? null;

/** A chave dos metadados do usuário no Supabase Auth onde mora o app de cada autenticador, pelo id do fator. */
export const AUTHENTICATOR_APPS_KEY = "authenticator_apps";
