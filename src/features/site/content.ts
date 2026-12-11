import { siteLinks, type AreaId, type ChannelIcon, type ModuleIcon, type TeamIcon, type Tone } from "./base";
import { en } from "./copy/en";
import { es } from "./copy/es";
import { pt, type SiteText } from "./copy/pt";
import type { SiteLocale } from "./locales";
import { deliveryCopy } from "./sections/delivery.copy";
import { financeCopy } from "./sections/finance.copy";
import { journeyCopy } from "./sections/journey.copy";
import { salesCopy } from "./sections/sales.copy";

export { siteLinks } from "./base";
export type { ChannelIcon, ModuleIcon, TeamIcon, Tone } from "./base";

/**
 * O conteúdo do site público, num lugar só. O texto de cada idioma mora em `copy/` e só tem palavras; aqui ele
 * ganha o que não muda de um idioma para o outro (a cor, o ícone e o destino de cada peça), e a página e as telas
 * recebem tudo pronto. Mudar a mensagem é mexer no texto; mudar a aparência de uma peça é mexer aqui.
 */
const texts: Record<SiteLocale, SiteText> = { pt, en, es };

const networkNodes: { id: AreaId; tone: Tone }[] = [
  { id: "sales", tone: "lilac" },
  { id: "finance", tone: "green" },
  { id: "projects", tone: "amber" },
  { id: "inbox", tone: "blue" },
];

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

const channelCards: { icon: ChannelIcon; tone: Tone }[] = [
  { icon: "browser", tone: "lilac" },
  { icon: "mobile", tone: "green" },
  { icon: "whatsapp", tone: "amber" },
  { icon: "instagram", tone: "blue" },
  { icon: "api", tone: "coral" },
  { icon: "webhooks", tone: "mint" },
];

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
        { title: sections.vendas, text: salesCopy[locale].lead, tone: "blue", href: "#vendas" },
        { title: sections.financeiro, text: financeCopy[locale].text, tone: "green", href: "#financeiro" },
        { title: sections.entrega, text: deliveryCopy[locale].lead, tone: "amber", href: "#entrega" },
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
    "#perguntas": {
      kind: "list",
      tone: "blue",
      featured: { title: text.ui.faqTitle, text: text.ui.faqText },
      items: text.faq.slice(0, 3).map((item, index) => ({ title: item.question, text: item.answer, tone: (["coral", "mint", "amber"] as const)[index] ?? "lilac" })),
      note: text.ui.faqAsk,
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
        { href: "#perguntas", label: sections.perguntas },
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
      hub: "Specular",
      nodes: networkNodes.map((node) => ({ ...node, ...text.network.nodes[node.id] })),
    },
    features: text.features,
    marqueeRows: text.marquee,
    pricing: text.pricing,
    plans: text.plans,
    teams: {
      title: text.teams.title,
      subtitle: text.teams.subtitle,
      text: text.teams.text,
      cards: teamCards.map((card) => ({ ...card, ...text.teams.cards[card.icon] })),
    },
    faq: text.faq,
    modulesIntro: { title: text.modules.title, text: text.modules.text },
    modules: moduleTiles.map((tile) => ({ ...tile, name: text.modules.names[tile.icon] })),
    channels: {
      title: text.channels.title,
      text: text.channels.text,
      cards: channelCards.map((card) => ({ ...card, ...text.channels.cards[card.icon] })),
    },
    closing: text.closing,
    footer: {
      statement: text.footer.statement,
      columns: [
        {
          title: text.footer.product,
          links: [
            { href: "#fluxo", label: sections.fluxo },
            { href: "#vendas", label: sections.vendas },
            { href: "#financeiro", label: sections.financeiro },
            { href: "#entrega", label: sections.entrega },
            { href: "#cliente", label: sections.cliente },
            { href: "#automacao", label: sections.automacao },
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
            { href: "#perguntas", label: sections.perguntas },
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
            { href: "#seguranca", label: sections.seguranca },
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
