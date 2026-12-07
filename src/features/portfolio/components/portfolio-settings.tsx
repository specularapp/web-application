"use client";

import { ArrowSquareOutIcon, BriefcaseIcon, CheckIcon, CopySimpleIcon, GlobeHemisphereWestIcon, GlobeIcon, PlusIcon } from "@/components/ui/icon";
import { useMemo, useRef, useState } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { Tooltip } from "@/components/ui/tooltip";
import type { AiUsage } from "@/features/ai/summary";
import { setProjectPublicAction } from "@/features/projects/actions";
import { ProjectMark } from "@/features/projects/components/project-mark";
import { projectStatuses } from "@/features/projects/labels";
/* O alto da página e a linha do endereço são os da página de Domínio, para as duas telas do portfólio lerem igual. */
import hero from "@/features/settings/components/domain-settings.module.css";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { callAction } from "@/lib/action";
import { slugify } from "@/lib/utils/slug";
import type { PortfolioPick, PortfolioSettings as PortfolioData } from "../service";
import styles from "./portfolio-settings.module.css";

const clientOf = (project: PortfolioPick) => (project.client ? (project.client.company ?? project.client.name) : "Projeto independente");

/**
 * O portfólio, do lado de dentro (2026-09-17; refeito em 2026-12-06, a pedido: "melhore a parte da url, tire o badge
 * de vitrine, deixe os projetos como tabela e coloque um search dinâmico"). No alto, como na página de Domínio, o nome e
 * o endereço público com o copiar; no topo fixo, usar um domínio próprio e ver a vitrine. Embaixo, a busca da casa, que
 * filtra enquanto se digita, e a tabela dos projetos com o interruptor de vitrine em cada um: ligar aqui é a mesma
 * coisa que o "Projeto público" da ficha, só que para todos de uma vez.
 */
export function PortfolioSettings({ publicUrl, shown: initialShown, projects: initial, ai }: PortfolioData & { ai: AiUsage }) {
  const { toast } = useToast();
  const [projects, setProjects] = useState(initial);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | null>(null);
  const shown = projects.filter((project) => project.isPublic).length;

  const visible = useMemo(() => {
    const term = slugify(query.trim(), 80);
    if (!term) return projects;
    return projects.filter((project) => slugify(`${project.name} ${clientOf(project)} ${project.description}`, 600).includes(term));
  }, [projects, query]);

  const toggle = async (id: string, isPublic: boolean) => {
    const previous = projects;
    setProjects((current) => current.map((project) => (project.id === id ? { ...project, isPublic } : project)));
    const result = await callAction(setProjectPublicAction({ id, isPublic }));
    if (!result.ok) {
      setProjects(previous);
      toast({ title: "Não deu para mudar", description: result.error, tone: "danger" });
    }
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
      header: "Na vitrine",
      align: "end",
      width: "7.5rem",
      sortable: true,
      sortValue: (project) => (project.isPublic ? 1 : 0),
      cell: (project) => (
        <Switch size="sm" checked={project.isPublic} aria-label={`${project.isPublic ? "Tirar" : "Colocar"} ${project.name} na vitrine`} onChange={(event) => void toggle(project.id, event.target.checked)} />
      ),
    },
  ];

  const address = publicUrl.replace(/^https?:\/\//, "");

  return (
    <SettingsPage ai={ai}>
      <header className={hero.hero}>
        <div className={hero.heroCopy}>
          <div className={hero.heroTitle}>
            <Text as="h2" variant="title2" weight="semibold">
              Portfólio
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
          <EmptyState icon={BriefcaseIcon} title="Nenhum projeto ainda" description="A vitrine mostra os projetos que você liga aqui. Crie o primeiro para começar.">
            <Button size="sm" radius="md" iconStart={<PlusIcon />} href="/projetos/novo">
              Criar projeto
            </Button>
          </EmptyState>
        </div>
      ) : (
        <>
          <PageToolbar search={{ value: query, onChange: setQuery, placeholder: "Buscar por projeto, cliente ou descrição", label: "Buscar nos projetos do portfólio" }} />
          <DataTable
            label="Projetos do portfólio"
            rows={visible}
            rowKey={(project) => project.id}
            columns={columns}
            empty={
              <Text variant="footnote" tone="secondary">
                Nenhum projeto com esse nome.
              </Text>
            }
          />
          {initialShown !== shown && (
            <Text variant="caption1" tone="secondary">
              A vitrine já mudou. O que está ligado aqui é o que quem abrir o link vê agora.
            </Text>
          )}
        </>
      )}
    </SettingsPage>
  );
}
