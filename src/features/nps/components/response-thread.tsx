"use client";

import styled from "@emotion/styled";
import {
  ArrowLeftIcon,
  ArrowUpIcon,
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ChatTextIcon,
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  CopyIcon,
  DotsThreeIcon,
  HandshakeIcon,
  IdentificationCardIcon,
  LightningIcon,
  ListChecksIcon,
  LockSimpleIcon,
  PhoneIcon,
  StarIcon,
  TagSimpleIcon,
  UserIcon,
  WhatsappLogoIcon,
  XCircleIcon,
} from "@/components/ui/icon";
import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { Kbd } from "@/components/ui/kbd";
import { Listbox, type ListboxOption } from "@/components/ui/listbox";
import { TagDot } from "@/components/ui/tag-picker";
import { Text } from "@/components/ui/text";
import { Tooltip } from "@/components/ui/tooltip";
/* A ficha segue a do contato do WhatsApp, que segue a do lead: as classes vêm de lá para as três andarem juntas. */
import profile from "@/features/crm/components/opportunity-profile.module.css";
import composer from "@/features/inbox/components/composer.module.css";
import panel from "@/features/inbox/components/contact-panel.module.css";
import inbox from "@/features/inbox/components/inbox.module.css";
import thread from "@/features/inbox/components/thread.module.css";
import { useTabList } from "@/hooks/use-tab-list";
import { cx } from "@/lib/utils/cx";
import { channelLabels, dateLabel, dateTimeLabel, groupLabels, groupOf, serviceLabels, themeLabel, timeLabel, treatmentIsOpen, treatmentLabels, treatmentOrder } from "../labels";
import { addTreatmentEvent, setTreatmentOwner, setTreatmentStatus, slaOf } from "../treatments";
import type { Answer, NpsClient, NpsGroup, NpsMember, NpsResponse, Question, Survey, Treatment, TreatmentStatus } from "../types";
import { ScoreBubble } from "./parts";
import styles from "./responses.module.css";

const firstName = (name: string) => name.split(" ")[0];

function quickReplies(name: string, project: string, group: NpsGroup) {
  const who = firstName(name);
  return [
    { id: "sorry", label: "Pedido de desculpas", text: `Oi, ${who}! Lemos a sua avaliação do ${project} e sentimos muito pelo que aconteceu. Podemos conversar para entender melhor e corrigir?` },
    { id: "understand", label: "Entender o que pesou", text: `Oi, ${who}! Obrigado pela avaliação. Queremos entender o que faltou para o ${project} ser nota 10. Pode contar um pouco mais?` },
    { id: "adjust", label: "Oferecer ajuste sem custo", text: `${who}, como forma de corrigir, gostaríamos de fazer os ajustes no ${project} sem custo nas próximas duas semanas.` },
    group === "promoter"
      ? { id: "testimonial", label: "Pedir depoimento", text: `${who}, que bom que gostou! Se puder, deixe um depoimento curto: ele vai para o nosso portfólio com o ${project}.` }
      : { id: "thanks", label: "Agradecer o retorno", text: `${who}, obrigado pelo retorno. Já passamos para a equipe e vamos melhorar.` },
  ];
}

const HistoryButton = styled.button`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: var(--space-2);
  align-items: center;
  width: 100%;
  min-height: var(--touch-target);
  padding: var(--space-1) var(--space-2);
  font-family: var(--font-body);
  font-size: var(--text-footnote);
  color: var(--color-label);
  text-align: start;
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: var(--radius-md);

  & > span:nth-of-type(2) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  & time {
    font-size: var(--text-caption-1);
    color: var(--color-label-tertiary);
  }

  &:hover:not(:disabled),
  &[aria-current="true"] {
    background-color: var(--color-fill-quaternary);
  }

  &:disabled {
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
`;

