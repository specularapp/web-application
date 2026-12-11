import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { ArrowRightIcon, ArrowUpRightIcon, CaretDownIcon, CheckIcon, GlobeHemisphereWestIcon } from "@/components/ui/icon";
import { WelcomeSplash } from "@/features/auth/components/welcome-splash";
import { formatPrice, plans, YEARLY_DISCOUNT } from "@/features/billing/plans";
import { company, companyLines } from "@/lib/company";
import { getSiteCopy, siteLinks, type SiteMenu } from "../content";
import { siteLocaleHref, siteLocales, type SiteLocale } from "../locales";
import { OPENING_LEAD } from "../opening";
import { AutomationSection } from "../sections/automation";
import { ClientSection } from "../sections/client";
import { CompareSection } from "../sections/compare";
import { DeliverySection } from "../sections/delivery";
import { FinanceSection } from "../sections/finance";
import { JourneySection } from "../sections/journey";
import { SalesSection } from "../sections/sales";
import { TrustSection } from "../sections/trust";
import { ChannelGlyph, HandoffMock, InboxMock, MarqueeMock, ModuleGlyph, Mosaic, NetworkMock, PreviewMock, TeamGlyph, TeamMock, VaultMock, WorkflowMock } from "./site-mocks";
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
 * perguntas, os módulos, os canais e a chamada final sobre um mosaico. O texto e as telas são do Specular.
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
  const { nav, ui, hero, network, features, marqueeRows, pricing, plans: planText, teams, faq, modulesIntro, modules, channels, closing, footer, mocks } = getSiteCopy(locale);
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
              <InboxMock copy={mocks.inbox} />
              <h3>{features.cards.inbox.title}</h3>
              <p>{features.cards.inbox.text}</p>
            </article>
            <article className={styles.card} data-area="modules" data-reveal="">
              <MarqueeMock rows={marqueeRows} />
              <h3>{features.cards.modules.title}</h3>
              <p>{features.cards.modules.text}</p>
            </article>
            <article className={styles.card} data-area="vault" data-tint="" data-reveal="">
              <div>
                <h3>{features.cards.vault.title}</h3>
                <p>{features.cards.vault.text}</p>
              </div>
              <VaultMock copy={mocks.vault} />
            </article>
            <article className={styles.card} data-area="team" data-reveal="">
              <TeamMock copy={mocks.team} />
              <h3>{features.cards.team.title}</h3>
              <p>{features.cards.team.text}</p>
            </article>
            <article className={styles.card} data-area="handoff" data-reveal="">
              <HandoffMock copy={mocks.handoff} />
              <h3>{features.cards.handoff.title}</h3>
              <p>{features.cards.handoff.text}</p>
            </article>
            <article className={styles.card} data-area="flows" data-reveal="">
              <WorkflowMock copy={mocks.flow} />
              <h3>{features.cards.flows.title}</h3>
              <p>{features.cards.flows.text}</p>
            </article>
          </div>
        </section>

        <SalesSection locale={locale} />

        <FinanceSection locale={locale} />

        <DeliverySection locale={locale} />

        <ClientSection locale={locale} />

        <AutomationSection locale={locale} />

        <CompareSection locale={locale} />

        <section id="precos" className={styles.pricing} aria-labelledby="site-precos">
          <h2 id="site-precos" className={styles.pricingEyebrow} data-reveal="">
            {pricing.eyebrow}
          </h2>
          <p className={styles.price} data-price="">
            <span className={styles.priceText}>{pricing.price}</span>
            <span className={styles.lens} aria-hidden="true" data-lens="" />
          </p>
          <ul className={styles.checks} data-reveal="">
            {pricing.checks.map((item) => (
              <li key={item}>
                <CheckIcon weight="bold" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <div className={styles.actions} data-reveal="">
            <Button href={siteLinks.signup} radius="full">
              {ui.start}
            </Button>
            <a href="#planos" className={styles.textLink}>
              {ui.paidPlans} <ArrowRightIcon aria-hidden="true" />
            </a>
          </div>
          <ul id="planos" className={styles.plans}>
            {plans.map((plan) => (
              <li key={plan.id} className={styles.plan} data-popular={plan.popular ? "" : undefined} data-reveal="">
                <p className={styles.planHead}>
                  <strong>{planText[plan.id].name}</strong>
                  {plan.popular && <span className={styles.badge}>{ui.popular}</span>}
                </p>
                <p className={styles.planPrice}>
                  <strong>R$ {formatPrice(plan.price.monthly)}</strong>
                  <span>{ui.perMonth}</span>
                </p>
                <p className={styles.planNote}>
                  {plan.price.yearly > 0 ? ui.yearly.replace("{price}", formatPrice(plan.price.yearly)).replace("{discount}", String(YEARLY_DISCOUNT)) : ui.freeNote}
                </p>
                <ul className={styles.planFeatures}>
                  {planText[plan.id].features.map((feature) => (
                    <li key={feature.label}>
                      <CheckIcon weight="bold" aria-hidden="true" />
                      <span>
                        {feature.label}
                        {feature.note && <small> {feature.note}</small>}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        {/* Para equipes: o texto fica parado à esquerda enquanto os cartões coloridos sobem e empilham à direita.
            A lista numerada marca qual está em cima. No celular os cartões seguem em lista. */}
        <section id="equipes" className={styles.teams} aria-labelledby="site-equipes">
          <div className={styles.teamsHead} data-reveal="">
            <h2 id="site-equipes" className={styles.display}>
              {teams.title[0]}
              <br />
              {teams.title[1]}
            </h2>
            <p className={styles.teamsSubtitle}>{teams.subtitle}</p>
            <p className={styles.lead}>{teams.text}</p>
            <div className={styles.actions}>
              <Button href={siteLinks.contact} radius="full">
                {ui.talk}
              </Button>
              <a href="#precos" className={styles.textLink}>
                {ui.alliancePlan} <ArrowRightIcon aria-hidden="true" />
              </a>
            </div>
            <ol className={styles.teamsNav} data-teams-nav="">
              {teams.cards.map((card, index) => (
                <li key={card.tag} data-active={index === 0 ? "" : undefined}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  {card.tag}
                </li>
              ))}
            </ol>
          </div>
          <ul className={styles.teamsCards}>
            {teams.cards.map((card, index) => (
              <li key={card.tag} className={styles.teamsCard} data-tone={card.tone} data-teams-card="">
                <p className={styles.teamsMeta}>
                  <span>{card.tag}</span>
                  <span>
                    {String(index + 1).padStart(2, "0")} / {String(teams.cards.length).padStart(2, "0")}
                  </span>
                </p>
                <span className={styles.teamsGlyph} aria-hidden="true">
                  <TeamGlyph icon={card.icon} />
                </span>
                <h3>{card.title}</h3>
                <p>{card.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <TrustSection locale={locale} />

        <section id="perguntas" className={styles.faqSection} aria-labelledby="site-perguntas">
          <div className={styles.faqHead} data-reveal="">
            <h2 id="site-perguntas" className={styles.display}>
              {ui.faqTitle}
            </h2>
            <p className={styles.lead}>{ui.faqText}</p>
            <a href={siteLinks.contact} className={styles.textLink}>
              {ui.faqAsk} <ArrowRightIcon aria-hidden="true" />
            </a>
          </div>
          <div className={styles.faq}>
            {faq.map((item) => (
              <details key={item.question} name="site-perguntas" data-reveal="">
                <summary>
                  {item.question}
                  <CaretDownIcon aria-hidden="true" />
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="modulos" className={styles.section} aria-labelledby="site-modulos">
          <div className={styles.sectionHead}>
            <h2 id="site-modulos" className={styles.display} data-reveal="">
              {modulesIntro.title}
            </h2>
            <p className={styles.lead} data-reveal="">
              {modulesIntro.text}
            </p>
          </div>
          <ul className={styles.modules}>
            {modules.map((item) => (
              <li key={item.name} className={styles.module} data-from={item.tones[0]} data-to={item.tones[1]} data-reveal="">
                <span className={styles.moduleArt} aria-hidden="true">
                  <span className={styles.moduleChip}>
                    <ModuleGlyph icon={item.icon} />
                  </span>
                </span>
                <span className={styles.moduleName}>{item.name}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="canais" className={styles.section} aria-labelledby="site-canais">
          <div className={styles.sectionHead}>
            <h2 id="site-canais" className={styles.display} data-reveal="">
              {channels.title}
            </h2>
            <p className={styles.lead} data-reveal="">
              {channels.text}
            </p>
          </div>
          <ul className={styles.channels}>
            {channels.cards.map((card) => (
              <li key={card.name} className={styles.channel} data-tone={card.tone} data-reveal="">
                <p className={styles.channelTop}>
                  <span className={styles.channelGlyph} aria-hidden="true">
                    <ChannelGlyph icon={card.icon} />
                  </span>
                  <span className={styles.channelBadge}>{ui.available}</span>
                </p>
                <h3>{card.name}</h3>
                <p>{card.detail}</p>
                <a href={siteLinks.signup}>
                  {card.action} <ArrowUpRightIcon aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.closing} aria-labelledby="site-comecar">
          <Mosaic count={192} />
          <span className={styles.closingVeil} aria-hidden="true" />
          <div className={styles.closingCopy} data-reveal="">
            <h2 id="site-comecar">{closing.title}</h2>
            <p>{closing.text}</p>
            <div className={styles.actions}>
              <Button href={siteLinks.signup} radius="full">
                {ui.start}
              </Button>
              <Button href={siteLinks.contact} radius="full" variant="outline">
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
