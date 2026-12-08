"use client";

import { ArrowSquareOutIcon, CaretLeftIcon, CaretRightIcon, CopySimpleIcon, DesktopIcon, DeviceMobileIcon, PencilSimpleIcon, UsersThreeIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { Topbar } from "@/components/layout/topbar";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BuilderDock, BuilderDockGroup, BuilderDockNote, BuilderHint, BuilderProps, BuilderRow, BuilderSection, BuilderSidebar, BuilderStage, BuilderWorkspace } from "@/components/ui/builder";
import { Button } from "@/components/ui/button";
import { BrowserFrame, PhoneAddress, PhoneFrame } from "@/components/ui/device-frame";
import { IconButton } from "@/components/ui/icon-button";
import { Tooltip } from "@/components/ui/tooltip";
import type { AiUsage } from "@/features/ai/summary";
import { ProjectMark } from "@/features/projects/components/project-mark";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { initialDraft } from "../draft";
import { formStatusLabels } from "../labels";
import { intakeFormAddress, intakeFormUrl } from "../share";
import type { IntakeForm, IntakeFormStatus } from "../summary";
import { FormCanvas, type FormOrganization, type FormView } from "./form-builder-canvas";
import styles from "./form-builder.module.css";

const statusTone: Record<IntakeFormStatus, "neutral" | "success" | "warning"> = { draft: "neutral", published: "success", closed: "warning" };

const day = (iso: string) => format(parseISO(iso), "d 'de' MMMM 'de' yyyy", { locale: ptBR });

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;