function AnswerValue({ question, value }: { question: Question; value: Answer | undefined }) {
  if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) return <span className={styles.muted}>Sem resposta</span>;
  if (question.kind === "nps" && typeof value === "number") return <ScoreBubble score={value} size="sm" />;
  if (question.kind === "stars" && typeof value === "number")
    return (
      <span className={styles.starsValue} aria-label={`${value} de 5 estrelas`}>
        {Array.from({ length: 5 }, (_, index) => (
          <StarIcon key={index} weight={index < value ? "fill" : "regular"} aria-hidden="true" />
        ))}
      </span>
    );
  if (typeof value === "boolean") return <span>{value ? "Sim" : "Não"}</span>;
  if (Array.isArray(value)) return <span>{value.join(", ")}</span>;
  return <span>{String(value)}</span>;
}

/** Ao resolver, a pergunta do desfecho: o cliente saiu satisfeito ou não. É o que mede a recuperação. */
export function ResolveDialog({ open, name, onClose, onResolve }: { open: boolean; name: string; onClose: () => void; onResolve: (recovered: boolean) => void }) {
  return (
    <Dialog open={open} onClose={onClose} label="Resolver a tratativa" size="sm" surface="solid">
      <DialogHeader title={`Como terminou com ${firstName(name)}?`} description="É o que mede a recuperação dos detratores." onClose={onClose} />
      <div className={styles.resolve}>
        <Button variant="outline" fullWidth iconStart={<CheckCircleIcon weight="fill" style={{ color: "var(--sys-green)" }} />} onClick={() => onResolve(true)}>
          Recuperado, saiu satisfeito
        </Button>
        <Button variant="outline" fullWidth iconStart={<XCircleIcon weight="fill" style={{ color: "var(--sys-red)" }} />} onClick={() => onResolve(false)}>
          Segue insatisfeito
        </Button>
      </div>
    </Dialog>
  );
}
export type ResponseThreadProps = {
  response: NpsResponse;
  client: NpsClient | undefined;
  survey: Survey | undefined;
  treatment: Treatment | null;
  team: NpsMember[];
  now: string;
  /** Na caixa de respostas, o recolher da lista, como na conversa do WhatsApp. Sem ele, o botão não aparece. */
  listClosed?: boolean;
  onToggleList?: () => void;
  /** O voltar para a lista, só onde a lista e o atendimento não cabem lado a lado. */
  onBack?: () => void;
  /** O abrir e fechar da ficha, no canto do topo. */
  panelOpen?: boolean;
  onTogglePanel?: () => void;
  /** Depois das ações: o que quem abre o atendimento numa janela precisa (a ficha, o fechar). */
  trailing?: ReactNode;
  /** Sem ele, a resposta sem tratativa não oferece começar uma. */
  onStart?: () => void;
  onTreatment: (treatment: Treatment) => void;
};

type Line = { key: string; node: ReactNode; team: boolean };

/**
 * O atendimento de uma resposta no desenho da conversa do WhatsApp (2026-12-06, a pedido: "na mesma pegada"): o topo
 * com quem é, a situação e as ações, a resposta do cliente num balão sobre o fundo pontilhado, os contatos e as notas
 * da equipe do outro lado e as mudanças de situação em avisos no meio. No pé, a barra de registrar, com a nota interna,
 * as respostas prontas e o atalho do WhatsApp. Os tons, o fio e os balões são os da caixa de entrada.
 */
