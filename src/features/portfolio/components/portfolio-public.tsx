"use client";

import { ArrowUpRightIcon, CopySimpleIcon, DotsThreeIcon, GlobeSimpleIcon } from "@/components/ui/icon";
import type { Route } from "next";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { Listbox } from "@/components/ui/listbox";
import { BrandIcon } from "@/components/ui/brand-icon";
import { StoredImage } from "@/components/ui/stored-image";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { industryLabels } from "@/features/onboarding/labels";
import type { OrganizationIndustry } from "@/features/organizations/schemas";
import { budgetLabel } from "@/features/projects/labels";
import { projectArtworkUrl } from "@/features/projects/list-options";
import { networkOf } from "@/features/settings/links";
import { siteConfig } from "@/lib/metadata";
import { siteLabel } from "@/lib/utils/site";
import type { Portfolio, PortfolioProject } from "../service";
import styles from "./portfolio-public.module.css";

const external = { target: "_blank", rel: "noreferrer" } as const;

/** A apresentação da equipe, no lugar da bio do perfil de referência: sai do ramo dela. */
const pitches: Record<OrganizationIndustry, string> = {
  web_development: "Desenvolvimento web sob medida, de sites institucionais a sistemas completos.",
  mobile_development: "Apps para iOS e Android pensados para quem usa, do protótipo à loja.",
  product_design: "Design de produto e experiência digital, da pesquisa à interface pronta.",
  brand_design: "Design de marca e identidade visual para negócios que querem ser lembrados.",
  design_and_development: "Design e código de produtos digitais, do primeiro rascunho ao site no ar.",
  other: "Projetos digitais feitos sob medida, com cuidado em cada detalhe.",
};

const isIndustry = (value: string | null): value is OrganizationIndustry => value !== null && value in pitches;

/** As duas etiquetas mais usadas nos projetos, para a apresentação dizer o que a equipe mais entrega. */
function topTags(projects: readonly PortfolioProject[]) {
  const count = new Map<string, number>();
  for (const project of projects) for (const tag of project.tags) count.set(tag, (count.get(tag) ?? 0) + 1);
  return [...count.entries()].toSorted((a, b) => b[1] - a[1]).slice(0, 2).map(([tag]) => tag.toLocaleLowerCase("pt-BR"));
}

function pitchOf(industry: string | null, projects: readonly PortfolioProject[]) {
  const base = pitches[isIndustry(industry) ? industry : "other"];
  const tags = topTags(projects);
  if (tags.length === 0) return base;
  return `${base} Mais entregues: ${tags.join(" e ")}.`;
}

/** O menor valor entre os projetos, para a linha de dados dizer "A partir de", como o "From" da referência. */
function startingPrice(projects: readonly PortfolioProject[]) {
  const values = projects.map((project) => project.budgetMin ?? project.budgetMax).filter((value): value is number => typeof value === "number" && value > 0);
  if (values.length === 0) return null;
  const min = Math.min(...values);
  return `A partir de ${budgetLabel({ min, max: min })}`;
}

type Sort = "recent" | "oldest" | "name";

const sortOptions: { value: Sort; label: string }[] = [
  { value: "recent", label: "Mais recentes" },
  { value: "oldest", label: "Mais antigos" },
  { value: "name", label: "Nome" },
];

