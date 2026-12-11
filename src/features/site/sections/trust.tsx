import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { ArrowUpRightIcon, CheckIcon, InstagramLogoIcon, LinkIcon, LockSimpleIcon, ShieldCheckIcon, WhatsappLogoIcon } from "@/components/ui/icon";
import type { SiteLocale } from "../locales";
import { trustCopy } from "./trust.copy";
import styles from "./trust.module.css";

type Art = (typeof trustCopy)[SiteLocale]["art"];

/* Os nomes das telas de exemplo, iguais em qualquer idioma. */
const TEAMS = [
  { name: "Estúdio Lume", tone: "lilac", people: ["Camila Reis", "Maya Torres", "Sam Lopes"] },
  { name: "Agência Farol", tone: "green", people: ["Bia Nunes", "Rafa Lima", "Davi Rocha"] },
] as const;
const MEMBERS = TEAMS[0].people;
const CODE = ["4", "0", "7", "1", "2", "9"];
const ADDRESS = "/orcamento/9f2c41d8a05e…b7e0";
const DOTS = Array.from({ length: 10 }, (_, index) => index);

const Face = ({ name }: { name: string }) => <Avatar name={name} size="xs" className={styles.face} />;

/* Uma equipe: o nome, três áreas com a linha do que há dentro e quem faz parte. */
function Team({ team, rows }: { team: (typeof TEAMS)[number]; rows: string[] }) {
  return (
    <div className={styles.team} data-tone={team.tone}>
      <p className={styles.teamHead}>
        <i className={styles.teamMark} />
        {team.name}
      </p>
      {rows.map((row) => (
        <p key={row} className={styles.teamRow}>
          {row}
          <i className={styles.bar} />
        </p>
      ))}
      <p className={styles.faces}>
        {team.people.map((name) => (
          <Face key={name} name={name} />
        ))}
      </p>
    </div>
  );
}

/* Duas equipes lado a lado e o fio entre elas. O ponto que sai de cada uma bate no fio e volta: nada atravessa. */
function TeamsArt({ art }: { art: Art }) {
  return (
    <div className={styles.teams} aria-hidden="true">
      <Team team={TEAMS[0]} rows={art.rows} />
      <span className={styles.wall}>
        <i className={styles.probe} data-from="start" />
        <i className={styles.probe} data-from="end" />
        <span className={styles.wallLock}>
          <LockSimpleIcon weight="fill" />
        </span>
      </span>
      <Team team={TEAMS[1]} rows={art.rows} />
    </div>
  );
}

/* As três pessoas e o papel de cada uma. O destaque passa de um papel para o outro. */
function RolesArt({ art }: { art: Art }) {
  return (
    <div className={styles.roles} aria-hidden="true">
      {MEMBERS.map((name, index) => (
        <p key={name} className={styles.role}>
          <Face name={name} />
          <span className={styles.roleName}>{name}</span>
          <span className={styles.roleBadge}>{art.roles[index]}</span>
        </p>
      ))}
    </div>
  );
}

/* O código de seis dígitos entrando casa por casa, e a confirmação no fim. */
function CodeArt({ art }: { art: Art }) {
  return (
    <div className={styles.code} aria-hidden="true">
      <p className={styles.codeLabel}>
        <ShieldCheckIcon weight="fill" />
        {art.code}
      </p>
      <p className={styles.digits}>
        {CODE.map((digit, index) => (
          <span key={index} className={styles.digit}>
            <b>{digit}</b>
          </span>
        ))}
      </p>
      <p className={styles.codeDone}>
        <CheckIcon weight="bold" />
        {art.verified}
      </p>
    </div>
  );
}

/* O link de um documento: o endereço longo e o estado dele. O desenho já mostrou o link sendo revogado, e isso
   saiu: o sistema ainda não tem um botão de revogar, então o site não promete. */
function LinkArt({ art }: { art: Art }) {
  return (
    <div className={styles.link} aria-hidden="true">
      <p className={styles.address}>
        <LinkIcon />
        <span className={styles.addressText}>
          {ADDRESS}
        </span>
      </p>
      <p className={styles.linkState}>
        <span className={styles.stateOn}>{art.active}</span>
      </p>
    </div>
  );
}

