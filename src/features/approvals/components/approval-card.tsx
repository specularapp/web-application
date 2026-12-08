"use client";

import { ArrowSquareOutIcon, CopySimpleIcon, EyeIcon, ImageIcon, LinkIcon, StackIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { KeyboardEvent, MouseEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { StoredImage } from "@/components/ui/stored-image";
import { Text } from "@/components/ui/text";
import { ProjectMark } from "@/features/projects/components/project-mark";
import { rounded, roundedAuto } from "@/lib/corners";
import { approvalDecisions, approvalStatuses } from "../labels";
import type { ApprovalListItem } from "../summary";
import styles from "./approval-card.module.css";

export type ApprovalCardProps = {
  approval: ApprovalListItem;
  onOpen: () => void;
  onCopy: () => void;
};

/* Quantas imagens da versão mais recente o cartão mostra. */
const SHOWN_THUMBS = 3;

/* Controles com ação própria dentro do cartão: clique que nasce neles não abre a aprovação. */
const INTERACTIVE = "button, a, input, label, [role='button'], [role='menuitem']";

const shortDate = (iso: string) => format(parseISO(iso), "d MMM.", { locale: ptBR });

/**
 * O cartão da aprovação (2026-12-07, a pedido: "o card de aprovação está horrível e quebrado, crie uma interface mais
 * bonita e elegante, seguindo os mesmos princípios do projeto"), na receita dos cartões de projeto e de orçamento. Em
 * cima a marca do projeto, o código, a situação e o leque; no meio o que está sendo aprovado, o contexto
 * em até duas linhas e o projeto; depois a versão mais recente, com as imagens ou o endereço; e no pé, depois do fio,
 * quantas versões há e a decisão do cliente ou até quando vale o link. O cartão inteiro abre a aprovação.
 */
export function ApprovalCard({ approval, onOpen, onCopy }: ApprovalCardProps) {
  const status = approvalStatuses[approval.status];
  const latest = approval.latestVersion;
  const thumbs = latest?.assets.slice(0, SHOWN_THUMBS) ?? [];
  const project = approval.project;

  const onClick = (event: MouseEvent<HTMLElement>) => {
    const control = (event.target as HTMLElement).closest(INTERACTIVE);
    if (control && control !== event.currentTarget) return;
    onOpen();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <li className={styles.card} data-status={approval.status} {...rounded("xl", { clip: true })}>
      <div
        role="button"
        tabIndex={0}
        aria-label={`Abrir ${approval.title}, ${approval.reference}, ${status.label}`}
        className={styles.inner}
        onClick={onClick}
        onKeyDown={onKeyDown}
        {...roundedAuto({ clip: true })}
      >
        <header className={styles.head}>
          <ProjectMark project={{ id: project.id, name: project.name, hue: project.hue as never, logoUrl: project.logoUrl }} size="sm" />
          <Text as="span" variant="caption1" tone="secondary" truncate className={styles.reference}>
            <span className={styles.number}>{approval.reference}</span>
          </Text>
          <span className={styles.end}>
            <Badge tone={status.tone} size="sm">
              {status.label}
            </Badge>
            <DropdownMenu
              label={`Ações de ${approval.title}`}
              triggerLabel={`Abrir ações de ${approval.title}`}
              size="sm"
              sections={[
                {
                  id: "actions",
                  items: [
                    { id: "open", label: "Abrir aprovação", icon: EyeIcon, onSelect: onOpen },
                    { id: "copy", label: "Copiar link do cliente", icon: CopySimpleIcon, onSelect: onCopy },
                    ...(latest?.previewUrl ? [{ id: "site", label: "Abrir a entrega", icon: ArrowSquareOutIcon, href: latest.previewUrl as `http${string}` }] : []),
                  ],
                },
              ]}
            />
          </span>
        </header>

        <div className={styles.copy}>
          <Text as="h2" variant="subheadline" weight="semibold" className={styles.title}>
            {approval.title}
          </Text>
          {approval.description && (
            <Text variant="footnote" tone="secondary" className={styles.description}>
              {approval.description}
            </Text>
          )}
          <Text as="span" variant="caption1" tone="secondary" truncate>
            {project.clientName ? `${project.name}, ${project.clientName}` : project.name}
          </Text>
        </div>

        {/* A versão mais recente: as imagens em miniatura ou o endereço da entrega, com o número e o nome. */}
        <div className={styles.version}>
          {latest ? (
            <>
              {thumbs.length > 0 ? (
                <span className={styles.thumbs} aria-hidden="true">
                  {thumbs.map((asset) => (
                    <span key={asset.id} className={styles.thumb} {...rounded("sm", { clip: true })}>
                      <StoredImage src={asset.url} alt="" fill sizes="3rem" className={styles.thumbImage} />
                    </span>
                  ))}
                </span>
              ) : (
                <span className={styles.glyph} aria-hidden="true">
                  {latest.sourceType === "url" ? <LinkIcon /> : <ImageIcon />}
                </span>
              )}
              <span className={styles.versionCopy}>
                <Text as="span" variant="footnote" weight="medium" truncate>
                  Versão {latest.number}, {latest.title}
                </Text>
                <Text as="span" variant="caption1" tone="tertiary" truncate>
                  {latest.sourceType === "url" && latest.previewUrl ? latest.previewUrl.replace(/^https?:\/\//, "") : `${latest.assets.length} ${latest.assets.length === 1 ? "imagem" : "imagens"}`}
                </Text>
              </span>
            </>
          ) : (
            <Text as="span" variant="footnote" tone="tertiary">
              Sem versão enviada
            </Text>
          )}
        </div>

        <div className={styles.foot}>
          <span className={styles.count}>
            <StackIcon aria-hidden="true" />
            <Text as="span" variant="caption1" tone="secondary" numeric>
              {approval.versionCount} {approval.versionCount === 1 ? "versão" : "versões"}
            </Text>
          </span>
          {latest?.decision ? (
            <Badge tone={approvalStatuses[latest.decision.type].tone} size="sm">
              {approvalDecisions[latest.decision.type]}
            </Badge>
          ) : (
            <Text as="span" variant="caption1" tone="tertiary">
              Link até {shortDate(approval.expiresAt)}
            </Text>
          )}
        </div>
      </div>
    </li>
  );
}