export function ResponseThread({ response, client, survey, treatment, team, now, listClosed = false, onToggleList, onBack, panelOpen = false, onTogglePanel, trailing, onStart, onTreatment }: ResponseThreadProps) {
  const { toast } = useToast();
  const [note, setNote] = useState(false);
  const [text, setText] = useState("");
  const [resolving, setResolving] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const group = groupOf(response.score);
  const name = client?.contact.name ?? "Cliente";
  const project = client?.project.name ?? "projeto";
  const phone = client?.contact.phone.replace(/\D/g, "") ?? "";
  const closed = treatment !== null && !treatmentIsOpen(treatment.status);
  const owner = team.find((member) => member.id === treatment?.ownerId) ?? null;
  const sla = treatment ? slaOf(treatment, now) : null;
  const eventCount = treatment?.events.length ?? 0;

  /* O atendimento abre no fim e desce junto quando entra um registro novo. */
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [eventCount, response.id]);

  const stamp = () => new Date().toISOString();
  const focusField = () => window.setTimeout(() => field.current?.focus(), 0);

  const send = () => {
    if (!treatment || text.trim().length < 3) return;
    onTreatment(addTreatmentEvent(treatment, note ? "note" : "contact", text, stamp()));
    setText("");
    toast({ title: note ? "Nota registrada" : "Contato registrado", description: "Já está na linha do tempo da tratativa.", tone: "success", feedback: false });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  const move = (status: TreatmentStatus) => {
    if (!treatment || status === treatment.status) return;
    if (status === "resolved") return setResolving(true);
    onTreatment(setTreatmentStatus(treatment, status, stamp()));
  };

  /* A linha do tempo em dias. O rabinho do balão vai só no primeiro de cada bloco do mesmo lado, como na conversa. */
  const days: { key: string; lines: Line[] }[] = [];
  const push = (at: string, line: Line) => {
    const key = dateLabel(at);
    const last = days.at(-1);
    if (last?.key === key) last.lines.push(line);
    else days.push({ key, lines: [line] });
  };
  const system = (key: string, content: ReactNode) => (
    <div key={key} className={thread.system}>
      <span>{content}</span>
    </div>
  );

  push(response.answeredAt, {
    key: "survey",
    team: false,
    node: system("survey", `${survey?.name ?? "Pesquisa"} respondida ${{ email: "por e-mail", whatsapp: "pelo WhatsApp", link: "pelo link aberto" }[response.channel]} às ${timeLabel(response.answeredAt)}`),
  });
  push(response.answeredAt, {
    key: "answer",
    team: false,
    node: (
      <div key="answer" className={thread.row} data-first="">
        <div className={thread.bubble} data-first="">
          <span className={styles.bubbleScore}>
            <ScoreBubble score={response.score} size="sm" />
            Nota {response.score}, {groupLabels[group].label.toLowerCase()}
          </span>
          <p className={thread.text}>
            {response.comment || <em className={styles.muted}>Não deixou comentário.</em>}
            {response.themes.length === 0 && <span className={thread.spacer} aria-hidden="true" />}
          </p>
          {response.themes.length > 0 && (
            <span className={styles.themes}>
              {response.themes.map((theme) => (
                <Badge key={theme} size="sm" variant="outline" tone={group === "promoter" ? "success" : "danger"}>
                  {themeLabel(theme)}
                </Badge>
              ))}
              <time className={styles.themeTime} dateTime={response.answeredAt}>
                {timeLabel(response.answeredAt)}
              </time>
            </span>
          )}
          {response.themes.length === 0 && <span className={thread.meta}>{timeLabel(response.answeredAt)}</span>}
        </div>
      </div>
    ),
  });
  for (const item of treatment?.events ?? []) {
    if (item.kind === "contact" || item.kind === "note") {
      push(item.at, { key: item.id, team: true, node: null });
    } else {
      push(item.at, { key: item.id, team: false, node: system(item.id, <>{item.text} <time dateTime={item.at}>{timeLabel(item.at)}</time></>) });
    }
  }

  const events = new Map((treatment?.events ?? []).map((item) => [item.id, item]));
  const teamBubble = (id: string, first: boolean) => {
    const item = events.get(id);
    if (!item) return null;
    const isNote = item.kind === "note";
    return (
      <div key={id} className={thread.row} data-out="" data-first={first || undefined}>
        <div className={thread.bubble} data-tone={isNote ? "note" : "agent"} data-first={first || undefined}>
          <span className={thread.bubbleAuthor}>
            {isNote ? <LockSimpleIcon weight="fill" aria-hidden="true" /> : <PhoneIcon aria-hidden="true" />}
            {item.by} {isNote ? "anotou para a equipe" : "registrou um contato"}
          </span>
          <p className={thread.text}>
            {item.text}
            <span className={thread.spacer} aria-hidden="true" />
          </p>
          <span className={thread.meta}>{timeLabel(item.at)}</span>
        </div>
      </div>
    );
  };

  const ownerOptions: ListboxOption<string>[] = [
    {
      value: "",
      label: "Sem responsável",
      media: (
        <span className={thread.noAssignee} aria-hidden="true">
          <UserIcon />
        </span>
      ),
    },
    ...team.map((member) => ({ value: member.id, label: member.name, media: <Avatar name={member.name} seed={member.id} size="xs" /> })),
  ];

  const moreSections: DropdownSection[] = [
    ...(treatment
      ? [
          {
            id: "status",
            label: "Mover para",
            items: treatmentOrder.map((status) => ({
              id: status,
              label: treatmentLabels[status].label,
              selected: status === treatment.status,
              media: <span className={styles.dot} style={{ "--tone": treatmentLabels[status].color } as CSSProperties} />,
              onSelect: () => move(status),
            })),
          },
        ]
      : onStart
        ? [{ id: "start", items: [{ id: "start", label: "Iniciar atendimento", icon: HandshakeIcon, onSelect: onStart }] }]
        : []),
    ...(phone ? [{ id: "channel", items: [{ id: "whatsapp", label: "Conversar no WhatsApp", icon: WhatsappLogoIcon, href: `https://wa.me/55${phone}` as const }] }] : []),
  ];

  const badge = treatment ? (
    <Badge size="sm" tone={sla && (sla.tone === "danger" || sla.tone === "warning") ? sla.tone : "neutral"} title={sla ? `${treatmentLabels[treatment.status].description} ${sla.label}.` : undefined}>
      {treatmentLabels[treatment.status].label}
    </Badge>
  ) : (
    <Badge size="sm" tone={groupLabels[group].tone}>
      {groupLabels[group].label}
    </Badge>
  );

  return (
    <section className={cx(inbox.palette, inbox.thread)} aria-label={`Atendimento de ${name}`}>
      <header className={thread.head}>
        {onToggleList && (
          <span className={thread.listToggle}>
            <IconButton label={listClosed ? "Mostrar a lista de respostas" : "Recolher a lista de respostas"} variant="ghost" size="sm" aria-pressed={listClosed} onClick={onToggleList}>
              {listClosed ? <CaretRightIcon /> : <CaretLeftIcon />}
            </IconButton>
          </span>
        )}
        {onBack && (
          <span className={thread.back}>
            <IconButton label="Voltar para a lista" variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeftIcon />
            </IconButton>
          </span>
        )}
        <Avatar name={name} seed={response.clientId} size="sm" />
        <span className={thread.name}>
          <span className={thread.title}>
            <strong>{name}</strong>
            {badge}
          </span>
          <span className={thread.subline}>{[client?.contact.company, project].filter(Boolean).join(", ")}</span>
        </span>

        <div className={thread.actions}>
          {treatment && (
            <span className={cx(thread.assignee, thread.optional)} title={owner ? `Responsável: ${owner.name}` : "Sem responsável"}>
              <Listbox
                label="Responsável pela tratativa"
                value={treatment.ownerId ?? ""}
                options={ownerOptions}
                iconOnly
                icon={owner ? <Avatar name={owner.name} seed={owner.id} size="xs" /> : <UserIcon />}
                searchable
                searchPlaceholder="Buscar pessoa da equipe"
                emptyLabel="Ninguém da equipe com esse nome."
                onChange={(id) => onTreatment(setTreatmentOwner(treatment, team.find((member) => member.id === id) ?? null, stamp()))}
              />
            </span>
          )}
          {moreSections.length > 0 && <DropdownMenu label="Mais ações" triggerLabel="Mais ações do atendimento" icon={<DotsThreeIcon />} size="sm" searchable={false} sections={moreSections} />}
          {onTogglePanel && (
            <IconButton label={panelOpen ? "Esconder a ficha da resposta" : "Mostrar a ficha da resposta"} variant="ghost" size="sm" aria-pressed={panelOpen} onClick={onTogglePanel}>
              {panelOpen ? <CaretRightIcon /> : <CaretLeftIcon />}
            </IconButton>
          )}
          {trailing}
        </div>
      </header>

      <div className={thread.body}>
        <div className={thread.messages} ref={scroller}>
          {days.map((day) => (
            <section key={day.key} className={thread.dayGroup} aria-label={day.key}>
              <div className={thread.day}>
                <span>{day.key}</span>
              </div>
              {day.lines.map((line, index) => (line.team ? teamBubble(line.key, !day.lines[index - 1]?.team) : line.node))}
            </section>
          ))}
        </div>
      </div>

      <div className={composer.composer}>
        {!treatment || closed ? (
          <div className={composer.closedStrip}>
            {treatment ? <CheckCircleIcon weight="fill" aria-hidden="true" /> : <HandshakeIcon weight="fill" aria-hidden="true" />}
            <span>
              {!treatment
                ? group === "detractor"
                  ? `Detrator sem atendimento: vale falar com ${firstName(name)} logo.`
                  : group === "passive"
                    ? "Neutro: um contato pode virar a próxima nota em promotor."
                    : "Promotor: agradeça e convide para um depoimento."
                : treatment.status === "resolved"
                  ? treatment.recovered
                    ? "Encerrada: cliente recuperado."
                    : "Encerrada: o cliente segue insatisfeito."
                  : "Encerrada sem retorno do cliente."}
            </span>
            {!treatment
              ? onStart && (
                  <Button size="sm" variant="secondary" radius="md" onClick={onStart}>
                    Iniciar atendimento
                  </Button>
                )
              : (
                  <Button size="sm" variant="secondary" radius="md" onClick={() => move("contacted")}>
                    Reabrir
                  </Button>
                )}
          </div>
        ) : (
          <div className={composer.box} data-note={note || undefined}>
            <textarea
              ref={field}
              rows={2}
              value={text}
              maxLength={600}
              className={composer.field}
              placeholder={note ? "Nota interna: só a equipe vê" : `O que foi falado com ${firstName(name)}`}
              aria-label={note ? "Nota interna" : "Registro do contato"}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={onKeyDown}
            />
            <div className={composer.tools}>
              <div className={composer.toolGroup}>
                <Tooltip content={note ? "Voltar para registro de contato" : "Nota interna: só a equipe vê"}>
                  <IconButton
                    label={note ? "Nota interna ligada" : "Escrever nota interna"}
                    variant="ghost"
                    size="sm"
                    className={composer.tool}
                    data-on={note || undefined}
                    aria-pressed={note}
                    onClick={() => {
                      setNote((value) => !value);
                      focusField();
                    }}
                  >
                    <LockSimpleIcon weight={note ? "fill" : "regular"} />
                  </IconButton>
                </Tooltip>
                <span className={composer.toolDivider} aria-hidden="true" />
                <DropdownMenu
                  label="Respostas prontas"
                  triggerLabel="Respostas prontas"
                  icon={<LightningIcon />}
                  size="sm"
                  searchable={false}
                  sections={[
                    {
                      id: "ready",
                      label: "Usar no campo",
                      items: quickReplies(name, project, group).map((reply) => ({
                        id: reply.id,
                        label: reply.label,
                        icon: ChatTextIcon,
                        onSelect: () => {
                          setNote(false);
                          setText(reply.text);
                          focusField();
                        },
                      })),
                    },
                  ]}
                />
                {phone && (
                  <Tooltip content="Abrir no WhatsApp com este texto">
                    <IconButton label="Abrir no WhatsApp com este texto" variant="ghost" size="sm" className={composer.tool} href={`https://wa.me/55${phone}?text=${encodeURIComponent(text.trim() || `Oi, ${firstName(name)}! Aqui é do estúdio.`)}`} target="_blank" rel="noreferrer">
                      <WhatsappLogoIcon />
                    </IconButton>
                  </Tooltip>
                )}
              </div>
              <div className={composer.toolGroup}>
                <span className={composer.hints} aria-hidden="true">
                  <span>
                    <Kbd>Enter</Kbd> {note ? "salva a nota" : "registra"}
                  </span>
                  <span>
                    <Kbd>Shift</Kbd> + <Kbd>Enter</Kbd> quebra linha
                  </span>
                </span>
                <IconButton label={note ? "Salvar a nota" : "Registrar o contato"} variant="primary" size="sm" radius="md" disabled={text.trim().length < 3} onClick={send}>
                  <ArrowUpIcon />
                </IconButton>
              </div>
            </div>
          </div>
        )}
      </div>

      {treatment && (
        <ResolveDialog
          open={resolving}
          name={name}
          onClose={() => setResolving(false)}
          onResolve={(recovered) => {
            setResolving(false);
            onTreatment(setTreatmentStatus(treatment, "resolved", stamp(), recovered));
          }}
        />
      )}
    </section>
  );
}

