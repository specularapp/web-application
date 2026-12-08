"use client";

import { ArrowSquareOutIcon, ArrowsClockwiseIcon, CheckIcon, GlobeSimpleIcon, ImageIcon, XIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { useMemo, useState } from "react";
import { ActivityLog } from "@/components/ui/activity-log";
import { avatarHue } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Profile } from "@/components/ui/profile";
import { Select } from "@/components/ui/select";
import { StoredImage } from "@/components/ui/stored-image";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip } from "@/components/ui/tooltip";
import { ProjectMark } from "@/features/projects/components/project-mark";
import { callAction } from "@/lib/action";
import { addPublicApprovalCommentAction, submitPublicApprovalAction } from "../actions";
import { approvalActivity } from "../activity";
import { approvalDecisions, approvalStatuses } from "../labels";
import type { ApprovalComment, ApprovalVersion, PublicApproval } from "../summary";
import styles from "./public-approval.module.css";

const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMMM", { locale: ptBR });

type Answer = "approved" | "rejected";

/**
 * A página pública da aprovação (refeita em 2026-12-07; enxugada no mesmo dia: "menos container dentro de container";
 * e no mesmo dia, a pedido: "o registro de informações visível igual as atividades do RH da fast-erp, o aprovar e
 * recusar só com ícones na frente do abrir, e abaixo as sugestões que vão virando essa fila"). No começo o perfil da
 * equipe de ponta a ponta. Na coluna de 44rem: o título e o projeto; a versão com a entrega numa linha, o site e, na
 * frente do Abrir, Aprovar e Recusar só em ícone (confirmar pede o nome e, para recusar, o motivo); as **Sugestões**,
 * que o cliente escreve quantas quiser; e a **Atividade**, o registro de tudo, no desenho do histórico do RH.
 */