/* Os tokens dos dois canais, que nunca aparecem, e o cadeado que fecha por cima deles. */
function SecretsArt({ art }: { art: Art }) {
  return (
    <div className={styles.secrets} aria-hidden="true">
      <span className={styles.lock}>
        <i className={styles.shackle} />
        <i className={styles.lockBody} />
      </span>
      <div className={styles.secretRows}>
        {[WhatsappLogoIcon, InstagramLogoIcon].map((ChannelIcon, index) => (
          <p key={index} className={styles.secret}>
            <ChannelIcon weight="fill" />
            <span className={styles.dots}>
              {DOTS.map((dot) => (
                <i key={dot} />
              ))}
            </span>
          </p>
        ))}
        <p className={styles.secretNote}>{art.encrypted}</p>
      </div>
    </div>
  );
}

/**
 * "Seus dados, do seu jeito": o que o Specular faz de verdade por segurança e privacidade, e nada além disso (o
 * lastro de cada frase está em `trust.copy.ts`). Cinco cartões sóbrios, cada um com um desenho pequeno em HTML e
 * CSS que se move sozinho, e um cartão largo no fim com o pedido de exclusão e os três documentos legais. Os
 * desenhos são enfeite e ficam fora da árvore de acessibilidade: o título e a frase do cartão já dizem tudo. O
 * movimento é CSS puro, só para quem aceita movimento; parado, cada desenho fica no estado final.
 */
export function TrustSection({ locale }: { locale: SiteLocale }) {
  const { title, text, cards, deletion, legal, extras, art } = trustCopy[locale];

  return (
    <section id="seguranca" className={styles.root} aria-labelledby="site-seguranca">
      <div className={styles.head}>
        <h2 id="site-seguranca" className={styles.title} data-reveal="">
          {title}
        </h2>
        <p className={styles.lead} data-reveal="">
          {text}
        </p>
      </div>

      <div className={styles.grid}>
        <article className={styles.card} data-area="teams" data-reveal="">
          <TeamsArt art={art} />
          <h3>{cards.teams.title}</h3>
          <p>{cards.teams.text}</p>
        </article>
        <article className={styles.card} data-area="roles" data-reveal="">
          <RolesArt art={art} />
          <h3>{cards.roles.title}</h3>
          <p>{cards.roles.text}</p>
        </article>
        <article className={styles.card} data-area="mfa" data-reveal="">
          <CodeArt art={art} />
          <h3>{cards.mfa.title}</h3>
          <p>{cards.mfa.text}</p>
        </article>
        <article className={styles.card} data-area="links" data-reveal="">
          <LinkArt art={art} />
          <h3>{cards.links.title}</h3>
          <p>{cards.links.text}</p>
        </article>
        <article className={styles.card} data-area="secrets" data-reveal="">
          <SecretsArt art={art} />
          <h3>{cards.secrets.title}</h3>
          <p>{cards.secrets.text}</p>
        </article>

        <article className={styles.card} data-area="deletion" data-reveal="">
          <div className={styles.steps} aria-hidden="true">
            {deletion.steps.map((step) => (
              <p key={step.name} className={styles.step}>
                <span className={styles.stepDot}>
                  <CheckIcon weight="bold" />
                </span>
                <strong>{step.name}</strong>
                <span>{step.note}</span>
              </p>
            ))}
          </div>
          <div className={styles.deletionCopy}>
            <h3>{deletion.title}</h3>
            <p>{deletion.text}</p>
            <nav className={styles.legal} aria-label={legal.label}>
              <Link href="/privacidade">
                {legal.privacy} <ArrowUpRightIcon aria-hidden="true" />
              </Link>
              <Link href="/termos">
                {legal.terms} <ArrowUpRightIcon aria-hidden="true" />
              </Link>
              <Link href="/exclusao-de-dados">
                {legal.deletion} <ArrowUpRightIcon aria-hidden="true" />
              </Link>
            </nav>
          </div>
        </article>
      </div>

      <div className={styles.extras} data-reveal="">
        <h3>{extras.title}</h3>
        <ul>
          {extras.items.map((item) => (
            <li key={item}>
              <CheckIcon weight="bold" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