type ProfileTab = "main" | "answers" | "history";

const PROFILE_TABS: { value: ProfileTab; label: string; icon: typeof IdentificationCardIcon }[] = [
  { value: "main", label: "Principal", icon: IdentificationCardIcon },
  { value: "answers", label: "Respostas", icon: ListChecksIcon },
  { value: "history", label: "Avaliações", icon: ClockCounterClockwiseIcon },
];

const PROFILE_TAB_VALUES = PROFILE_TABS.map((tab) => tab.value);

/** Uma linha da ficha, na receita da ficha do contato: o rótulo apagado à esquerda e o valor à direita. */
function Fact({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className={profile.field}>
      <dt title={label}>{label}</dt>
      <dd>
        <span className={profile.static} data-empty={!children || undefined}>
          {children || "Sem dado"}
        </span>
      </dd>
    </div>
  );
}

export type ResponseProfileProps = {
  response: NpsResponse;
  client: NpsClient | undefined;
  survey: Survey | undefined;
  history: NpsResponse[];
  treatment?: Treatment | null;
  team?: NpsMember[];
  now?: string;
  /** Sem ele, a etapa da tratativa só se lê. */
  onTreatment?: (treatment: Treatment) => void;
  onSelect?: (id: string) => void;
  /** Sem ele, o fechar não aparece: quem abre a ficha numa janela já tem o fechar dela. */
  onClose?: () => void;
};