export function PublicApprovalView({ data, token }: { data: PublicApproval; token: string }) {
  const latest = data.versions[0] ?? null;
  const [versionId, setVersionId] = useState(latest?.id);
  const [answering, setAnswering] = useState<Answer | null>(null);
  const [reason, setReason] = useState("");
  const [name, setName] = useState("");
  const [deciding, setDeciding] = useState(false);
  const [decisionError, setDecisionError] = useState("");
  const [sent, setSent] = useState<{ type: Answer; feedback: string; at: string } | null>(null);
  const [suggestion, setSuggestion] = useState("");
  const [suggesting, setSuggesting] = useState(false);
  const [suggestionError, setSuggestionError] = useState("");
  const [added, setAdded] = useState<ApprovalComment[]>([]);
  const version = useMemo(() => data.versions.find((item) => item.id === versionId) ?? latest, [data.versions, latest, versionId]);
  const isLatest = version?.id === latest?.id;
  const answered = isLatest && sent ? sent.type : version?.decision?.type ?? null;
  const canDecide = Boolean(version) && isLatest && !version?.decision && !sent;

  /* A resposta que acabou de sair entra no registro na hora, sem esperar a página voltar do servidor. */
  const versions: ApprovalVersion[] = useMemo(
    () => data.versions.map((item) => (sent && item.id === latest?.id ? { ...item, decision: { type: sent.type, feedback: sent.feedback || null, respondentName: name.trim() || null, createdAt: sent.at } } : item)),
    [data.versions, latest?.id, sent, name],
  );
  const activity = useMemo(
    () => approvalActivity({ team: { name: data.organization.name, logoUrl: data.organization.logoUrl }, versions, comments: [...added, ...data.comments] }),
    [added, data.comments, data.organization.logoUrl, data.organization.name, versions],
  );

  const decide = async () => {
    if (!version || !answering) return;
    setDeciding(true);
    setDecisionError("");
    const result = await callAction(submitPublicApprovalAction(token, { versionId: version.id, decision: answering, feedback: reason, respondentName: name }));
    setDeciding(false);
    if (!result.ok) return setDecisionError(result.error);
    setSent({ type: answering, feedback: reason.trim(), at: new Date().toISOString() });
    setAnswering(null);
  };

  const suggest = async () => {
    if (suggesting) return;
    setSuggesting(true);
    setSuggestionError("");
    const result = await callAction(addPublicApprovalCommentAction(token, { versionId: version?.id ?? null, body: suggestion, authorName: name }));
    setSuggesting(false);
    if (!result.ok) return setSuggestionError(result.error);
    setAdded((current) => [result.comment, ...current]);
    setSuggestion("");
  };

  const actions = (
    <span className={styles.actions}>
      {answered ? (
        <Badge tone={approvalStatuses[answered].tone} size="sm" icon={answered === "approved" ? <CheckIcon /> : answered === "rejected" ? <XIcon /> : <ArrowsClockwiseIcon />}>
          {approvalDecisions[answered]}
        </Badge>
      ) : canDecide ? (
        <>
          <Tooltip content="Aprovar esta versão">
            <IconButton label="Aprovar esta versão" variant="outline" size="sm" radius="md" className={styles.approve} data-active={answering === "approved" || undefined} onClick={() => setAnswering(answering === "approved" ? null : "approved")}>
              <CheckIcon weight="bold" />
            </IconButton>
          </Tooltip>
          <Tooltip content="Recusar esta versão">
            <IconButton label="Recusar esta versão" variant="outline" size="sm" radius="md" className={styles.reject} data-active={answering === "rejected" || undefined} onClick={() => setAnswering(answering === "rejected" ? null : "rejected")}>
              <XIcon weight="bold" />
            </IconButton>
          </Tooltip>
        </>
      ) : null}
      {version?.sourceType === "url" && version.previewUrl && (
        <Button href={version.previewUrl} target="_blank" rel="noreferrer" variant="outline" size="sm" radius="md" iconEnd={<ArrowSquareOutIcon />}>
          Abrir
        </Button>
      )}
    </span>
  );

  return (
    <div className={styles.shell}>
      <div className={styles.brand}>
        <Profile
          hue={avatarHue(data.organization.name)}
          cover={data.organization.bannerUrl ?? null}
          avatar={{ name: data.organization.name, src: data.organization.logoUrl ?? undefined, seed: data.organization.name }}
          photoShape="circle"
          photoBorder
          title={data.organization.name}
          subtitle={data.organization.website ? data.organization.website.replace(/^https?:\/\//, "").replace(/\/$/, "") : undefined}
          subtitleTone="muted"
          statsLayout="aside"
        />
      </div>

      <main className={styles.page}>
        <header className={styles.top}>
          <div className={styles.heading}>
            <Text as="h1" variant="title3" weight="semibold">
              {data.approval.title}
            </Text>
            {data.approval.description && (
              <Text as="p" variant="footnote" tone="secondary">
                {data.approval.description}
              </Text>
            )}
          </div>
          <div className={styles.project}>
            <ProjectMark project={{ id: data.project.reference, name: data.project.name, hue: data.project.hue as never, logoUrl: data.project.logoUrl }} size="sm" />
            <Text as="span" variant="footnote" tone="secondary">
              {data.project.name}
            </Text>
          </div>
        </header>

        <section className={styles.block} aria-label="A versão">
          {!version ? (
            <div className={styles.empty}>
              <Text as="h2" variant="subheadline" weight="semibold">
                A entrega ainda está sendo preparada
              </Text>
              <Text variant="footnote" tone="secondary">
                Volte a este link quando {data.organization.name} avisar que a primeira versão está pronta.
              </Text>
            </div>
          ) : (
            <>
              <div className={styles.versionHead}>
                <div className={styles.versionTitle}>
                  <Text as="p" variant="caption1" tone="secondary">
                    Versão {version.number}, {longDate(version.createdAt)}
                  </Text>
                  <Text as="h2" variant="headline" weight="semibold">
                    {version.title}
                  </Text>
                </div>
                {data.versions.length > 1 && (
                  <div className={styles.versionPick}>
                    <Select label="Ver outra versão" size="sm" value={version.id} onChange={setVersionId} options={data.versions.map((item) => ({ value: item.id, label: `Versão ${item.number}` }))} />
                  </div>
                )}
              </div>

              {version.notes && (
                <Text variant="footnote" tone="secondary" className={styles.notes}>
                  {version.notes}
                </Text>
              )}

              {version.sourceType === "images" && version.assets.length > 0 && (
                <div className={styles.gallery}>
                  {version.assets.map((asset) => (
                    <figure key={asset.id} className={styles.figure}>
                      <span className={styles.frame}>
                        <StoredImage src={asset.url} alt={asset.name} fill sizes="(min-width: 48rem) 42rem, 100vw" />
                      </span>
                      <Text as="figcaption" variant="caption1" tone="tertiary" truncate>
                        {asset.name}
                      </Text>
                    </figure>
                  ))}
                </div>
              )}

              {/* A entrega numa linha: o site (ou quantas imagens) e, na frente do Abrir, aprovar e recusar em ícone. */}
              <div className={styles.deliver}>
                {version.sourceType === "url" && version.previewUrl ? (
                  <>
                    <GlobeSimpleIcon aria-hidden="true" className={styles.glyph} />
                    <Text as="span" variant="subheadline" weight="medium" truncate className={styles.host}>
                      {version.previewUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                    </Text>
                  </>
                ) : (
                  <>
                    <ImageIcon aria-hidden="true" className={styles.glyph} />
                    <Text as="span" variant="subheadline" weight="medium" className={styles.host}>
                      {version.assets.length} {version.assets.length === 1 ? "imagem" : "imagens"}
                    </Text>
                  </>
                )}
                {actions}
              </div>

              {answering && canDecide && (
                <div className={styles.confirm}>
                  {answering === "rejected" && (
                    <Field label="Por que recusar?" required>
                      <Textarea value={reason} rows={3} maxLength={3000} placeholder="Conte o que não funcionou" onChange={(event) => setReason(event.target.value)} />
                    </Field>
                  )}
                  <div className={styles.confirmRow}>
                    <Field label="Seu nome">
                      <Input value={name} maxLength={80} autoComplete="name" placeholder="Opcional" onChange={(event) => setName(event.target.value)} />
                    </Field>
                    <Button variant="ghost" size="sm" radius="md" disabled={deciding} onClick={() => setAnswering(null)}>
                      Cancelar
                    </Button>
                    <Button variant={answering === "rejected" ? "danger" : "primary"} size="sm" radius="md" loading={deciding} onClick={() => void decide()}>
                      {answering === "approved" ? "Confirmar aprovação" : "Confirmar recusa"}
                    </Button>
                  </div>
                  {decisionError && (
                    <Text variant="footnote" tone="danger" role="alert">
                      {decisionError}
                    </Text>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        {version && (
          <section className={styles.block} aria-labelledby="approval-suggestions">
            <Text as="h2" id="approval-suggestions" variant="headline" weight="semibold">
              Sugestões
            </Text>
            <form
              className={styles.suggest}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void suggest();
              }}
            >
              <Textarea
                value={suggestion}
                rows={3}
                maxLength={2000}
                aria-label="Nova sugestão"
                placeholder="Escreva uma sugestão sobre esta versão"
                onChange={(event) => setSuggestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
              />
              <div className={styles.suggestRow}>
                <Input value={name} maxLength={80} autoComplete="name" aria-label="Seu nome" placeholder="Seu nome" className={styles.suggestName} onChange={(event) => setName(event.target.value)} />
                <Button type="submit" size="sm" radius="md" loading={suggesting} disabled={suggestion.trim().length < 2}>
                  Enviar sugestão
                </Button>
              </div>
              {suggestionError && (
                <Text variant="footnote" tone="danger" role="alert">
                  {suggestionError}
                </Text>
              )}
            </form>
          </section>
        )}

        <section className={styles.block} aria-label="Atividade">
          <ActivityLog title="Atividade" items={activity} empty={<Text variant="footnote" tone="tertiary">Nada registrado ainda.</Text>} />
        </section>

        <Text as="p" variant="caption1" tone="tertiary" align="center" className={styles.footnote}>
          Aprovação enviada por {data.organization.name}. Dúvidas, responda o e-mail que trouxe este link.
        </Text>
      </main>
    </div>
  );
}
