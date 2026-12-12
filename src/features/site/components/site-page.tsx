import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { ArrowRightIcon, CaretDownIcon, ChatCircleTextIcon, GlobeHemisphereWestIcon } from "@/components/ui/icon";
import { WelcomeSplash } from "@/features/auth/components/welcome-splash";
import { company, companyLines } from "@/lib/company";
import { getSiteCopy, siteLinks, type SiteMenu } from "../content";
import { siteLocaleHref, siteLocales, type SiteLocale } from "../locales";
import { OPENING_LEAD } from "../opening";
import { AboutSection, LightZone } from "../sections/about";
import { BillingScene, HandoffScene, InboxScene, ModulesScene, TeamScene, VaultLink, VaultList } from "../sections/bento";
import { BentoMotion } from "../sections/bento-motion";
import { ClientSection } from "../sections/client";
import { CompareSection } from "../sections/compare";
import { JourneySection } from "../sections/journey";
import { PricingSection } from "../sections/pricing";
import { TeamsSection } from "../sections/teams";
import { Honeycomb, ModuleGlyph, NetworkMock, PreviewMock } from "./site-mocks";
import { SitePulse } from "./site-pulse";
import { SiteBeam } from "./site-beam";
import { SiteMotion } from "./site-motion";
import styles from "./site-page.module.css";

/** Cada palavra do título no seu `span`, para a rolagem acender uma de cada vez. */
function Words({ text }: { text: string }) {
  return text.split(" ").map((word, index) => (
    <span key={`${word}-${index}`} className={styles.word} data-word="">
      {word}{" "}
    </span>
  ));
}

/**
 * O site público do Specular (2026-12-10, a pedido), sobre a página da OpenBot como referência máxima: fundo escuro,
 * o título gigante no centro com a marca dentro, a janela do sistema logo abaixo, o diagrama das áreas, a grade de
 * recursos com telas vivas, o preço em tamanho de cartaz, os cartões coloridos que empilham na rolagem, as
 * os módulos e a chamada final sobre uma colmeia, que dá direto no rodapé. O texto e as telas são do Specular.
 *
 * A página inteira é uma ilha de tema escuro (`data-scheme="dark"`), em qualquer tema do sistema. A marcação é do
 * servidor e já sai legível sem JavaScript; o movimento entra por cima, em `SiteMotion`, que lê os atributos
 * `data-*` daqui. No pé seguem a razão social, o CNPJ, a cidade e os links legais, que a análise da Meta pede no
 * site de apresentação (2026-12-09).
 */
