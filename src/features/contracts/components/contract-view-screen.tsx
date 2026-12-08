"use client";

import { CheckCircleIcon, DownloadSimpleIcon, EyeIcon, FileDashedIcon, LinkIcon, PaperPlaneTiltIcon, PencilSimpleIcon, SignatureIcon, XCircleIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { Topbar } from "@/components/layout/topbar";
import { useToast } from "@/components/providers/toast-provider";
import { ActivityLog, type ActivityItem } from "@/components/ui/activity-log";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IconButton } from "@/components/ui/icon-button";
import { TextLink } from "@/components/ui/link";
import { Text } from "@/components/ui/text";
import type { AiUsage } from "@/features/ai/summary";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { callAction } from "@/lib/action";
import { formatMoney } from "@/lib/utils/format";
import { cancelContractAction, sendContractAction } from "../actions";
import { ContractDocument, partyRoles } from "../document";
import { contractKinds, contractSources, contractStatuses, dateOf, shortDate } from "../labels";
import type { Contract, ContractEvent } from "../summary";
import { ContractMenu } from "./contract-menu";
import { PdfPages } from "./pdf-pages-lazy";
import { SignatureFieldMark } from "./signature-field-mark";
import styles from "./contract-page.module.css";

const whenLabel = (iso: string) => format(parseISO(iso), "d MMM., HH:mm", { locale: ptBR });

/* O que cada registro da atividade diz, com que glifo e em que matiz. */
const eventMeta: Record<ContractEvent["kind"], { label: string; icon: ActivityItem["icon"]; hue: string }> = {
  created: { label: "criou o contrato", icon: FileDashedIcon, hue: "gray" },
  sent: { label: "enviou para assinatura", icon: PaperPlaneTiltIcon, hue: "blue" },
  resent: { label: "reenviou o convite", icon: PaperPlaneTiltIcon, hue: "blue" },
  viewed: { label: "abriu o documento", icon: EyeIcon, hue: "cyan" },
  signed: { label: "assinou", icon: SignatureIcon, hue: "green" },
  cancelled: { label: "cancelou o contrato", icon: XCircleIcon, hue: "red" },
};

/**
 * A ficha do contrato em página própria (2026-12-07, a pedido: "mude a visualização do contrato pro mesmo padrão que
 * temos em orçamento"), no lugar da janela sobre a lista. As ações moram no topo da casa: baixar o PDF, editar o
 * rascunho e enviar ou reenviar o convite. Na coluna do meio, separados pelo fio de ponta a ponta: o nome com o tipo
 * e a situação e os quatro números; o **Documento**, como a parte o vê; os **Detalhes**; as **Partes**, com a situação
 * de cada assinatura e o link pessoal; e a **Atividade**, no desenho do registro da casa.
 */
