"use client";

import { ArrowSquareOutIcon, BriefcaseIcon, CardsIcon, CheckIcon, CopySimpleIcon, GlobeHemisphereWestIcon, GlobeIcon, PencilSimpleIcon, PlusIcon, TableIcon } from "@/components/ui/icon";
import { useMemo, useRef, useState } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { NameDialog } from "@/components/ui/name-dialog";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { Tooltip } from "@/components/ui/tooltip";
import type { AiUsage } from "@/features/ai/summary";
import { ProjectMark } from "@/features/projects/components/project-mark";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { projectStatuses } from "@/features/projects/labels";
/* O alto da página e a linha do endereço são os da página de Domínio, para as duas telas do portfólio lerem igual. */
import hero from "@/features/settings/components/domain-settings.module.css";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { callAction } from "@/lib/action";
import { slugify } from "@/lib/utils/slug";
import { setPortfolioProjectAction, setPortfolioSlugAction } from "../actions";
import type { PortfolioPick, PortfolioSettings as PortfolioData } from "../service";
import styles from "./portfolio-settings.module.css";

const clientOf = (project: PortfolioPick) => (project.client ? (project.client.company ?? project.client.name) : "Projeto independente");

/**
 * O portfólio, do lado de dentro (2026-09-17; refeito em 2026-12-06; pessoal desde 2026-12-07, a pedido: "faça o
 * portfólio ser por conta pessoal e não por equipe, só puxar os projetos das equipes"). No alto, como na página de
 * Domínio, o endereço pessoal com o copiar e o trocar; no topo fixo, usar um domínio próprio e ver o portfólio.
 * Embaixo, a busca da casa e a tabela com os projetos de todas as equipes da pessoa, cada um com a equipe e o
 * interruptor: ligar põe o projeto só no portfólio de quem liga.
 */