/** O painel que abre sob um item do menu. Todo link dele leva à mesma seção da página, que é onde o assunto mora. */
function MenuPanel({ menu, href, seeAll, tag }: { menu: SiteMenu; href: string; seeAll: string; tag: string }) {
  return (
    <div className={styles.menu} data-nav-panel="" data-kind={menu.kind}>
      {menu.kind === "list" ? (
        <div className={styles.menuBody}>
          <a className={styles.menuFeature} href={menu.featured.href ?? href}>
            <span className={styles.menuArt} data-tone={menu.tone} aria-hidden="true" />
            <span className={styles.menuBadge}>{tag}</span>
            <span className={styles.menuCopy}>
              <strong>{menu.featured.title}</strong>
              <span>{menu.featured.text}</span>
            </span>
          </a>
          <ul className={styles.menuList}>
            {menu.items.map((item) => (
              <li key={item.title}>
                <a className={styles.menuRow} href={item.href ?? href}>
                  <span className={styles.menuArt} data-tone={item.tone} aria-hidden="true" />
                  <span className={styles.menuCopy}>
                    <strong>{item.title}</strong>
                    <span>{item.text}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className={styles.menuGrid}>
          {menu.items.map((item) => (
            <li key={item.icon}>
              <a className={styles.menuRow} href={href}>
                <span className={styles.menuMark} data-tone={item.tone} aria-hidden="true">
                  <ModuleGlyph icon={item.icon} />
                </span>
                <span className={styles.menuCopy}>
                  <strong>{item.name}</strong>
                  <span>{item.detail}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className={styles.menuFoot}>
        <span>{menu.note}</span>
        <a href={href}>
          {seeAll} <ArrowRightIcon aria-hidden="true" />
        </a>
      </p>
    </div>
  );
}

export function SitePage({ locale, opening }: { locale: SiteLocale; opening: boolean }) {
  const { nav, ui, hero, network, features, pricing, plans: planText, teams, modulesIntro, modules, closing, footer, mocks } = getSiteCopy(locale);
  const language = siteLocales.find((item) => item.code === locale) ?? siteLocales[0];
  const lead = opening ? OPENING_LEAD : 0.1;

  return (
    <div className={styles.page} data-scheme="dark" data-site="" lang={language.lang}>
      {opening && <WelcomeSplash />}
      <SiteMotion lead={lead} />

      <header className={styles.header} data-header="" data-opening={opening ? "" : undefined}>
        <a href="#topo" className={styles.brand} aria-label={ui.home}>
          <Logo variant="logotipo" height={22} />
        </a>
        <nav className={styles.nav} aria-label={nav.label} data-nav="">
          <span className={styles.navTrack} aria-hidden="true" />
          <span className={styles.navPill} aria-hidden="true" />
          <span className={styles.navSurface} aria-hidden="true" />
          <ul>
            {nav.items.map((item) => (
              <li key={item.href} className={styles.navItem} data-nav-item="">
                <a href={item.href}>
                  {item.label}
                  {item.menu && <CaretDownIcon aria-hidden="true" />}
                </a>
                {item.menu && <MenuPanel menu={item.menu} href={item.href} seeAll={ui.seeAll} tag={ui.featured} />}
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.headerActions}>
          <details className={styles.language} data-language="">
            <summary aria-label={ui.language}>
              <GlobeHemisphereWestIcon aria-hidden="true" />
              {language.short}
              <CaretDownIcon aria-hidden="true" />
            </summary>
            <ul>
              {siteLocales.map((item) => (
                <li key={item.code}>
                  <a href={siteLocaleHref(item.code)} hrefLang={item.lang} lang={item.lang} aria-current={item.code === locale ? "true" : undefined}>
                    {item.name}
                    <span>{item.short}</span>
                  </a>
                </li>
              ))}
            </ul>
          </details>
          <Button href={siteLinks.signup} size="sm" radius="full">
            {ui.start}
          </Button>
          <Button href={siteLinks.login} size="sm" radius="full" variant="outline" iconEnd={<ArrowRightIcon />}>
            {ui.login}
          </Button>
        </div>
      </header>

      <main id="topo">
        <div className={styles.stage}>
          <SiteBeam lead={lead} />
          <section className={styles.hero} aria-labelledby="site-titulo">
            <a className={styles.announcement} href={hero.announcement.href} data-hero="">
              <b>{hero.announcement.tag}</b>
              <span>{hero.announcement.text}</span>
              <ArrowRightIcon aria-hidden="true" />
            </a>
            <h1 id="site-titulo" className={styles.heroTitle} data-hero="">
              {hero.title[0]}{" "}
              <span className={styles.heroMark} aria-hidden="true">
                <i />
              </span>{" "}
              {hero.title[1]}
            </h1>
            <p className={styles.heroLead} data-hero="">
              {hero.lead}
            </p>
            <div className={styles.actions} data-hero="">
              <Button href={siteLinks.signup} size="lg" radius="full">
                {ui.start}
              </Button>
              <Button href={siteLinks.contact} size="lg" radius="full" variant="outline">
                {ui.contact}
              </Button>
            </div>
          </section>

          <section className={styles.preview} aria-label={ui.preview} data-hero="">
            <PreviewMock copy={mocks} />
          </section>
        </div>

        <section className={styles.networkSection} aria-labelledby="site-rede">
          <h2 id="site-rede" className={styles.displayCenter} data-words="">
            <Words text={network.title} />
          </h2>
          <p className={styles.leadCenter} data-reveal="">
            {network.text}
          </p>
          <NetworkMock network={network} />
        </section>

        <JourneySection locale={locale} />

        <LightZone>
          <AboutSection locale={locale} />

          <section id="recursos" className={styles.section} aria-labelledby="site-recursos">
            <div className={styles.sectionHead}>
              <h2 id="site-recursos" className={styles.display} data-reveal="">
                {features.title}
              </h2>
              <p className={styles.lead} data-reveal="">
                {features.text}
              </p>
            </div>
            <div className={styles.bento}>
              <article className={styles.card} data-area="inbox" data-reveal="">
                <InboxScene locale={locale} />
                <h3>{features.cards.inbox.title}</h3>
                <p>{features.cards.inbox.text}</p>
              </article>
              <article className={styles.card} data-area="modules" data-reveal="">
                <ModulesScene />
                <h3>{features.cards.modules.title}</h3>
                <p>{features.cards.modules.text}</p>
              </article>
              <article className={styles.card} data-area="vault" data-tint="" data-dark="" data-scheme="dark" data-reveal="">
                <div>
                  <h3>{features.cards.vault.title}</h3>
                  <p>{features.cards.vault.text}</p>
                  <VaultLink />
                </div>
                <VaultList copy={mocks.vault} />
              </article>
              <article className={styles.card} data-area="team" data-reveal="">
                <TeamScene locale={locale} />
                <h3>{features.cards.team.title}</h3>
                <p>{features.cards.team.text}</p>
              </article>
              <article className={styles.card} data-area="handoff" data-dark="" data-scheme="dark" data-reveal="">
                <HandoffScene locale={locale} />
                <h3>{features.cards.handoff.title}</h3>
                <p>{features.cards.handoff.text}</p>
              </article>
              <article className={styles.card} data-area="billing" data-reveal="">
                <BillingScene locale={locale} />
                <h3>{features.cards.billing.title}</h3>
                <p>{features.cards.billing.text}</p>
              </article>
            </div>
            <BentoMotion />
          </section>
        </LightZone>

        <ClientSection locale={locale} />

        <CompareSection locale={locale} />

        <PricingSection pricing={pricing} planText={planText} ui={ui} />

        <TeamsSection teams={teams} ui={ui} />



        <section id="modulos" className={styles.section} aria-labelledby="site-modulos">
          <div className={styles.sectionHead}>
            <h2 id="site-modulos" className={styles.display} data-reveal="">
              {modulesIntro.title}
            </h2>
            <p className={styles.lead} data-reveal="">
              {modulesIntro.text}
            </p>
          </div>
          {/* A grade dos módulos: doze casas numa peça só, separadas por um fio, cada uma com o ícone, o nome e
              uma linha do que o módulo faz. De tempo em tempo uma casa acende sozinha, como se o ponteiro passasse. */}
          <SitePulse root="[data-modules]" target="li" every={1100} hold={1400} />
          <ul className={styles.modules} data-reveal="" data-modules="">
            {modules.map((item) => (
              <li key={item.name} className={styles.module}>
                <span className={styles.moduleIcon} aria-hidden="true">
                  <ModuleGlyph icon={item.icon} />
                </span>
                <span className={styles.moduleCopy}>
                  <strong>{item.name}</strong>
                  <span>{item.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.closing} aria-labelledby="site-comecar" data-closing="">
          <SitePulse root="[data-closing]" target="[data-hex]:not([data-hole])" every={600} hold={1500} count={2} />
          <Honeycomb rows={7} columns={26} />
          <div className={styles.closingCopy} data-reveal="">
            <h2 id="site-comecar">{closing.title}</h2>
            <div className={styles.actions}>
              <Button href={siteLinks.signup} radius="full">
                {ui.start}
              </Button>
              <Button href={siteLinks.contact} radius="full" variant="outline" iconStart={<ChatCircleTextIcon weight="regular" />}>
                {ui.contact}
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerGrid}>
          <div className={styles.footerBrand} data-reveal="">
            <Logo variant="logotipo" height={22} />
            <p>{footer.statement}</p>
            <a href={siteLinks.signup} className={styles.textLink}>
              {ui.start} <ArrowRightIcon aria-hidden="true" />
            </a>
          </div>
          {footer.columns.map((column) => (
            <nav key={column.title} aria-label={column.title} data-reveal="">
              <h2>{column.title}</h2>
              <ul>
                {column.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className={styles.legal}>
          <p>{companyLines().join(", ")}</p>
          <p>
            <a href={siteLinks.contact}>{company.support}</a>
          </p>
        </div>
      </footer>
    </div>
  );
}
