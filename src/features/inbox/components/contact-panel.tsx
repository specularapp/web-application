"use client";

import {
  CameraIcon,
  CaretDownIcon,
  CaretLeftIcon,
  CopyIcon,
  DotsThreeIcon,
  FileTextIcon,
  FolderOpenIcon,
  FunnelIcon,
  IdentificationCardIcon,
  MicrophoneIcon,
  PlusIcon,
  TagSimpleIcon,
  TargetIcon,
  XIcon,
} from "@/components/ui/icon";
import { useState, type CSSProperties, type ReactNode } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { TagDot, tagSections } from "@/components/ui/tag-picker";
import { Text } from "@/components/ui/text";
import { useTabList } from "@/hooks/use-tab-list";
import { cx } from "@/lib/utils/cx";
import { documentType, firstName, formatDuration, formatFull, formatListTime, formatSize, formatTime, sourceLabels, statusLabels, windowOpen } from "../inbox";
import { contactTagCatalog } from "../tags";
import type { ContactStage, TeamMember, InboxContact, InboxConversation } from "../types";
/* O desenho da ficha do lead da Le Ange, o mesmo da ficha da oportunidade (2026-10-26, a pedido: "seguindo
   literalmente o padrão da Le Ange"): o contato da conversa é o lead do funil, então a lateral do WhatsApp é a
   mesma ficha, e as classes vêm de lá para as duas nunca saírem de sincronia. */
import profile from "@/features/crm/components/opportunity-profile.module.css";
import { formatMoney } from "@/lib/utils/format";
import { quoteStatuses } from "@/features/quotes/labels";
import { InlineMoney } from "./inline-money";
import styles from "./contact-panel.module.css";
import { useInboxChannel } from "../channels";

type PanelTab = "ficha" | "origem" | "midia";

const TABS: { value: PanelTab; label: string; icon: typeof IdentificationCardIcon }[] = [
  { value: "ficha", label: "Principal", icon: IdentificationCardIcon },
  { value: "origem", label: "Rastreio", icon: TargetIcon },
  { value: "midia", label: "Mídia", icon: FolderOpenIcon },
];

const TAB_VALUES = TABS.map((tab) => tab.value);

const MAX_CONTACT_TAGS = 6;

export type ContactPanelProps = {
  conversation: InboxConversation;
  team: TeamMember[];
  stages: ContactStage[];
  now: string;
  onClose: () => void;
  onContactChange: (patch: Partial<InboxContact>, notice?: string) => void;
  /** Os desenvolvedores responsáveis da conversa, escolhidos aqui; sem ela, a ficha só mostra. */
  onDevelopersChange?: (developerIds: string[]) => void;
  /** Os valores da ficha, digitados pela equipe; sem ela, a ficha só mostra. */
  onValuesChange?: (patch: { soldValue?: number | null; negotiationValue?: number | null }) => void;
};

/** Uma linha da ficha, na receita da ficha do lead: o rótulo apagado à esquerda e o valor à direita. */
function Fact({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className={profile.field}>
      <dt title={label}>{label}</dt>
      <dd>
        <span className={profile.static} data-empty={!children || undefined}>
          {children || "Selecione"}
        </span>
      </dd>
    </div>
  );
}

