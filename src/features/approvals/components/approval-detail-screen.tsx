"use client";

import { ArrowSquareOutIcon, CalendarBlankIcon, CheckCircleIcon, CopySimpleIcon, FolderSimpleIcon, InfoIcon, PlusIcon, XCircleIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { Topbar } from "@/components/layout/topbar";
import { useToast } from "@/components/providers/toast-provider";
import { ActivityLog } from "@/components/ui/activity-log";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { StoredImage } from "@/components/ui/stored-image";
import { Text } from "@/components/ui/text";
import type { AiUsage } from "@/features/ai/summary";
import { ProjectMark } from "@/features/projects/components/project-mark";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { approvalActivity } from "../activity";
import { approvalDecisions, approvalStatuses } from "../labels";
import { approvalUrl } from "../share";
import type { ApprovalRequest } from "../summary";
import { ApprovalVersionFields, emptyVersion, sendVersion, type VersionDraft } from "./approval-version-fields";
import styles from "./approval-page.module.css";

const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMM. 'de' yyyy", { locale: ptBR });
const shortDate = (iso: string) => format(parseISO(iso), "d MMM., HH:mm", { locale: ptBR });

/**
 * A página da aprovação (refeita em 2026-12-07, a pedido: "a página de dentro seguindo os mesmos princípios do
 * projeto"), na moldura do editor de projeto: Copiar link e Nova versão no topo da casa, e a coluna de 44rem no meio
 * com o fio de ponta a ponta entre os blocos. No alto a identidade (a marca do projeto, o que se aprova com a situação,
 * o projeto, o cliente, o código e até quando vale o link) e o contexto; embaixo as **Versões**, da mais nova para a
 * mais antiga, cada uma com o número, o nome, a data, a entrega e a decisão do cliente. A nova versão abre na janela
 * da casa, com os mesmos campos da criação.
 */
export function ApprovalDetailScreen({ approval, ai }: { approval: ApprovalRequest; ai: AiUsage }) {
  const router = useRouter();
  const { toast } = useToast();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<VersionDraft>(() => emptyVersion(approval.versions[0]?.title ?? approval.title));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = approvalStatuses[approval.status];
  const project = approval.project;

  const copy = async () => {
    if (approval.versions.length === 0) {
      toast({ title: "Envie uma versão antes", description: "O link do cliente abre quando houver algo para avaliar.", tone: "warning" });
      return;
    }
    const link = approvalUrl(approval.shareToken);
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: "Link do cliente copiado", description: "Ele vê a versão mais recente e o histórico.", tone: "success" });
    } catch {
      toast({ title: "Link do cliente", description: link, tone: "neutral" });
    }
  };

  const open = () => {
    setDraft(emptyVersion(approval.versions[0]?.title ?? approval.title));
    setError(null);
    setAdding(true);
  };

  const send = async () => {
    if (sending) return;
    setSending(true);
    setError(null);
    const result = await sendVersion(approval.id, draft);
    setSending(false);
    if (!result.ok) return setError(result.error);
    setAdding(false);
    toast({ title: `Versão ${result.number} enviada`, description: "Ela já aparece no link do cliente.", tone: "success" });
    router.refresh();
  };

  useFloatingActionsRegistration(
    mobile && !adding
      ? {
          primary: { label: "Nova versão", onClick: open },
          extras: [{ label: "Copiar link", icon: <CopySimpleIcon weight="bold" />, onClick: () => void copy() }],
          cancel: { label: "Voltar para aprovações", onClick: () => router.push("/aprovacoes") },
        }
      : null,
  );

  return (
    <div className={styles.screen}>
      <Topbar title={approval.title} ai={ai} />
      {!mobile && (
        <HeaderSlot position="action">
          <HeaderAction variant="secondary" label="Copiar link" icon={CopySimpleIcon} onClick={() => void copy()} />
          <HeaderAction label="Nova versão" icon={PlusIcon} onClick={open} />
        </HeaderSlot>
      )}

      <div className={styles.scroll}>
        <div className={styles.page}>
          <section className={styles.section} aria-label="A aprovação">
            <div className={styles.identity}>
              <ProjectMark project={{ id: project.id, name: project.name, hue: project.hue as never, logoUrl: project.logoUrl }} size="lg" />
              <div className={styles.identityCopy}>
                <div className={styles.naming}>
                  <Text as="h1" variant="title3" weight="semibold">
                    {approval.title}
                  </Text>
                  <Badge tone={status.tone} size="sm">
                    {status.label}
                  </Badge>
                </div>
                <div className={styles.facts}>
                  <Text as="span" variant="footnote" tone="inherit" className={styles.fact}>
                    <FolderSimpleIcon aria-hidden="true" />
                    {project.clientName ? `${project.name}, ${project.clientName}` : project.name}
                  </Text>
                  <Text as="span" variant="footnote" tone="inherit" className={styles.fact}>
                    <InfoIcon aria-hidden="true" />
                    {approval.reference}
                  </Text>
                  <Text as="span" variant="footnote" tone="inherit" className={styles.fact}>
                    <CalendarBlankIcon aria-hidden="true" />
                    Link até {longDate(approval.expiresAt)}
                  </Text>
                </div>
              </div>
            </div>
            {approval.description && (
              <Text variant="callout" tone="secondary">
                {approval.description}
              </Text>
            )}
          </section>

          <section className={styles.section} aria-labelledby="approval-versions">
            <div className={styles.sectionHead}>
              <Text as="h2" id="approval-versions" variant="subheadline" weight="semibold">
                Versões
              </Text>
              <Text as="span" variant="caption1" tone="tertiary" numeric>
                {approval.versions.length}
              </Text>
            </div>

            {approval.versions.length === 0 ? (
              <div className={styles.empty}>
                <Text variant="footnote" tone="secondary">
                  Nenhuma versão enviada.
                </Text>
                <Button size="sm" radius="md" iconStart={<PlusIcon />} onClick={open}>
                  Enviar a primeira versão
                </Button>
              </div>
            ) : (
              <ol className={styles.versions}>
                {approval.versions.map((version, index) => {
                  const decision = version.decision;
                  const tone = decision ? approvalStatuses[decision.type].tone : "warning";
                  return (
                    <li key={version.id} className={styles.version} data-latest={index === 0 || undefined}>
                      <span className={styles.versionNumber} aria-hidden="true">
                        V{version.number}
                      </span>
                      <div className={styles.versionBody}>
                        <div className={styles.versionHead}>
                          <span className={styles.versionTitle}>
                            <Text as="h3" variant="subheadline" weight="semibold" truncate>
                              {version.title}
                            </Text>
                            <Text as="span" variant="caption1" tone="tertiary">
                              Versão {version.number}, {shortDate(version.createdAt)}
                            </Text>
                          </span>
                          <Badge tone={tone} size="sm">
                            {decision ? approvalDecisions[decision.type] : "Aguardando"}
                          </Badge>
                        </div>

                        {version.notes && (
                          <Text variant="footnote" tone="secondary">
                            {version.notes}
                          </Text>
                        )}

                        {version.sourceType === "url" && version.previewUrl && (
                          <a href={version.previewUrl} target="_blank" rel="noreferrer" className={styles.link}>
                            <ArrowSquareOutIcon aria-hidden="true" />
                            {version.previewUrl.replace(/^https?:\/\//, "")}
                          </a>
                        )}

                        {version.assets.length > 0 && (
                          <div className={styles.thumbs}>
                            {version.assets.map((asset) => (
                              <span key={asset.id} className={styles.thumb}>
                                <StoredImage src={asset.url} alt={asset.name} fill sizes="10rem" />
                              </span>
                            ))}
                          </div>
                        )}

                        {decision && (
                          <div className={styles.decision} data-tone={tone}>
                            {decision.type === "approved" ? <CheckCircleIcon weight="fill" /> : <XCircleIcon weight="fill" />}
                            <div className={styles.decisionCopy}>
                              <Text as="span" variant="footnote" weight="semibold">
                                {decision.respondentName ? `${decision.respondentName}, ${shortDate(decision.createdAt)}` : shortDate(decision.createdAt)}
                              </Text>
                              {decision.feedback && (
                                <Text variant="footnote" tone="secondary">
                                  {decision.feedback}
                                </Text>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* O registro da aprovação, o mesmo da página do cliente: versões, respostas e sugestões (2026-12-07). */}
          <section className={styles.section} aria-label="Atividade">
            <ActivityLog title="Atividade" items={approvalActivity({ createdAt: approval.createdAt, versions: approval.versions, comments: approval.comments })} />
          </section>
        </div>
      </div>

      <Dialog open={adding} onClose={() => !sending && setAdding(false)} label="Nova versão" size="md" surface="solid">
        <DialogHeader title="Nova versão" description={approval.title} onClose={() => setAdding(false)} closeDisabled={sending} />
        <div className={styles.dialogBody}>
          <ApprovalVersionFields value={draft} disabled={sending} onChange={setDraft} />
          {error && (
            <Text variant="footnote" tone="danger" role="alert" className={styles.alert}>
              {error}
            </Text>
          )}
        </div>
        <DialogFooter mobile="always">
          <Button variant="ghost" size="sm" radius="md" disabled={sending} onClick={() => setAdding(false)}>
            Cancelar
          </Button>
          <Button size="sm" radius="md" iconStart={<CheckCircleIcon />} loading={sending} onClick={() => void send()}>
            Enviar versão
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