function sortProjects(projects: readonly PortfolioProject[], sort: Sort) {
  if (sort === "name") return projects.toSorted((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const direction = sort === "recent" ? -1 : 1;
  return projects.toSorted((a, b) => direction * a.startedAt.localeCompare(b.startedAt));
}

/**
 * A vitrine pública (2026-09-17; refeita em 2026-12-06 sobre o perfil de criador da Framer, a pedido, em tema claro).
 * No alto, de ponta a ponta, a faixa da equipe e, logo abaixo dela, a logo que sobe sobre a faixa, os links à
 * direita, o nome, a apresentação, a linha de dados e a chamada. Embaixo, as abas por etiqueta, a ordem e a grade de
 * projetos em capa 4 por 3 com o nome e o botão de abrir. Quem chega por aqui não tem conta, e a página não pede.
 */
export function PortfolioPublic({ team, projects, basePath }: Portfolio & { basePath: string }) {
  const { toast } = useToast();
  const tags = [...new Set(projects.flatMap((project) => project.tags))];
  const [tag, setTag] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("recent");
  const shown = sortProjects(tag ? projects.filter((project) => project.tags.includes(tag)) : projects, sort);

  /* O que a conta do dono diz vem primeiro (2026-12-06, a pedido: "coloque as infos de acordo com a conta"): o nome,
     o título, o sobre, a cidade, o site e as redes; o que faltar na conta segue com o da equipe. */
  const person = team.person ?? null;
  const name = person?.name || team.name;
  const site = person?.links.find((link) => link.label.trim().toLowerCase() === "site")?.url ?? team.website;
  const socials = (person?.links ?? []).filter((link) => link.url !== site);
  const area = isIndustry(team.industry) && team.industry !== "other" ? industryLabels[team.industry] : null;
  const price = startingPrice(projects);
  const meta = [
    person?.location || area,
    `${projects.length} ${projects.length === 1 ? "projeto" : "projetos"}`,
    price,
  ].filter((item): item is string => item !== null);

  const copy = async () => {
    const link = window.location.href;
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: "Link copiado", description: link, tone: "success", feedback: false });
    } catch {
      toast({ title: "Não deu para copiar", description: link, tone: "warning" });
    }
  };

  const menu: DropdownSection[] = [
    {
      id: "actions",
      items: [
        { id: "copy", label: "Copiar o link do portfólio", icon: CopySimpleIcon, onSelect: () => void copy() },
        ...(site ? [{ id: "site", label: "Visitar o site", icon: ArrowUpRightIcon, href: site as `http${string}` }] : []),
      ],
    },
  ];

  return (
    <main className={styles.root}>
      <header className={styles.hero}>
        <div className={styles.cover}>
          {team.bannerUrl && <StoredImage src={team.bannerUrl} alt="" fill sizes="100vw" quality={90} className={styles.coverImage} priority />}
        </div>

        <div className={styles.band}>
          <div className={styles.bandInner}>
            <div className={styles.avatarRow}>
              <span className={styles.avatarSlot}>
                <span className={styles.avatar}>
                  {team.logoUrl ? (
                    <StoredImage src={team.logoUrl} alt="" fill sizes="5rem" quality={90} className={styles.avatarImage} priority />
                  ) : (
                    <span aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
                  )}
                </span>
              </span>

              <div className={styles.actions}>
                {(site || socials.length > 0) && (
                  <ul className={styles.socials} aria-label="Links">
                    {socials.map((link) => {
                      const network = networkOf(link.url);
                      return (
                        <li key={link.url}>
                          <a href={link.url} className={styles.social} aria-label={`${link.label || network.label} de ${name}`} {...external}>
                            {network.logo ? <BrandIcon name={network.logo} color={!network.mono} className={styles.socialLogo} /> : <GlobeSimpleIcon aria-hidden="true" />}
                          </a>
                        </li>
                      );
                    })}
                    {site && (
                      <li>
                        <a href={site} className={styles.social} aria-label={`Site de ${name}`} {...external}>
                          <GlobeSimpleIcon aria-hidden="true" />
                        </a>
                      </li>
                    )}
                  </ul>
                )}
                <DropdownMenu label={`Ações de ${name}`} triggerLabel="Mais ações" icon={<DotsThreeIcon weight="bold" />} size="sm" searchable={false} sections={menu} />
              </div>
            </div>

            <div className={styles.info}>
              <div className={styles.identity}>
                <h1 className={styles.name}>{name}</h1>
                {person?.headline && <p className={styles.headline}>{person.headline}</p>}
                <p className={styles.pitch}>{person?.bio || pitchOf(team.industry, projects)}</p>
              </div>

              <ul className={styles.meta}>
                {meta.map((item) => (
                  <li key={item} className={styles.metaItem}>
                    {item}
                  </li>
                ))}
                {site && (
                  <li className={styles.metaItem}>
                    <a href={site} className={styles.metaLink} {...external}>
                      {siteLabel(site)}
                    </a>
                  </li>
                )}
              </ul>

              <div className={styles.cta}>
                {site ? (
                  <Button variant="secondary" size="sm" radius="md" border="transparent" href={site} {...external}>
                    Visitar site
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" radius="md" border="transparent" onClick={() => void copy()}>
                    Copiar link
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className={styles.work} aria-labelledby="vitrine-projetos">
        <VisuallyHidden as="h2" id="vitrine-projetos">
          Projetos de {name}
        </VisuallyHidden>

        <div className={styles.toolbar}>
          <div className={styles.tabs} role="group" aria-label="Filtrar por etiqueta">
            <button type="button" className={styles.tab} aria-pressed={tag === null} onClick={() => setTag(null)}>
              Projetos
            </button>
            {tags.map((item) => (
              <button key={item} type="button" className={styles.tab} aria-pressed={tag === item} onClick={() => setTag(tag === item ? null : item)}>
                {item}
              </button>
            ))}
          </div>
          {projects.length > 1 && (
            <span className={styles.sort}>
              <Listbox label="Ordenar projetos" options={sortOptions} value={sort} onChange={setSort} placement="auto" />
            </span>
          )}
        </div>

        {projects.length === 0 ? (
          <p className={styles.empty}>Os projetos desta equipe ainda não foram publicados.</p>
        ) : (
          <ul className={styles.grid} aria-label={`Projetos de ${name}`}>
            {shown.map((project) => (
              <PortfolioCard key={project.id} project={project} owner={name} href={`${basePath}/${project.id}`} />
            ))}
          </ul>
        )}
      </section>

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

/**
 * Um projeto na vitrine, no desenho do cartão da referência: a capa em 4 por 3 com o canto largo, e embaixo o nome,
 * a linha apagada (o cliente; sem cliente, a equipe ou a primeira etiqueta) e o botão de abrir. O cartão leva à
 * página do projeto (`href`); "Abrir" vai ao site no ar e, sem site, também à página. Sem página (o currículo), o
 * cartão abre o site, e sem os dois ele é só vitrine.
 */
export function PortfolioCard({ project, owner, href, cta = true }: { project: PortfolioProject; owner?: string; href?: string; cta?: boolean }) {
  const hue = { "--project-hue": `var(--sys-${project.hue})` } as CSSProperties;
  const client = project.client ?? null;
  const subline = client ? (client.company ?? client.name) : (owner ?? project.tags[0] ?? (project.url ? siteLabel(project.url) : null));
  const open = project.url ?? href ?? null;

  return (
    <li className={styles.tile} data-static={href || project.url ? undefined : ""}>
      {href ? (
        <Link href={href as Route} className={styles.tileLink}>
          <VisuallyHidden>{project.name}</VisuallyHidden>
        </Link>
      ) : (
        project.url && (
          <a href={project.url} className={styles.tileLink} {...external}>
            <VisuallyHidden>{project.name}</VisuallyHidden>
          </a>
        )
      )}

      <div className={styles.thumb} style={hue}>
        {project.coverUrl ? (
          <StoredImage src={project.coverUrl} alt="" fill sizes="(min-width: 80rem) 18rem, (min-width: 50rem) 25vw, 50vw" quality={90} className={styles.thumbImage} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- a arte gerada é um SVG servido pela casa, que o next/image não otimiza
          <img src={projectArtworkUrl({ id: project.id, hue: project.hue })} alt="" width={112} height={112} loading="lazy" decoding="async" className={styles.art} />
        )}
      </div>

      <div className={styles.tileFoot}>
        <div className={styles.tileInfo}>
          <h3 className={styles.tileName}>{project.name}</h3>
          {subline && <p className={styles.tileSub}>{subline}</p>}
        </div>
        {cta && open && (
          <span className={styles.tileCta}>
            <Button
              variant="secondary"
              size="sm"
              radius="md"
              border="transparent"
              href={open}
              aria-label={project.url ? `Abrir o site de ${project.name}` : `Abrir ${project.name}`}
              {...(project.url ? external : {})}
            >
              Abrir
            </Button>
          </span>
        )}
      </div>
    </li>
  );
}