/** Um grupo de linhas com o título e quantas têm dado, no bloco de rastreio da ficha do lead. */
function Group({ title, rows }: { title: string; rows: { label: string; value?: string }[] }) {
  const filled = rows.filter((row) => row.value).length;
  return (
    <div className={profile.tracked}>
      <strong>{title}</strong>
      <span>
        {filled} de {rows.length}
      </span>
      <dl className={profile.counts}>
        {rows.map((row) => (
          <div key={row.label}>
            <dt title={row.label}>{row.label}</dt>
            <dd data-empty={!row.value || undefined}>{row.value || "Sem dado"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * A ficha do contato ao lado da conversa, no desenho compacto da ficha do lead da Le Ange: quem é, as etiquetas, a
 * etapa do funil com a barra das etapas e, em abas, a ficha, o rastreio e os arquivos trocados. O resumo saiu
 * (2026-10-26, a pedido).
 */
export function ContactPanel({ conversation, team, stages, now, onClose, onContactChange, onDevelopersChange, onValuesChange }: ContactPanelProps) {
  const { toast } = useToast();
  const { contact } = conversation;
  const [tab, setTab] = useState<PanelTab>("ficha");
  const [hoverStage, setHoverStage] = useState<number | null>(null);
  const tabs = useTabList(TAB_VALUES, tab, setTab);
  const stageIndex = stages.findIndex((stage) => stage.id === contact.stage);
  const stage = stages[stageIndex];
  const assignee = team.find((member) => member.id === conversation.assigneeId);
  const developers = team.filter((member) => conversation.developerIds.includes(member.id));
  const developerSections: DropdownSection[] = [
    {
      id: "desenvolvedores",
      label: "Desenvolvedores responsáveis",
      items: team.map((member) => ({
        kind: "toggle" as const,
        id: `dev-${member.id}`,
        label: member.name,
        media: <Avatar name={member.name} src={member.avatarUrl ?? undefined} seed={member.id} size="xs" />,
        checked: conversation.developerIds.includes(member.id),
        onChange: (on: boolean) => onDevelopersChange?.(on ? [...conversation.developerIds, member.id] : conversation.developerIds.filter((id) => id !== member.id)),
      })),
    },
  ];
  const open = windowOpen(conversation.windowExpiresAt, now);

  /* ---------- O que está em jogo na conversa (2026-12-14, a pedido: "valor da venda, produtos orçados, entre
     diversas informações úteis num contexto geral"), lido dos orçamentos e compromissos que nasceram nela ---------- */
  const quotes = [...new Map(conversation.messages.flatMap((message) => (message.quote ? [[message.quote.id, message.quote] as const] : []))).values()];
  const sold = quotes.filter((quote) => quote.status === "approved").reduce((sum, quote) => sum + quote.total, 0);
  const negotiating = quotes.filter((quote) => quote.status === "draft" || quote.status === "sent" || quote.status === "viewed").reduce((sum, quote) => sum + quote.total, 0);
  const products = [
    ...quotes
      .flatMap((quote) => quote.products ?? [])
      .reduce((all, product) => {
        const current = all.get(product.name) ?? { name: product.name, quantity: 0, value: 0 };
        all.set(product.name, { name: product.name, quantity: current.quantity + product.quantity, value: current.value + Math.round(product.unitPrice * product.quantity) });
        return all;
      }, new Map<string, { name: string; quantity: number; value: number }>())
      .values(),
  ].toSorted((a, b) => b.value - a.value);
  const nowMs = Date.parse(now);
  const nextEvent = conversation.messages
    .flatMap((message) => (message.appointment ? [message.appointment] : []))
    .filter((event) => event.status === "scheduled" && Date.parse(event.startsAt) >= nowMs)
    .toSorted((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  const exchanged = conversation.messages.filter((message) => (message.author === "contact" || message.author === "agent") && message.kind !== "note" && !message.quote && !message.appointment);
  const fromContact = exchanged.filter((message) => message.author === "contact").length;
  const channel = useInboxChannel();
  const address = channel.address(contact);
  const files = conversation.messages.filter((message) => message.attachment);

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: `${label} copiado`, description: value, tone: "success", feedback: false });
    } catch {
      toast({ title: "Não deu para copiar", description: value, tone: "warning" });
    }
  };

  const move = (next: ContactStage) => {
    if (next.id !== contact.stage) onContactChange({ stage: next.id }, `Etapa: ${next.label}`);
  };

  const removeTag = (tag: string) => onContactChange({ tags: contact.tags.filter((item) => item !== tag) });

  return (
    <aside className={cx(styles.panel, profile.profile, profile.compact)} aria-label={`Ficha de ${contact.name}`}>
      <header className={profile.head}>
        <div className={profile.titleRow}>
          <IconButton label="Fechar a ficha" variant="ghost" size="sm" className={profile.headButton} onClick={onClose}>
            <CaretLeftIcon />
          </IconButton>
          <span className={profile.name}>
            <Text as="h2" variant="title3" weight="semibold">
              {contact.name}
            </Text>
          </span>
          <DropdownMenu
            label="Ações do contato"
            triggerLabel={`Mais ações de ${contact.name}`}
            icon={<DotsThreeIcon />}
            size="sm"
            searchable={false}
            sections={[
              {
                id: "acoes",
                items: [
                  ...(address ? [{ id: "endereco", label: `Copiar ${channel.addressLabel.toLowerCase()}`, icon: CopyIcon, onSelect: () => void copy(address, channel.addressLabel) }] : []),
                  ...(contact.email ? [{ id: "email", label: "Copiar e-mail", icon: CopyIcon, onSelect: () => void copy(contact.email ?? "", "E-mail") }] : []),
                  { id: "funil", label: "Abrir o funil de vendas", icon: FunnelIcon, href: "/crm" as const },
                ],
              },
            ]}
          />
        </div>

        {/* O telefone no lugar do código do lead, copiável, e as etiquetas com o X e o "+" de acrescentar. */}
        <div className={profile.tagRow}>
          {address && (
            <button type="button" className={profile.number} title={`Copiar ${channel.addressLabel.toLowerCase()}`} onClick={() => void copy(address, channel.addressLabel)}>
              {address}
            </button>
          )}
          {contact.tags.map((tag) => (
            <span key={tag} className={profile.tag} style={{ "--tag": contactTagCatalog.hueOf(tag) } as CSSProperties}>
              <span className={profile.tagIcon} aria-hidden="true">
                <TagSimpleIcon weight="fill" />
              </span>
              {tag}
              <button type="button" aria-label={`Tirar a etiqueta ${tag}`} onClick={() => removeTag(tag)}>
                <XIcon />
              </button>
            </span>
          ))}
          <DropdownMenu
            label={`Etiquetas de ${contact.name}`}
            triggerLabel={contact.tags.length === 0 ? "Adicionar etiqueta" : `Escolher etiquetas, ${contact.tags.length} de ${MAX_CONTACT_TAGS}`}
            sections={tagSections(contactTagCatalog, contact.tags, (tags) => onContactChange({ tags }), MAX_CONTACT_TAGS)}
            triggerContent={
              <span className={profile.addTag}>
                <PlusIcon aria-hidden="true" />
                {contact.tags.length === 0 ? "Adicionar etiqueta" : `${contact.tags.length}/${MAX_CONTACT_TAGS}`}
              </span>
            }
          />
        </div>

        <div className={profile.funnel}>
          <span className={profile.funnelName}>Funil de vendas</span>
          <DropdownMenu
            label="Mover de etapa"
            triggerLabel={`Etapa: ${stage?.label ?? "sem etapa"}. Mover de etapa`}
            searchable={false}
            triggerContent={
              <span className={profile.stage}>
                <strong>{stage?.label ?? "Sem etapa"}</strong>
                <CaretDownIcon aria-hidden="true" />
              </span>
            }
            sections={[
              {
                id: "etapas",
                label: "Funil de vendas",
                items: stages.map((item, index) => ({
                  id: item.id,
                  label: item.label,
                  suffix: item.id === contact.stage ? "Atual" : `${index + 1} de ${stages.length}`,
                  selected: item.id === contact.stage,
                  media: <TagDot hue={item.hue} />,
                  onSelect: () => move(item),
                })),
              },
            ]}
          />
          {/* A linha das etapas também move: cada pedaço é a etapa, na cor dela; passar o mouse mostra o nome e
              acende até ali, e o clique leva o contato para lá. */}
          <div className={profile.progress} role="group" aria-label={`Etapa ${stageIndex + 1} de ${stages.length}. Mover para outra etapa`} onPointerLeave={() => setHoverStage(null)}>
            {stages.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={profile.step}
                data-on={index <= (hoverStage ?? stageIndex) || undefined}
                data-current={index === stageIndex || undefined}
                style={{ "--tone": item.hue } as CSSProperties}
                aria-label={index === stageIndex ? `${item.label}, etapa atual` : `Mover para ${item.label}`}
                aria-current={index === stageIndex ? "step" : undefined}
                onPointerEnter={() => setHoverStage(index)}
                onFocus={() => setHoverStage(index)}
                onBlur={() => setHoverStage(null)}
                onClick={() => move(item)}
              />
            ))}
          </div>
          <span className={profile.stepHint} aria-hidden="true" data-visible={(hoverStage !== null && hoverStage !== stageIndex) || undefined}>
            {hoverStage !== null && hoverStage !== stageIndex ? `Mover para ${stages[hoverStage]?.label}` : " "}
          </span>
        </div>

        <div className={profile.sections} aria-label="Seções da ficha" {...tabs.listProps}>
          {TABS.map(({ value, label, icon: Glyph }) => (
            <button key={value} type="button" id={`ficha-aba-${value}`} aria-controls={`ficha-painel-${value}`} className={profile.section} {...tabs.tabProps(value)} onClick={() => setTab(value)}>
              <Glyph weight={tab === value ? "duotone" : "regular"} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </header>

      <div key={tab} className={profile.body} role="tabpanel" data-reveal="" id={`ficha-painel-${tab}`} aria-labelledby={`ficha-aba-${tab}`}>
        {tab === "ficha" && (
          <dl className={profile.fields}>
            {/* O que está em jogo na conversa, em linhas como o resto da ficha (2026-12-14, a pedido: "tudo linha,
                linha de valor e de coisas úteis relacionadas à oportunidade"). */}
            <div className={profile.field}>
              <dt title="Valor da venda">Valor da venda</dt>
              <dd>
                {onValuesChange ? (
                  <InlineMoney label="Valor da venda" value={conversation.soldValue} suggestion={sold} onChange={(soldValue) => onValuesChange({ soldValue })} />
                ) : (
                  <span className={profile.static}>{formatMoney(conversation.soldValue ?? sold)}</span>
                )}
              </dd>
            </div>
            <div className={profile.field}>
              <dt title="Em negociação">Em negociação</dt>
              <dd>
                {onValuesChange ? (
                  <InlineMoney label="Em negociação" value={conversation.negotiationValue} suggestion={negotiating} onChange={(negotiationValue) => onValuesChange({ negotiationValue })} />
                ) : (
                  <span className={profile.static}>{formatMoney(conversation.negotiationValue ?? negotiating)}</span>
                )}
              </dd>
            </div>
            <div className={`${profile.field} ${styles.fieldTop}`}>
              <dt title="Orçamentos">Orçamentos</dt>
              <dd>
                {quotes.length === 0 ? (
                  <span className={profile.static} data-empty="">
                    Nenhum
                  </span>
                ) : (
                  <ul className={styles.lines}>
                    {quotes.map((quote) => (
                      <li key={quote.id}>
                        <a className={styles.line} href={`/orcamentos/${quote.id}`} title={`${quote.number}, ${quote.title}`}>
                          <span className={styles.lineName}>
                            {quote.number}, {quoteStatuses[quote.status].label.toLowerCase()}
                          </span>
                          <span className={styles.lineValue}>{formatMoney(quote.total)}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
            <div className={`${profile.field} ${styles.fieldTop}`}>
              <dt title="Produtos orçados">Produtos orçados</dt>
              <dd>
                {products.length === 0 ? (
                  <span className={profile.static} data-empty="">
                    Nenhum
                  </span>
                ) : (
                  <ul className={styles.lines}>
                    {products.slice(0, 8).map((product) => (
                      <li key={product.name} className={styles.line} title={product.name}>
                        <span className={styles.lineName}>
                          {product.quantity.toLocaleString("pt-BR")}× {product.name}
                        </span>
                        <span className={styles.lineValue}>{formatMoney(product.value)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
            <Fact label="Próximo compromisso">{nextEvent ? `${nextEvent.title}, ${formatFull(nextEvent.startsAt)}` : "Nenhum marcado"}</Fact>
            <Fact label="Mensagens">{`${fromContact} do contato, ${exchanged.length - fromContact} da equipe`}</Fact>
            <Fact label="Última mensagem">{exchanged.length > 0 ? formatFull(exchanged[exchanged.length - 1].at) : "Nenhuma"}</Fact>
            {/* O vendedor é o responsável do cabeçalho, que conta nas vendas; os desenvolvedores se escolhem aqui, mais
                de um se precisar (2026-12-14, a pedido). */}
            <Fact label="Vendedor responsável">
              {assignee && (
                <span className={styles.person}>
                  <Avatar name={assignee.name} src={assignee.avatarUrl ?? undefined} seed={assignee.id} size="xs" />
                  {assignee.name}
                </span>
              )}
            </Fact>
            <div className={`${profile.field} ${styles.fieldTop}`}>
              <dt title="Desenvolvedores">Desenvolvedores</dt>
              <dd>
                {onDevelopersChange ? (
                  <DropdownMenu
                    label="Desenvolvedores responsáveis"
                    triggerLabel={developers.length > 0 ? `Desenvolvedores: ${developers.map((member) => member.name).join(", ")}` : "Escolher os desenvolvedores"}
                    sections={developerSections}
                    triggerContent={
                      <span className={styles.developers} data-empty={developers.length === 0 || undefined}>
                        {developers.length === 0
                          ? "Selecione"
                          : developers.map((member) => (
                              /* Um por linha, para nome comprido não quebrar a ficha (2026-12-14, a pedido). */
                              <span key={member.id} className={styles.developer}>
                                <Avatar name={member.name} src={member.avatarUrl ?? undefined} seed={member.id} size="xs" />
                                <span className={styles.developerName}>{member.name}</span>
                              </span>
                            ))}
                      </span>
                    }
                  />
                ) : (
                  <span className={profile.static} data-empty={developers.length === 0 || undefined}>
                    {developers.length === 0 ? "Selecione" : developers.map((member) => member.name).join(", ")}
                  </span>
                )}
              </dd>
            </div>
            <Fact label="Situação">{statusLabels[conversation.status]}</Fact>
            <Fact label="Janela 24h">{open && conversation.windowExpiresAt ? `Aberta até ${formatTime(conversation.windowExpiresAt)}` : "Fechada"}</Fact>
            <Fact label={channel.addressLabel}>
              {address && (
                <a className={profile.link} href={channel.addressHref(contact) ?? undefined} {...(channel.id === "instagram" ? { target: "_blank", rel: "noreferrer" } : {})}>
                  {address}
                </a>
              )}
            </Fact>
            <Fact label="E-mail">
              {contact.email && (
                <a className={profile.link} href={`mailto:${contact.email}`}>
                  {contact.email}
                </a>
              )}
            </Fact>
            <Fact label="Empresa">{contact.company}</Fact>
            <Fact label="Cargo">{contact.role}</Fact>
            <Fact label="Cidade">{contact.city}</Fact>
            <Fact label="Contato desde">{formatFull(contact.createdAt).split(" às")[0]}</Fact>
          </dl>
        )}

        {tab === "origem" && (
          <div className={profile.stats}>
            <div className={profile.tracked}>
              <strong>Origem</strong>
              <span>{sourceLabels[contact.source]}</span>
              <dl className={profile.counts}>
                <div>
                  <dt>Entrou em</dt>
                  <dd>{formatFull(contact.createdAt).split(" às")[0]}</dd>
                </div>
              </dl>
            </div>
            <Group
              title="Campanha"
              rows={[
                { label: "Campanha", value: contact.origin?.campaign },
                { label: "Anúncio", value: contact.origin?.ad },
                { label: "UTM source", value: contact.origin?.utmSource },
                { label: "UTM medium", value: contact.origin?.utmMedium },
              ]}
            />
            <Group
              title="Visitante"
              rows={[
                { label: "Página de entrada", value: contact.origin?.landingPage },
                { label: "Dispositivo", value: contact.origin?.device },
                { label: "Localização", value: contact.origin?.location },
              ]}
            />
          </div>
        )}

        {tab === "midia" &&
          (files.length === 0 ? (
            <div className={styles.empty}>
              <EmptyState icon={FolderOpenIcon} size="sm" title="Nenhum arquivo" description="Fotos, áudios e documentos trocados na conversa aparecem aqui." />
            </div>
          ) : (
            <ul className={styles.files}>
              {files.map((message) => {
                const Glyph = message.kind === "image" ? CameraIcon : message.kind === "audio" ? MicrophoneIcon : FileTextIcon;
                const attachment = message.attachment;
                if (!attachment) return null;
                return (
                  <li key={message.id}>
                    <span className={styles.fileGlyph} data-kind={message.kind}>
                      <Glyph weight="duotone" aria-hidden="true" />
                    </span>
                    <span className={styles.fileText}>
                      <strong>{message.kind === "audio" ? "Áudio" : attachment.name}</strong>
                      <small>
                        {message.kind === "audio" ? formatDuration(attachment.duration) : `${documentType(attachment.name)}, ${formatSize(attachment.size)}`}, {message.author === "contact" ? firstName(contact.name) : "equipe"}
                      </small>
                    </span>
                    <time dateTime={message.at}>{formatListTime(message.at, now)}</time>
                  </li>
                );
              })}
            </ul>
          ))}

      </div>
    </aside>
  );
}