export function ContractViewScreen({ contract: initial, ai }: { contract: Contract; ai: AiUsage }) {
  const router = useRouter();
  const { toast } = useToast();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [contract, setContract] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setContract(initial);
  }
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const status = contractStatuses[contract.status];
  const kind = contractKinds[contract.kind];
  const date = dateOf(contract);
  const draft = contract.status === "draft";
  const open = contract.status === "sent" || contract.status === "partial";
  const signedCount = contract.parties.filter((party) => party.signedAt).length;
  /* Com o convite vencido os links das partes param de abrir até o reenvio, que renova o prazo. */
  const expired = open && Boolean(contract.expiresAt) && date.label === "Convite vencido";
  const linksLive = open && !expired;
  const pdfUrl = `/api/contratos/${contract.id}/pdf`;
  const editUrl = `/contratos/${contract.id}/editar` as Route;

  const send = async () => {
    if (sending) return;
    setSending(true);
    const result = await callAction(sendContractAction({ id: contract.id }));
    setSending(false);
    if (!result.ok) {
      toast({ title: "Não deu para enviar", description: result.error, tone: "danger" });
      return;
    }
    setContract(result.contract);
    toast({
      title: result.reminder ? "Convite reenviado" : "Convite enviado",
      description: result.emailed ? "As duas partes receberam o link de assinatura por e-mail." : "O e-mail não saiu neste ambiente. Copie o link de cada parte na ficha do contrato.",
      tone: result.emailed ? "success" : "warning",
    });
  };

  const cancel = async () => {
    setCancelling(true);
    const result = await callAction(cancelContractAction({ id: contract.id }));
    setCancelling(false);
    setConfirming(false);
    if (!result.ok) {
      toast({ title: "Não deu para cancelar", description: result.error, tone: "danger" });
      return;
    }
    setContract(result.contract);
    toast({ title: "Contrato cancelado", description: `${contract.reference} não pode mais ser assinado.`, tone: "neutral" });
  };

  /* O link pessoal de uma parte, copiado do próprio endereço da aplicação: é o mesmo que vai no e-mail. */
  const copyLink = async (token: string, name: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/contrato/${token}`);
      toast({ title: "Link copiado", description: `O link de assinatura de ${name} está na área de transferência.`, tone: "success" });
    } catch {
      toast({ title: "Não deu para copiar", description: "Copie o endereço pela barra do navegador na página pública.", tone: "warning" });
    }
  };

  const download = () => {
    const link = document.createElement("a");
    link.href = pdfUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const sendLabel = draft ? "Enviar para assinatura" : "Reenviar convite";

  useFloatingActionsRegistration(
    mobile && !confirming
      ? {
          primary: draft || open ? { label: draft ? "Enviar" : "Reenviar", icon: <PaperPlaneTiltIcon weight="bold" />, loading: sending, onClick: () => void send() } : undefined,
          extras: [
            ...(draft ? [{ label: "Editar contrato", icon: <PencilSimpleIcon weight="bold" />, onClick: () => router.push(editUrl) }] : []),
            { label: "Baixar PDF", icon: <DownloadSimpleIcon weight="bold" />, onClick: download },
          ],
          cancel: { label: "Voltar para contratos", onClick: () => router.push("/contratos") },
        }
      : null,
  );

  const facts: { label: string; value: string; tone?: string }[] = [
    { label: "Assinaturas", value: `${signedCount} de ${contract.parties.length}` },
    {
      label: contract.status === "signed" ? "Assinado" : open ? "Convite vale até" : "Criado",
      value: contract.status === "signed" && contract.signedAt ? shortDate(contract.signedAt) : open && contract.expiresAt ? shortDate(contract.expiresAt) : shortDate(contract.createdAt),
      tone: open ? date.tone : undefined,
    },
    { label: "Valor", value: contract.amount === null ? "A combinar" : formatMoney(contract.amount) },
    { label: "Origem", value: contractSources[contract.source].label },
  ];

  const activity: ActivityItem[] = [...contract.events]
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((event) => {
      const meta = eventMeta[event.kind];
      const actor = event.actor ?? "O sistema";
      return {
        id: event.id,
        at: event.at,
        icon: meta.icon,
        hue: meta.hue,
        author: event.actor ? { name: event.actor } : undefined,
        message: (
          <>
            <b>{actor}</b> {meta.label}
          </>
        ),
      };
    });

  return (
    <div className={styles.screen}>
      <Topbar title={contract.title} ai={ai} />
      {!mobile && (
        <HeaderSlot position="action">
          <HeaderAction variant="secondary" label="Baixar PDF" icon={DownloadSimpleIcon} onClick={download} />
          {draft && <HeaderAction variant="secondary" label="Editar contrato" icon={PencilSimpleIcon} href={editUrl} />}
          {(draft || open) && <HeaderAction label={sendLabel} icon={PaperPlaneTiltIcon} loading={sending} onClick={() => void send()} />}
        </HeaderSlot>
      )}

      <div className={styles.scroll}>
        <div className={styles.page}>
          <section className={styles.section} aria-label="O contrato">
            <div className={styles.identity}>
              <div className={styles.identityCopy}>
                <div className={styles.naming}>
                  <Text as="h1" variant="title3" weight="semibold">
                    {contract.title}
                  </Text>
                  <Badge size="sm" hue={kind.hue}>
                    {kind.label}
                  </Badge>
                  <Badge tone={status.tone} size="sm" icon={<status.icon />}>
                    {status.label}
                  </Badge>
                </div>
                {contract.description && (
                  <Text variant="footnote" tone="secondary">
                    {contract.description}
                  </Text>
                )}
              </div>
              <ContractMenu contract={contract} onEdit={draft ? () => router.push(editUrl) : undefined} onSend={() => void send()} onDownload={download} onCancel={() => setConfirming(true)} />
            </div>
            <dl className={styles.facts}>
              {facts.map((fact) => (
                <div key={fact.label} className={styles.fact} data-tone={fact.tone}>
                  <Text as="dt" variant="caption1" tone="secondary">
                    {fact.label}
                  </Text>
                  <Text as="dd" variant="headline" weight="semibold">
                    {fact.value}
                  </Text>
                </div>
              ))}
            </dl>
          </section>

          <section className={styles.section} aria-labelledby="contract-document">
            <Text as="h2" id="contract-document" variant="subheadline" weight="semibold">
              Documento
            </Text>
            {/* O documento como a parte o vê: a folha escrita, ou as páginas do PDF com os campos marcados e o traço
                de quem já assinou. */}
            <div className={styles.paper}>
              {contract.file ? (
                <PdfPages
                  src={`/api/contratos/${contract.id}/arquivo`}
                  overlay={(page) =>
                    contract.fields
                      .filter((field) => field.page === page)
                      .map((field) => {
                        const party = contract.parties.find((entry) => entry.id === field.partyId);
                        return party ? <SignatureFieldMark key={field.id} field={field} party={party} /> : null;
                      })
                  }
                />
              ) : (
                <ContractDocument contract={contract} />
              )}
            </div>
          </section>

          <section className={styles.section} aria-labelledby="contract-details">
            <Text as="h2" id="contract-details" variant="subheadline" weight="semibold">
              Detalhes
            </Text>
            <dl className={styles.details}>
              <Detail label="Cliente">
                {contract.client ? (
                  <span className={styles.person}>
                    <Avatar name={contract.client.name} src={contract.client.avatarUrl ?? undefined} size="xs" />
                    <TextLink href={`/clientes/${contract.client.id}` as Route}>{contract.client.company ?? contract.client.name}</TextLink>
                  </span>
                ) : (
                  "Não escolhido"
                )}
              </Detail>
              <Detail label="Responsável">
                <span className={styles.person}>
                  <Avatar name={contract.owner.name} src={contract.owner.avatarUrl ?? undefined} size="xs" />
                  {contract.owner.name}
                </span>
              </Detail>
              {contract.project && (
                <Detail label="Projeto">
                  <TextLink href={`/projetos/${contract.project.id}` as Route}>{contract.project.name}</TextLink>
                </Detail>
              )}
              {contract.quote && (
                <Detail label="Orçamento">
                  <TextLink href={`/orcamentos/${contract.quote.id}` as Route}>
                    {contract.quote.number}, {formatMoney(contract.quote.amount)}
                  </TextLink>
                </Detail>
              )}
              <Detail label="Criado em">{shortDate(contract.createdAt)}</Detail>
              {contract.sentAt && <Detail label="Enviado em">{shortDate(contract.sentAt)}</Detail>}
              <Detail label="Tipo">{kind.label}</Detail>
              <Detail label="Identificador">
                <code>{contract.reference}</code>
              </Detail>
            </dl>
          </section>

          <section className={styles.section} aria-labelledby="contract-parties">
            <Text as="h2" id="contract-parties" variant="subheadline" weight="semibold">
              Partes
            </Text>
            <ul className={styles.parties}>
              {contract.parties.map((party) => (
                <li key={party.id} className={styles.party}>
                  <Avatar name={party.name} src={party.avatarUrl ?? undefined} size="sm" />
                  <span className={styles.partyCopy}>
                    <Text as="span" variant="subheadline" weight="medium" truncate>
                      {party.name}
                    </Text>
                    <Text as="span" variant="caption1" tone="secondary" truncate>
                      {partyRoles[party.role]}, {party.email || "sem e-mail"}
                    </Text>
                  </span>
                  <Badge tone={party.signedAt ? "success" : party.viewedAt ? "info" : "neutral"} size="sm" icon={party.signedAt ? <CheckCircleIcon /> : undefined}>
                    {party.signedAt ? `Assinou ${whenLabel(party.signedAt)}` : party.viewedAt ? `Abriu ${whenLabel(party.viewedAt)}` : draft ? "Aguardando envio" : "Não abriu"}
                  </Badge>
                  {linksLive && (
                    <IconButton label={`Copiar link de assinatura de ${party.name}`} variant="ghost" size="sm" onClick={() => void copyLink(party.token, party.name)}>
                      <LinkIcon />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
            {!contract.client && (
              <Text variant="footnote" tone="secondary">
                Escolha quem contrata no editor para a segunda parte entrar.
              </Text>
            )}
            {expired && (
              <Text variant="footnote" tone="danger">
                O convite venceu em {shortDate(contract.expiresAt as string)}, então os links de assinatura não abrem mais. Reenvie o convite para renovar o prazo.
              </Text>
            )}
          </section>

          <section className={styles.section} aria-label="Atividade">
            <ActivityLog title="Atividade" items={activity} />
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        pending={cancelling}
        tone="danger"
        title={`Cancelar ${contract.reference}?`}
        description="O contrato deixa de poder ser assinado e os links das partes param de funcionar. Isso não pode ser desfeito."
        confirmLabel="Cancelar contrato"
        pendingLabel="Cancelando"
        onClose={() => setConfirming(false)}
        onConfirm={() => void cancel()}
      />
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={styles.detail}>
      <Text as="dt" variant="caption1" tone="secondary">
        {label}
      </Text>
      <Text as="dd" variant="subheadline">
        {children}
      </Text>
    </div>
  );
}
