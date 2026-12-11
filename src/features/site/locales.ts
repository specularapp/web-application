/**
 * Os idiomas do site público. O português é o da casa e fica na raiz; os outros entram por `?lang=`, que a página
 * lê no servidor. O sistema em si segue em português: o seletor troca só o texto do site.
 */
export const siteLocales = [
  { code: "pt", short: "PT", name: "Português", lang: "pt-BR" },
  { code: "en", short: "EN", name: "English", lang: "en" },
  { code: "es", short: "ES", name: "Español", lang: "es" },
] as const;

export type SiteLocale = (typeof siteLocales)[number]["code"];

export const DEFAULT_SITE_LOCALE: SiteLocale = "pt";

/** O que veio na URL vira um idioma conhecido; qualquer outra coisa cai no português. */
export function resolveSiteLocale(value: unknown): SiteLocale {
  const code = Array.isArray(value) ? value[0] : value;
  return siteLocales.find((locale) => locale.code === code)?.code ?? DEFAULT_SITE_LOCALE;
}

export function siteLocaleHref(code: SiteLocale) {
  return code === DEFAULT_SITE_LOCALE ? "/" : `/?lang=${code}`;
}
