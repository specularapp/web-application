import type { Route } from "next";
import Link from "next/link";
import { ArrowUpRightIcon } from "@/components/ui/icon";
import type { CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { StoredImage } from "@/components/ui/stored-image";
import { ToolTile } from "@/features/projects/components/tool-tile";
import { budgetLabel, projectStatuses, projectTools, shortDate } from "@/features/projects/labels";
import { projectArtworkUrl } from "@/features/projects/list-options";
import { siteConfig } from "@/lib/metadata";
import { siteLabel } from "@/lib/utils/site";
import type { PublicProject } from "../public";
import { PortfolioCard } from "./portfolio-public";
import styles from "./portfolio-project.module.css";

const external = { target: "_blank", rel: "noreferrer" } as const;

const accent = { background: "var(--color-accent)", foreground: "var(--color-on-accent)", border: "transparent" } as const;

/**
 * A página de um projeto da vitrine (2026-12-06, a pedido), no desenho da página de site da galeria da Framer em tema
 * claro: o nome, a pessoa e o botão do site no alto; a capa grande; e embaixo duas colunas, à esquerda o "Sobre" e os
 * outros projetos do portfólio, à direita o cartão da pessoa com os dados do projeto (a equipe em que foi feito entre
 * eles) e os cartões de etiquetas e ferramentas. A pessoa leva de volta ao portfólio.
 */
export function PortfolioProject({ owner: person, project, related, basePath }: PublicProject & { basePath: string }) {
  const home = (basePath || "/") as Route;
  const hue = { "--project-hue": `var(--sys-${project.hue})` } as CSSProperties;
  const budget = project.budgetMin != null || project.budgetMax != null ? { min: project.budgetMin ?? project.budgetMax ?? 0, max: project.budgetMax ?? project.budgetMin ?? 0 } : null;
  const client = project.client ?? null;
  /* O nome da conta de quem é dono do portfólio, como na vitrine (a pedido, 2026-12-06). */
  const owner = person.name || `@${person.slug}`;
  const site = person.links.find((link) => link.label.trim().toLowerCase() === "site")?.url ?? null;

  const facts = [
    project.team && { label: "Equipe", value: project.team.name },
    client && { label: "Cliente", value: client.company ?? client.name },
    { label: "Início", value: shortDate(project.startedAt) },
    project.dueAt && { label: "Entrega", value: shortDate(project.dueAt) },
    budget && { label: "Valor", value: budgetLabel(budget) },
    { label: "Situação", value: projectStatuses[project.status].label },
  ].filter((fact): fact is { label: string; value: string } => Boolean(fact));

  return (
    <main className={styles.root}>
      <header className={styles.head}>
        <div className={styles.headText}>
          <h1 className={styles.title}>{project.name}</h1>
          <p className={styles.byline}>
            <Link href={home} className={styles.bylineLink}>
              {owner}
            </Link>
          </p>
        </div>
        {project.url && (
          <span className={styles.control}>
            <Button size="sm" radius="md" {...accent} href={project.url} {...external}>
              Visitar site
            </Button>
          </span>
        )}
      </header>

      <div className={styles.media} style={hue}>
        {project.coverUrl ? (
          <StoredImage src={project.coverUrl} alt={`Capa de ${project.name}`} fill sizes="(min-width: 80rem) 75rem, 100vw" quality={90} className={styles.mediaImage} priority />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- a arte gerada é um SVG servido pela casa, que o next/image não otimiza
          <img src={projectArtworkUrl({ id: project.id, hue: project.hue })} alt="" width={224} height={224} decoding="async" className={styles.art} />
        )}
      </div>

      <div className={styles.body}>
        <div className={styles.content}>
          <section className={styles.about} aria-labelledby="projeto-sobre">
            <h2 id="projeto-sobre" className={styles.aboutTitle}>
              Sobre {project.name}
            </h2>
            {project.description && <p className={styles.aboutText}>{project.description}</p>}
          </section>

          {related.length > 0 && (
            <section className={styles.related} aria-labelledby="projeto-outros">
              <h2 id="projeto-outros" className={styles.sectionTitle}>
                Outros projetos
              </h2>
              <ul className={styles.relatedGrid}>
                {related.map((item) => (
                  <PortfolioCard key={item.id} project={item} owner={owner} href={`${basePath}/${item.id}`} cta={false} />
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className={styles.side} aria-label="Detalhes do projeto">
          <section className={styles.card}>
            <Link href={home} className={styles.creator}>
              <span className={styles.creatorAvatar}>
                {person.avatarUrl ? (
                  <StoredImage src={person.avatarUrl} alt="" fill sizes="2.125rem" quality={90} className={styles.creatorImage} />
                ) : (
                  <span aria-hidden="true">{owner.trim().charAt(0).toUpperCase()}</span>
                )}
              </span>
              <span className={styles.creatorText}>
                <span className={styles.creatorName}>{owner}</span>
                <span className={styles.creatorHandle}>{site ? siteLabel(site) : `@${person.slug}`}</span>
              </span>
            </Link>

            <dl className={styles.facts}>
              {facts.map((fact) => (
                <div key={fact.label} className={styles.fact}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>

            <span className={styles.control}>
              <Button size="sm" radius="md" fullWidth {...accent} href={home}>
                Ver todos os projetos
              </Button>
            </span>
          </section>

          {project.tags.length > 0 && (
            <section className={styles.card} data-inline="">
              <h2 className={styles.cardTitle}>Etiquetas</h2>
              <ul className={styles.chips}>
                {project.tags.map((tag) => (
                  <li key={tag} className={styles.chip}>
                    {tag}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {project.tools.length > 0 && (
            <section className={styles.card} data-inline="">
              <h2 className={styles.cardTitle}>Ferramentas</h2>
              <ul className={styles.chips}>
                {project.tools.map((tool) => (
                  <li key={tool} className={styles.chip}>
                    <ToolTile tool={tool} className={styles.chipTool} />
                    {projectTools[tool]}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {project.url && (
            <a href={project.url} className={styles.siteLink} {...external}>
              {siteLabel(project.url)}
              <ArrowUpRightIcon aria-hidden="true" />
            </a>
          )}
        </aside>
      </div>

      <footer className={styles.foot}>
        <p>
          Portfólio publicado com{" "}
          <a href={siteConfig.url} className={styles.brand} {...external}>
            {siteConfig.name}
          </a>
        </p>
      </footer>
    </main>
  );
}