export function PortfolioSettings({ publicUrl: initialUrl, slug: initialSlug, projects: initial, ai }: PortfolioData & { ai: AiUsage }) {
  const { toast } = useToast();
  const [projects, setProjects] = useState(initial);
  const [publicUrl, setPublicUrl] = useState(initialUrl);
  const [slug, setSlug] = useState(initialSlug);
  const [editing, setEditing] = useState(false);
  const [initialShown] = useState(() => initial.filter((project) => project.shown).length);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<"table" | "cards">("table");
  const mobile = useMediaQuery(MOBILE_QUERY);
  const asTable = view === "table" && !mobile;
  const copiedTimer = useRef<number | null>(null);
  const shown = projects.filter((project) => project.shown).length;

  const visible = useMemo(() => {
    const term = slugify(query.trim(), 80);
    if (!term) return projects;
    return projects.filter((project) => slugify(`${project.name} ${project.team} ${clientOf(project)} ${project.description}`, 600).includes(term));
  }, [projects, query]);

  const toggle = async (id: string, value: boolean) => {
    const previous = projects;
    setProjects((current) => current.map((project) => (project.id === id ? { ...project, shown: value } : project)));
    const result = await callAction(setPortfolioProjectAction({ id, shown: value }));
    if (!result.ok) {
      setProjects(previous);
      toast({ title: "Não deu para mudar", description: result.error, tone: "danger" });
    }
  };

  const rename = async (value: string) => {
    const result = await callAction(setPortfolioSlugAction({ slug: value }));
    if (!result.ok) return result.error;
    setSlug(result.slug);
    setPublicUrl(result.publicUrl);
    toast({ title: "Endereço trocado", description: "O endereço antigo deixou de abrir o seu portfólio.", tone: "success" });
    return undefined;
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 2000);
      toast({ title: "Link copiado", description: publicUrl, tone: "success", feedback: false });
    } catch {
      toast({ title: "Não deu para copiar", description: publicUrl, tone: "warning" });
    }
  };

  const columns: DataTableColumn<PortfolioPick>[] = [
    {
      id: "name",
      header: "Projeto",
      sortable: true,
      sortValue: (project) => project.name,
      cell: (project) => (
        <DataTableTitle
          title={project.name}
          caption={clientOf(project)}
          media={<ProjectMark size="sm" project={{ id: project.id, name: project.name, hue: project.hue, logoUrl: project.logoUrl, client: null }} />}
        />
      ),
    },
    {
      id: "team",
      header: "Equipe",
      sortable: true,
      hideBelow: "md",
      sortValue: (project) => project.team,
      cell: (project) => (
        <Text as="span" variant="footnote" tone="secondary">
          {project.team}
        </Text>
      ),
    },
    {
      id: "status",
      header: "Situação",
      sortable: true,
      sortValue: (project) => projectStatuses[project.status].label,
      cell: (project) => (
        <Badge tone={projectStatuses[project.status].tone} size="sm">
          {projectStatuses[project.status].label}
        </Badge>
      ),
    },
    {
      id: "description",
      header: "Descrição",
      hideBelow: "lg",
      cell: (project) =>
        project.description ? (
          <Text as="span" variant="footnote" tone="secondary" className={styles.description}>
            {project.description}
          </Text>
        ) : (
          <Text as="span" variant="footnote" tone="tertiary">
            Sem descrição
          </Text>
        ),
    },
    {
      id: "public",
      header: "No portfólio",
      align: "end",
      width: "7.5rem",
      sortable: true,
      sortValue: (project) => (project.shown ? 1 : 0),
      cell: (project) => (
        <Switch size="sm" checked={project.shown} aria-label={`${project.shown ? "Tirar" : "Colocar"} ${project.name} no seu portfólio`} onChange={(event) => void toggle(project.id, event.target.checked)} />
      ),
    },
  ];

  const address = publicUrl.replace(/^https?:\/\//, "");

  const notFound = (
    <Text variant="footnote" tone="secondary">
      Nenhum projeto com esse nome.
    </Text>
  );

  return (
    <SettingsPage ai={ai}>
      <header className={hero.hero}>
        <div className={hero.heroCopy}>
          <div className={hero.heroTitle}>
            <Text as="h2" variant="title2" weight="semibold">
              Seu portfólio
            </Text>
          </div>
          <span className={hero.house}>
            <GlobeHemisphereWestIcon aria-hidden="true" />
            <Text as="span" variant="footnote" tone="secondary">
              Endereço público
            </Text>
            <a href={publicUrl} target="_blank" rel="noreferrer" className={hero.houseLink}>
              {address}
            </a>
            <Tooltip content={copied ? "Copiado" : "Copiar o link"}>
              <IconButton label={copied ? "Link copiado" : "Copiar o link do portfólio"} variant="ghost" size="sm" onClick={() => void copy()}>
                {copied ? <CheckIcon /> : <CopySimpleIcon />}
              </IconButton>
            </Tooltip>
            <Tooltip content="Trocar o endereço">
              <IconButton label="Trocar o endereço do portfólio" variant="ghost" size="sm" onClick={() => setEditing(true)}>
                <PencilSimpleIcon />
              </IconButton>
            </Tooltip>
          </span>
        </div>
      </header>

      {/* Os botões no topo fixo, no padrão do site (2026-12-06, a pedido): "Domínio" na variante secundária da ação
          do topo, ao lado de "Ver portfólio", a principal, que abre a vitrine em outra aba. */}
      <HeaderSlot position="action">
        <HeaderAction variant="secondary" label="Domínio" icon={GlobeIcon} href="/configuracoes/dominio" />
        <HeaderAction label="Ver portfólio" full icon={ArrowSquareOutIcon} onClick={() => window.open(publicUrl, "_blank", "noopener")} />
      </HeaderSlot>

      {projects.length === 0 ? (
        <div className={hero.empty}>
          <EmptyState icon={BriefcaseIcon} title="Nenhum projeto ainda" description="Os projetos das suas equipes aparecem aqui, e o seu portfólio mostra os que você ligar. Crie o primeiro para começar.">
            <Button size="sm" radius="md" iconStart={<PlusIcon />} href="/projetos/novo">
              Criar projeto
            </Button>
          </EmptyState>
        </div>
      ) : (
        <>
          <PageToolbar
            search={{ value: query, onChange: setQuery, placeholder: "Buscar por projeto, equipe, cliente ou descrição", label: "Buscar nos projetos do portfólio" }}
            view={{ value: view, onChange: (next) => setView(next === "cards" ? "cards" : "table"), label: "Jeito de ver os projetos do portfólio", options: [{ value: "table", label: "Tabela", icon: <TableIcon /> }, { value: "cards", label: "Cartões", icon: <CardsIcon /> }] }}
          />
          {asTable ? (
            <DataTable label="Projetos do portfólio" rows={visible} rowKey={(project) => project.id} columns={columns} empty={notFound} />
          ) : visible.length === 0 ? (
            notFound
          ) : (
            <ul className={styles.grid}>
              {visible.map((project) => (
                <li key={project.id}>
                  <Card
                    as="article"
                    flush
                    heading="h3"
                    title={project.name}
                    icon={<ProjectMark size="sm" className={styles.mark} project={{ id: project.id, name: project.name, hue: project.hue, logoUrl: project.logoUrl, client: null }} />}
                    action={
                      <Switch size="sm" checked={project.shown} aria-label={`${project.shown ? "Tirar" : "Colocar"} ${project.name} no seu portfólio`} onChange={(event) => void toggle(project.id, event.target.checked)} />
                    }
                  >
                    <div className={styles.cardBody}>
                      {project.description ? (
                        <span className={styles.sentence}>{project.description}</span>
                      ) : (
                        <Text as="span" variant="footnote" tone="tertiary">
                          Sem descrição
                        </Text>
                      )}
                      <span className={styles.facts}>
                        <span>{clientOf(project)}</span>
                        <span>Equipe {project.team}</span>
                      </span>
                      <span className={styles.foot}>
                        <span className={styles.footText}>{project.shown ? "No seu portfólio" : "Fora do portfólio"}</span>
                        <Badge tone={projectStatuses[project.status].tone} size="sm">
                          {projectStatuses[project.status].label}
                        </Badge>
                      </span>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          {initialShown !== shown && (
            <Text variant="caption1" tone="secondary">
              O seu portfólio já mudou. O que está ligado aqui é o que quem abrir o link vê agora.
            </Text>
          )}
        </>
      )}

      <NameDialog
        open={editing}
        onClose={() => setEditing(false)}
        title="Endereço do portfólio"
        description={`Fica em ${publicUrl.replace(/^https?:\/\//, "").replace(/[^/]+$/, "")}seu-endereco`}
        label="Endereço"
        placeholder="seu-nome"
        initialValue={slug}
        maxLength={40}
        confirmLabel="Salvar"
        onSubmit={rename}
      />
    </SettingsPage>
  );
}