// A visualização de um formulário, no mesmo desenho do construtor: os fatos dele no painel (situação, projeto,
// cliente, validade, link e respostas) e, no palco, o formulário dentro do aparelho, do jeito que o cliente vê,
// com as páginas navegáveis. Editar, copiar o link e as respostas ficam no topo padrão.
export function FormViewScreen({ form, organization, ai }: { form: IntakeForm; organization: FormOrganization; ai: AiUsage }) {
  const router = useRouter();
  const { toast } = useToast();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [view, setView] = useState<FormView>(0);
  const draft = useMemo(() => initialDraft(form, []), [form]);
  const published = form.status === "published";
  const [now] = useState(() => Date.now());
  const expired = parseISO(form.expiresAt).getTime() < now;
  const url = intakeFormUrl(form.shareToken);
  const page = view === "success" ? draft.pageCount - 1 : Math.min(view, draft.pageCount - 1);
  const editHref = `/formularios/${form.id}/editar` as Route;
  const responsesHref = `/formularios/${form.id}/respostas` as Route;

  const copy = async () => {
    await navigator.clipboard.writeText(url).catch(() => undefined);
    toast({ title: "Link copiado", description: "Pronto para enviar ao cliente.", tone: "success" });
  };

  useFloatingActionsRegistration(
    mobile
      ? {
          primary: { label: "Editar", icon: <PencilSimpleIcon weight="bold" />, onClick: () => router.push(editHref) },
          extras: [...(published ? [{ label: "Copiar link", icon: <CopySimpleIcon weight="bold" />, onClick: () => void copy() }] : []), { label: "Ver respostas", icon: <UsersThreeIcon weight="bold" />, onClick: () => router.push(responsesHref) }],
          cancel: { label: "Voltar aos formulários", onClick: () => router.push("/formularios") },
        }
      : null,
  );

  const address = intakeFormAddress();
  const canvas = <FormCanvas draft={draft} project={form.project} organization={organization} view={view} onView={setView} />;

  return (
    <div className={styles.screen} data-plain="">
      <Topbar title={form.title} ai={ai} />
      {!mobile && (
        <HeaderSlot position="action">
          {published && <HeaderAction variant="secondary" label="Copiar link" icon={CopySimpleIcon} onClick={() => void copy()} />}
          <HeaderAction variant="secondary" label="Respostas" icon={UsersThreeIcon} href={responsesHref} />
          <HeaderAction label="Editar" icon={PencilSimpleIcon} href={editHref} />
        </HeaderSlot>
      )}

      <BuilderWorkspace>
        <BuilderSidebar label="Dados do formulário">
          <BuilderProps>
            <BuilderSection title="Formulário">
              <BuilderRow label="Situação">
                <Badge tone={statusTone[form.status]} size="sm">
                  {formStatusLabels[form.status]}
                </Badge>
              </BuilderRow>
              <BuilderRow label="Referência">
                <span className={styles.fact}>
                  <span>{form.reference}</span>
                </span>
              </BuilderRow>
              <BuilderRow label="Projeto">
                <span className={styles.fact}>
                  <ProjectMark project={{ ...form.project, hue: form.project.hue as never }} size="sm" />
                  <span>{form.project.name}</span>
                </span>
              </BuilderRow>
              <BuilderRow label="Cliente">
                <span className={styles.fact}>
                  {form.client && <Avatar name={form.client.name} src={form.client.avatarUrl ?? undefined} size="xs" />}
                  <span>{form.client?.name ?? "Qualquer cliente"}</span>
                </span>
              </BuilderRow>
              <BuilderRow label="Perguntas">
                <span className={styles.fact}>
                  <span>
                    {count(form.questions.length, "pergunta", "perguntas")} em {count(draft.pageCount, "página", "páginas")}
                  </span>
                </span>
              </BuilderRow>
              <BuilderRow label="Atualizado">
                <span className={styles.fact}>
                  <span>{day(form.updatedAt)}</span>
                </span>
              </BuilderRow>
            </BuilderSection>

            <BuilderSection title="Link">
              <BuilderRow label="Válido até">
                <span className={styles.fact}>
                  <span>{day(form.expiresAt)}</span>
                  {expired && (
                    <Badge tone="warning" size="sm">
                      Vencido
                    </Badge>
                  )}
                </span>
              </BuilderRow>
              {published ? (
                <div className={styles.linkBox}>
                  <span className={styles.linkText} title={url}>
                    {url.replace(/^https?:\/\//, "")}
                  </span>
                  <div className={styles.linkActions}>
                    <Button size="sm" radius="md" variant="outline" iconStart={<CopySimpleIcon />} onClick={() => void copy()}>
                      Copiar
                    </Button>
                    <Button size="sm" radius="md" variant="outline" iconStart={<ArrowSquareOutIcon />} href={url} target="_blank" rel="noopener noreferrer">
                      Abrir
                    </Button>
                  </div>
                </div>
              ) : (
                <BuilderHint>{form.status === "closed" ? "Formulário encerrado. O link não recebe mais respostas." : "Rascunho. Publique para o link passar a funcionar."}</BuilderHint>
              )}
            </BuilderSection>

            <BuilderSection title="Respostas">
              <BuilderRow label="Recebidas">
                <span className={styles.fact}>
                  <span>{count(form.responseCount, "resposta", "respostas")}</span>
                </span>
              </BuilderRow>
              <div className={styles.linkActions}>
                <Button size="sm" radius="md" variant="outline" iconStart={<UsersThreeIcon />} href={responsesHref}>
                  Ver respostas
                </Button>
              </div>
            </BuilderSection>
          </BuilderProps>
        </BuilderSidebar>

        <BuilderStage
          label="O formulário como o cliente vê"
          device={mobile ? "bare" : device}
          dock={
            <BuilderDock label="Visualização do formulário">
              {!mobile && (
                <BuilderDockGroup>
                  <Tooltip content="Computador">
                    <IconButton label="Ver no computador" variant={device === "desktop" ? "secondary" : "ghost"} size="sm" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}>
                      <DesktopIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content="Celular">
                    <IconButton label="Ver no celular" variant={device === "mobile" ? "secondary" : "ghost"} size="sm" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")}>
                      <DeviceMobileIcon />
                    </IconButton>
                  </Tooltip>
                </BuilderDockGroup>
              )}
              <BuilderDockGroup>
                <IconButton label="Página anterior" variant="ghost" size="sm" disabled={view !== "success" && page === 0} onClick={() => setView(view === "success" ? draft.pageCount - 1 : page - 1)}>
                  <CaretLeftIcon />
                </IconButton>
                <BuilderDockNote>{view === "success" ? "Depois do envio" : `Página ${page + 1} de ${draft.pageCount}`}</BuilderDockNote>
                <IconButton label="Próxima página" variant="ghost" size="sm" disabled={view === "success"} onClick={() => setView(page === draft.pageCount - 1 ? "success" : page + 1)}>
                  <CaretRightIcon />
                </IconButton>
              </BuilderDockGroup>
            </BuilderDock>
          }
        >
          {mobile ? canvas : device === "desktop" ? <BrowserFrame address={address}>{canvas}</BrowserFrame> : <PhoneFrame bar={<PhoneAddress address={address} />}>{canvas}</PhoneFrame>}
        </BuilderStage>
      </BuilderWorkspace>
    </div>
  );
}
