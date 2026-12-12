import { siteLinks, type ModuleIcon, type TeamIcon, type Tone } from "./base";
import { en } from "./copy/en";
import { es } from "./copy/es";
import { pt, type SiteText } from "./copy/pt";
import type { SiteLocale } from "./locales";
import { aboutCopy } from "./sections/about.copy";
import { clientCopy } from "./sections/client.copy";
import { compareCopy } from "./sections/compare.copy";
import { journeyCopy } from "./sections/journey.copy";

export { siteLinks } from "./base";
export type { ChannelIcon, ModuleIcon, TeamIcon, Tone } from "./base";

/**
 * O conteúdo do site público, num lugar só. O texto de cada idioma mora em `copy/` e só tem palavras; aqui ele
 * ganha o que não muda de um idioma para o outro (a cor, o ícone e o destino de cada peça), e a página e as telas
 * recebem tudo pronto. Mudar a mensagem é mexer no texto; mudar a aparência de uma peça é mexer aqui.
 */
const texts: Record<SiteLocale, SiteText> = { pt, en, es };


const teamCards: { icon: TeamIcon; tone: Tone }[] = [
  { icon: "roles", tone: "lilac" },
  { icon: "shared", tone: "green" },
  { icon: "assign", tone: "amber" },
  { icon: "portfolio", tone: "blue" },
];

/* A grade dos módulos: um azulejo por módulo, cada um com as duas cores do degradê dele. */
const moduleTiles: { icon: ModuleIcon; tones: [Tone, Tone] }[] = [
  { icon: "funnel", tones: ["amber", "lilac"] },
  { icon: "quote", tones: ["blue", "mint"] },
  { icon: "contract", tones: ["coral", "lilac"] },
  { icon: "charge", tones: ["green", "blue"] },
  { icon: "finance", tones: ["mint", "green"] },
  { icon: "inbox", tones: ["blue", "lilac"] },
  { icon: "projects", tones: ["amber", "coral"] },
  { icon: "tasks", tones: ["lilac", "blue"] },
  { icon: "stock", tones: ["green", "amber"] },
  { icon: "flows", tones: ["coral", "amber"] },
  { icon: "ai", tones: ["lilac", "mint"] },
  { icon: "portfolio", tones: ["blue", "coral"] },
];

/* Os seis módulos que o painel do menu mostra, na ordem do caminho de uma venda. */
const menuModules = ["funnel", "quote", "contract", "charge", "projects", "inbox"] as const;

type MenuEntry = { title: string; text: string; tone: Tone; href?: string };

/** O painel que abre sob um item do menu: uma lista com destaque à esquerda, ou a grade dos módulos. */
export type SiteMenu =
  | { kind: "list"; tone: Tone; featured: { title: string; text: string; href?: string }; items: MenuEntry[]; note: string }
  | { kind: "grid"; items: { icon: ModuleIcon; name: string; detail: string; tone: Tone }[]; note: string };

export function getSiteCopy(locale: SiteLocale) {
  const text = texts[locale];
  const sections = text.nav.items;
  const { cards } = text.features;

  const menus: Record<string, SiteMenu | undefined> = {
    "#recursos": {
      kind: "list",
      tone: "lilac",
      /* O destaque leva ao caminho da venda, e cada linha à seção que aprofunda o assunto. */
      featured: { title: journeyCopy[locale].title, text: journeyCopy[locale].text, href: "#fluxo" },
      items: [
        { title: sections.cliente, text: clientCopy[locale].lead, tone: "blue", href: "#cliente" },
        { title: sections.comparar, text: compareCopy[locale].text, tone: "green", href: "#comparar" },
        { title: sections.sobre, text: aboutCopy[locale].text, tone: "amber", href: "#sobre" },
      ],
      note: cards.modules.title,
    },
    "#equipes": {
      kind: "list",
      tone: "green",
      featured: { title: text.teams.title.join(" "), text: text.teams.text },
      items: [
        { ...text.teams.cards.roles, tone: "lilac" },
        { ...text.teams.cards.shared, tone: "mint" },
        { ...text.teams.cards.assign, tone: "amber" },
      ],
      note: text.teams.subtitle,
    },
    "#modulos": {
      kind: "grid",
      items: menuModules.map((icon) => ({ icon, name: text.modules.names[icon], detail: text.modules.menu[icon], tone: moduleTiles.find((tile) => tile.icon === icon)?.tones[0] ?? "lilac" })),
      note: text.modules.menuNote,
    },
  };

  return {
    locale,
    nav: {
      label: text.nav.label,
      items: [
        { href: "#recursos", label: sections.recursos },
        { href: "#precos", label: sections.precos },
        { href: "#equipes", label: sections.equipes },
        { href: "#modulos", label: sections.modulos },
      ].map((item) => ({ ...item, menu: menus[item.href] })),
    },
    ui: text.ui,
    hero: {
      announcement: { tag: text.hero.tag, text: text.hero.announcement, href: "#recursos" },
      title: text.hero.title,
      lead: text.hero.lead,
    },
    network: {
      title: text.network.title,
      text: text.network.text,
      flow: { flows: text.network.flows, yes: text.network.yes, no: text.network.no, cta: text.network.cta, ctaLabel: text.network.ctaLabel },
    },
    features: text.features,
    pricing: text.pricing,
    plans: text.plans,
    teams: {
      title: text.teams.title,
      subtitle: text.teams.subtitle,
      text: text.teams.text,
      cards: teamCards.map((card) => ({ ...card, ...text.teams.cards[card.icon] })),
    },
    modulesIntro: { title: text.modules.title, text: text.modules.text },
    modules: moduleTiles.map((tile) => ({ ...tile, name: text.modules.names[tile.icon], text: text.modules.texts[tile.icon] })),
    closing: text.closing,
    footer: {
      statement: text.footer.statement,
      columns: [
        {
          title: text.footer.product,
          links: [
            { href: "#fluxo", label: sections.fluxo },
            { href: "#sobre", label: sections.sobre },
            { href: "#cliente", label: sections.cliente },
          ],
        },
        {
          title: text.footer.explore,
          links: [
            { href: "#recursos", label: sections.recursos },
            { href: "#comparar", label: sections.comparar },
            { href: "#precos", label: sections.precos },
            { href: "#equipes", label: sections.equipes },
            { href: "#modulos", label: sections.modulos },
              ],
        },
        {
          title: text.footer.account,
          links: [
            { href: siteLinks.signup, label: text.footer.signup },
            { href: siteLinks.login, label: text.ui.login },
            { href: siteLinks.contact, label: text.ui.contact },
          ],
        },
        {
          title: text.footer.company,
          links: [
            { href: "/privacidade", label: text.footer.privacy },
            { href: "/termos", label: text.footer.terms },
            { href: "/exclusao-de-dados", label: text.footer.deletion },
          ],
        },
      ],
    },
    mocks: text.mocks,
  };
}

export type SiteCopy = ReturnType<typeof getSiteCopy>;