/**
 * A ficha da resposta no mesmo modelo da ficha do contato do WhatsApp e do Instagram (2026-12-06, a pedido: "precisa
 * seguir o mesmo modelo, padrão"), com as classes da ficha do lead: o topo escuro com o nome e as ações, a referência
 * do projeto copiável com o grupo e os temas em etiquetas, a tratativa no lugar do funil (a etapa e a barra que move)
 * e, em abas de pasta, a ficha, as respostas da pesquisa e as outras avaliações do cliente.
 */
export function ResponseProfile({ response, client, survey, history, treatment = null, team = [], now, onTreatment, onSelect, onClose }: ResponseProfileProps) {
  const { toast } = useToast();
  const [tab, setTab] = useState<ProfileTab>("main");
  const [hoverStep, setHoverStep] = useState<number | null>(null);
  const [resolving, setResolving] = useState(false);
  const tabs = useTabList(PROFILE_TAB_VALUES, tab, setTab);
  const group = groupOf(response.score);
  const name = client?.contact.name ?? "Cliente";
  const phone = client?.contact.phone.replace(/\D/g, "") ?? "";
  const owner = team.find((member) => member.id === treatment?.ownerId) ?? null;
  const sla = treatment && now ? slaOf(treatment, now) : null;
  const stepIndex = treatment ? treatmentOrder.indexOf(treatment.status) : -1;
  const reference = client?.project.reference;

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: `${label} copiado`, description: value, tone: "success", feedback: false });
    } catch {
      toast({ title: "Não deu para copiar", description: value, tone: "warning" });
    }
  };

  const move = (status: TreatmentStatus) => {
    if (!treatment || !onTreatment || status === treatment.status) return;
    if (status === "resolved") return setResolving(true);
    onTreatment(setTreatmentStatus(treatment, status, new Date().toISOString()));
  };

  const actions = [
    ...(reference ? [{ id: "reference", label: "Copiar o código do projeto", icon: CopyIcon, onSelect: () => void copy(reference, "Código") }] : []),
    ...(client?.contact.email ? [{ id: "email", label: "Copiar e-mail", icon: CopyIcon, onSelect: () => void copy(client.contact.email, "E-mail") }] : []),
    ...(client?.contact.phone ? [{ id: "phone", label: "Copiar telefone", icon: CopyIcon, onSelect: () => void copy(client.contact.phone, "Telefone") }] : []),
    ...(phone ? [{ id: "whatsapp", label: "Conversar no WhatsApp", icon: WhatsappLogoIcon, href: `https://wa.me/55${phone}` as const }] : []),
  ];

  return (
    <aside className={cx(panel.panel, profile.profile, profile.compact)} aria-label={`Ficha da resposta de ${name}`}>
      <header className={profile.head}>
        <div className={profile.titleRow}>
          {onClose && (
            <IconButton label="Fechar a ficha" variant="ghost" size="sm" className={profile.headButton} onClick={onClose}>
              <CaretLeftIcon />
            </IconButton>
          )}
          <span className={profile.name}>
            <Text as="h2" variant="title3" weight="semibold">
              {name}
            </Text>
          </span>
          {actions.length > 0 && <DropdownMenu label="Ações da resposta" triggerLabel={`Mais ações de ${name}`} icon={<DotsThreeIcon />} size="sm" searchable={false} sections={[{ id: "actions", items: actions }]} />}
        </div>

        {/* O código do projeto no lugar do código do lead, copiável, e o grupo da nota e os temas em etiquetas. */}
        <div className={profile.tagRow}>
          {reference && (
            <button type="button" className={profile.number} title="Copiar o código do projeto" onClick={() => void copy(reference, "Código")}>
              {reference}
            </button>
          )}
          {[{ id: "group", label: `Nota ${response.score}, ${groupLabels[group].label.toLowerCase()}`, hue: groupLabels[group].color }, ...response.themes.map((theme) => ({ id: theme, label: themeLabel(theme), hue: group === "promoter" ? "var(--sys-green)" : "var(--sys-red)" }))].map((tag) => (
            <span key={tag.id} className={profile.tag} style={{ "--tag": tag.hue } as CSSProperties}>
              <span className={profile.tagIcon} aria-hidden="true">
                <TagSimpleIcon weight="fill" />
              </span>
              {tag.label}
            </span>
          ))}
        </div>

        <div className={profile.funnel}>
          <span className={profile.funnelName}>Tratativa</span>
          {treatment && onTreatment ? (
            <DropdownMenu
              label="Mover de etapa"
              triggerLabel={`Etapa: ${treatmentLabels[treatment.status].label}. Mover de etapa`}
              searchable={false}
              triggerContent={
                <span className={profile.stage}>
                  <strong>{treatmentLabels[treatment.status].label}</strong>
                  <CaretDownIcon aria-hidden="true" />
                </span>
              }
              sections={[
                {
                  id: "steps",
                  label: "Tratativa",
                  items: treatmentOrder.map((status, index) => ({
                    id: status,
                    label: treatmentLabels[status].label,
                    suffix: status === treatment.status ? "Atual" : `${index + 1} de ${treatmentOrder.length}`,
                    selected: status === treatment.status,
                    media: <TagDot hue={treatmentLabels[status].color} />,
                    onSelect: () => move(status),
                  })),
                },
              ]}
            />
          ) : (
            <span className={profile.stage}>
              <strong>{treatment ? treatmentLabels[treatment.status].label : "Sem atendimento"}</strong>
            </span>
          )}
          {/* A barra das etapas também move, como a do funil: passar o mouse mostra o nome e o clique leva para lá. */}
          <div className={profile.progress} role="group" aria-label={treatment ? `Etapa ${stepIndex + 1} de ${treatmentOrder.length}. Mover para outra etapa` : "Sem atendimento"} onPointerLeave={() => setHoverStep(null)}>
            {treatmentOrder.map((status, index) => (
              <button
                key={status}
                type="button"
                className={profile.step}
                disabled={!treatment || !onTreatment}
                data-on={index <= (hoverStep ?? stepIndex) || undefined}
                data-current={index === stepIndex || undefined}
                style={{ "--tone": treatmentLabels[status].color } as CSSProperties}
                aria-label={index === stepIndex ? `${treatmentLabels[status].label}, etapa atual` : `Mover para ${treatmentLabels[status].label}`}
                aria-current={index === stepIndex ? "step" : undefined}
                onPointerEnter={() => setHoverStep(index)}
                onFocus={() => setHoverStep(index)}
                onBlur={() => setHoverStep(null)}
                onClick={() => move(status)}
              />
            ))}
          </div>
          <span className={profile.stepHint} aria-hidden="true" data-visible={(treatment && hoverStep !== null && hoverStep !== stepIndex) || undefined}>
            {treatment && hoverStep !== null && hoverStep !== stepIndex ? `Mover para ${treatmentLabels[treatmentOrder[hoverStep]].label}` : " "}
          </span>
        </div>

        <div className={profile.sections} aria-label="Seções da ficha" {...tabs.listProps}>
          {PROFILE_TABS.map(({ value, label, icon: Glyph }) => (
            <button key={value} type="button" id={`resposta-aba-${value}`} aria-controls={`resposta-painel-${value}`} className={profile.section} {...tabs.tabProps(value)} onClick={() => setTab(value)}>
              <Glyph weight={tab === value ? "duotone" : "regular"} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </header>

      <div key={tab} className={profile.body} role="tabpanel" data-reveal="" id={`resposta-painel-${tab}`} aria-labelledby={`resposta-aba-${tab}`}>
        {tab === "main" && (
          <dl className={profile.fields}>
            <Fact label="Responsável">
              {owner && (
                <span className={panel.person}>
                  <Avatar name={owner.name} seed={owner.id} size="xs" />
                  {owner.name}
                </span>
              )}
            </Fact>
            <Fact label="Prazo">{sla?.label}</Fact>
            <Fact label="Pesquisa">{survey?.name}</Fact>
            <Fact label="Canal">{channelLabels[response.channel]}</Fact>
            <Fact label="Enviada em">{response.sentAt ? dateTimeLabel(response.sentAt) : "Link aberto"}</Fact>
            <Fact label="Respondida em">{dateTimeLabel(response.answeredAt)}</Fact>
            <Fact label="Projeto">{client?.project.name}</Fact>
            <Fact label="Serviço">{client ? serviceLabels[client.project.service].label : undefined}</Fact>
            <Fact label="Empresa">{client?.contact.company}</Fact>
            <Fact label="E-mail">
              {client?.contact.email && (
                <a className={profile.link} href={`mailto:${client.contact.email}`}>
                  {client.contact.email}
                </a>
              )}
            </Fact>
            <Fact label="Telefone">
              {phone && (
                <a className={profile.link} href={`https://wa.me/55${phone}`} target="_blank" rel="noreferrer">
                  {client?.contact.phone}
                </a>
              )}
            </Fact>
          </dl>
        )}

        {tab === "answers" && (
          <ol className={styles.answers}>
            {(survey?.questions ?? []).map((question) => (
              <li key={question.id}>
                <span>{question.kind === "stars" ? question.aspect : question.title}</span>
                <AnswerValue question={question} value={response.answers[question.id]} />
              </li>
            ))}
          </ol>
        )}

        {tab === "history" && (
          <ul className={styles.history}>
            {history.map((item) => (
              <li key={item.id}>
                <HistoryButton type="button" aria-current={item.id === response.id || undefined} disabled={!onSelect} onClick={() => onSelect?.(item.id)}>
                  <ScoreBubble score={item.score} size="sm" />
                  <span>{item.comment || "Sem comentário"}</span>
                  <time dateTime={item.answeredAt}>{dateLabel(item.answeredAt)}</time>
                </HistoryButton>
              </li>
            ))}
          </ul>
        )}
      </div>

      {treatment && onTreatment && (
        <ResolveDialog
          open={resolving}
          name={name}
          onClose={() => setResolving(false)}
          onResolve={(recovered) => {
            setResolving(false);
            onTreatment(setTreatmentStatus(treatment, "resolved", new Date().toISOString(), recovered));
          }}
        />
      )}
    </aside>
  );
}
