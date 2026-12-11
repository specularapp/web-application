import { Fragment, type ReactNode } from "react";
import sidebar from "@/components/layout/sidebar/sidebar.module.css";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import kanban from "@/components/ui/kanban/kanban.module.css";
import editor from "@/features/automations/components/automation-editor.module.css";
import composer from "@/features/inbox/components/composer.module.css";
import inbox from "@/features/inbox/components/inbox.module.css";
import thread from "@/features/inbox/components/thread.module.css";
import taskCard from "@/features/tasks/components/task-card.module.css";
import {
  ArrowUpRightIcon,
  BellIcon,
  BriefcaseIcon,
  BrowserIcon,
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CaretUpDownIcon,
  ChartLineUpIcon,
  ChatTextIcon,
  ChatsCircleIcon,
  CheckCircleIcon,
  CheckIcon,
  ChecksIcon,
  CodeIcon,
  CurrencyCircleDollarIcon,
  DatabaseIcon,
  DeviceMobileIcon,
  DotsThreeIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  FolderSimpleIcon,
  FunnelIcon,
  HashIcon,
  HeartIcon,
  InstagramLogoIcon,
  KanbanIcon,
  LightningIcon,
  ListChecksIcon,
  LockIcon,
  LockSimpleIcon,
  LockSimpleOpenIcon,
  MagnifyingGlassIcon,
  MegaphoneIcon,
  NotePencilIcon,
  PackageIcon,
  PaperPlaneRightIcon,
  PaperclipIcon,
  UserSwitchIcon,
  ReceiptIcon,
  RobotIcon,
  SealCheckIcon,
  ShieldCheckIcon,
  ShoppingCartIcon,
  SidebarSimpleIcon,
  SignatureIcon,
  SlidersHorizontalIcon,
  SmileyIcon,
  SquaresFourIcon,
  StarIcon,
  UserPlusIcon,
  UsersThreeIcon,
  WebhooksLogoIcon,
  WhatsappLogoIcon,
  ArrowLeftIcon,
  CircleDashedIcon,
  ClipboardTextIcon,
  FlaskIcon,
  FlowArrowIcon,
  PlusIcon,
  SparkleIcon,
  type Icon,
} from "@/components/ui/icon";
import { company } from "@/lib/company";
import { cx } from "@/lib/utils/cx";
import type { AreaId } from "../base";
import type { ChannelIcon, ModuleIcon, SiteCopy, TeamIcon, Tone } from "../content";
import styles from "./site-mocks.module.css";

/**
 * As telas vivas do site público: pedaços do sistema desenhados em HTML e CSS, com dados de exemplo, no lugar de
 * captura de tela. Cada uma traz os atributos `data-*` que o `SiteMotion` anima em sequência (as mensagens que
 * chegam, o fluxo que se desenha, os balões do diagrama). São enfeite: quem lê com leitor de tela já tem o título e
 * o texto do cartão, então tudo aqui fica fora da árvore de acessibilidade.
 */

/** O que as telas trazem escrito, no idioma da página. */
type Mocks = SiteCopy["mocks"];

const Face = ({ name }: { name: string }) => <Avatar name={name} size="xs" className={styles.face} />;

/** Os três pontos de quem está digitando. */
function Typing({ className }: { className?: string }) {
  return (
    <span className={cx(styles.typing, className)} data-typing="">
      <i />
      <i />
      <i />
    </span>
  );
}

function Message({ name, time, children, mine }: { name: string; time: string; children: ReactNode; mine?: boolean }) {
  return (
    <div className={styles.message} data-mine={mine || undefined} data-seq="">
      <Face name={name} />
      <div>
        <p className={styles.messageHead}>
          <strong>{name}</strong>
          <span>{time}</span>
        </p>
        <p className={styles.messageText}>{children}</p>
      </div>
    </div>
  );
}

const Event = ({ children }: { children: ReactNode }) => (
  <p className={styles.event} data-seq="">
    {children}
  </p>
);

type AppNavId = keyof Mocks["app"]["nav"];
type Scene = "chat" | "tasks" | "flows";
type AppNavItem = { id: AppNavId; icon: Icon; children?: { id: AppNavId; icon: Icon }[]; folder?: boolean; drill?: boolean; scene?: Scene };

/* O menu lateral do aplicativo, nos grupos, na ordem e com os ícones de `components/layout/nav.ts`. As conversas
   estão abertas, com o WhatsApp marcado: é a tela que a prévia mostra. */
const appNav: AppNavItem[][] = [
  [
    { id: "dashboard", icon: SquaresFourIcon },
    {
      id: "messages",
      icon: ChatsCircleIcon,
      scene: "chat",
      children: [
        { id: "whatsapp", icon: WhatsappLogoIcon },
        { id: "broadcasts", icon: MegaphoneIcon },
        { id: "segments", icon: UsersThreeIcon },
        { id: "templates", icon: ChatTextIcon },
        { id: "instagram", icon: InstagramLogoIcon },
      ],
    },
    { id: "tasks", icon: ListChecksIcon, drill: true, scene: "tasks" },
    { id: "projects", icon: BriefcaseIcon, folder: true },
  ],
  [
    { id: "funnel", icon: FunnelIcon, folder: true },
    { id: "commercial", icon: ShoppingCartIcon, folder: true },
  ],
  [{ id: "records", icon: DatabaseIcon, folder: true }],
  [
    { id: "marketing", icon: EnvelopeSimpleIcon, folder: true },
    { id: "satisfaction", icon: HeartIcon, folder: true },
  ],
  [
    { id: "finance", icon: CurrencyCircleDollarIcon, folder: true },
    { id: "stock", icon: PackageIcon, folder: true },
    {
      id: "automation",
      icon: LightningIcon,
      scene: "flows",
      children: [
        { id: "automations", icon: FlowArrowIcon },
        { id: "ai", icon: SparkleIcon },
      ],
    },
  ],
];

/** Quem está usando o sistema na prévia: a pessoa da equipe que conversa com a cliente. */
const AGENT = "Camila Reis";

/** A hora e os dois tiques de lida, no canto do balão, como na conversa de verdade. */
function Meta({ time, out }: { time: string; out?: boolean }) {
  return (
    <span className={thread.meta}>
      <time>{time}</time>
      {out && <ChecksIcon data-read="" />}
    </span>
  );
}

/** Uma mensagem com as classes da conversa real: o balão do contato à esquerda, o da equipe à direita, em azul. */
function Bubble({ time, out, children }: { time: string; out?: boolean; children: ReactNode }) {
  return (
    <div className={thread.row} data-out={out || undefined} data-first="" data-seq="">
      <div className={thread.bubble} data-tone={out ? "agent" : undefined} data-first="">
        <p className={thread.text}>
          {children}
          <span className={thread.spacer} data-out={out || undefined} />
        </p>
        <Meta time={time} out={out} />
      </div>
    </div>
  );
}

/** O orçamento enviado pela conversa: um balão da equipe com o documento dentro, os itens, o total e o atalho. */
function QuoteBubble({ copy }: { copy: Mocks["quote"] }) {
  return (
    <div className={thread.row} data-out="" data-seq="">
      <div className={cx(thread.bubble, styles.cardBubble)} data-tone="agent">
        <p className={styles.cardHead}>
          <span className={styles.cardIcon}>
            <FileTextIcon weight="fill" />
          </span>
          <span className={styles.grow}>
            <strong>{copy.name}</strong>
            <small>ORC-2026-0005, {copy.sent.toLowerCase()}</small>
          </span>
        </p>
        <div className={styles.cardRows}>
          {copy.items.map(([name, value]) => (
            <p key={name}>
              <span>{name}</span>
              <span>{value}</span>
            </p>
          ))}
          <p>
            <strong>{copy.total}</strong>
            <strong>{copy.value}</strong>
          </p>
        </div>
        <p className={styles.cardAction}>
          {copy.open} <ArrowUpRightIcon />
        </p>
        <Meta time="10:31" out />
      </div>
    </div>
  );
}

/** O contrato que saiu do orçamento aprovado, já assinado pelas duas partes. */
function ContractBubble({ copy }: { copy: Mocks["contract"] }) {
  return (
    <div className={thread.row} data-out="" data-seq="">
      <div className={cx(thread.bubble, styles.cardBubble)} data-tone="agent">
        <p className={styles.cardHead}>
          <span className={styles.cardIcon}>
            <SignatureIcon weight="fill" />
          </span>
          <span className={styles.grow}>
            <strong>{copy.name}</strong>
            <small className={styles.cardSigned}>
              <SealCheckIcon weight="fill" /> {copy.signed}
            </small>
          </span>
          <span className={styles.cardFaces}>
            <Avatar name="Marina Duarte" size="xs" />
            <Avatar name={AGENT} size="xs" />
          </span>
        </p>
        <p className={styles.cardAction}>
          {copy.open} <ArrowUpRightIcon />
        </p>
        <Meta time="10:38" out />
      </div>
    </div>
  );
}

/** O pagamento que caiu: um aviso do sistema no meio da conversa, com o valor, o meio e a parcela. */
function Receipt({ copy }: { copy: Mocks["paid"] }) {
  return (
    <div className={styles.receipt} data-seq="">
      <span className={styles.receiptMark}>
        <CheckIcon weight="bold" />
      </span>
      <span className={styles.grow}>
        <strong>{copy.title}</strong>
        <small>
          {copy.detail}, {copy.step.toLowerCase()}
        </small>
      </span>
      <strong className={styles.receiptValue}>{copy.value}</strong>
      <i className={styles.receiptBar} />
    </div>
  );
}

type TaskPriority = keyof Mocks["app"]["tasks"]["priorities"];

const priorityTone: Record<TaskPriority, "neutral" | "info" | "warning" | "danger"> = { low: "neutral", normal: "info", high: "warning", urgent: "danger" };

/** Um cartão de tarefa com as classes do cartão de verdade (`task-card.module.css`). */
function TaskCard({ app, index, priority, late }: { app: Mocks["app"]; index: number; priority: TaskPriority; late?: boolean }) {
  const { tasks } = app;
  const card = tasks.cards[index];
  return (
    <div className={cx(kanban.inner, styles.taskInner)} data-task-inner="">
      <div className={taskCard.head}>
        <Badge size="sm" tone={priorityTone[priority]}>
          {tasks.priorities[priority]}
        </Badge>
        <span className={taskCard.menu}>
          <IconButton label={tasks.filters} variant="ghost" size="sm">
            <CaretUpDownIcon />
          </IconButton>
        </span>
      </div>
      <p className={taskCard.context}>
        <FolderSimpleIcon className={taskCard.contextIcon} />
        <span className={taskCard.project}>{tasks.project}</span>
        <span className={taskCard.dot}>/</span>
        <span className={taskCard.reference}>TAR-2026-00{21 + index}</span>
      </p>
      <Text as="p" variant="callout" weight="semibold" className={taskCard.title}>
        {card?.title}
      </Text>
      <Text variant="footnote" tone="secondary" className={taskCard.description}>
        {card?.text}
      </Text>
      <div className={taskCard.foot}>
        <span className={taskCard.people}>
          <Avatar name={index % 2 === 0 ? AGENT : "Maya Torres"} size="xs" />
        </span>
        <span className={taskCard.meta}>
          <span className={taskCard.count}>
            <ClipboardTextIcon />
            <Text variant="caption1" tone="inherit">
              {3 + index}
            </Text>
          </span>
          <span className={taskCard.due}>
            <Badge size="sm" tone={late ? "danger" : "neutral"}>
              {tasks.dues[index]}
            </Badge>
          </span>
        </span>
      </div>
    </div>
  );
}

/* As quatro etapas do quadro: o que cada uma mostra e o que anda. O cartão que anda existe duas vezes: onde ele
   sai (`move`) e, fechado, onde ele chega (`slot`); o movimento voa o primeiro até o lugar do segundo e troca. */
const taskColumns: { id: string; hue: string; count: number; cards: { index: number; priority: TaskPriority; late?: boolean; move?: string; slot?: string }[] }[] = [
  { id: "backlog", hue: "gray", count: 2, cards: [{ index: 0, priority: "low" }, { index: 1, priority: "normal" }] },
  { id: "todo", hue: "green", count: 2, cards: [{ index: 2, priority: "high", move: "a" }, { index: 3, priority: "normal" }] },
  { id: "doing", hue: "orange", count: 1, cards: [{ index: 2, priority: "high", slot: "a" }, { index: 4, priority: "urgent", late: true, move: "b" }] },
  { id: "review", hue: "purple", count: 1, cards: [{ index: 4, priority: "urgent", late: true, slot: "b" }, { index: 5, priority: "normal" }] },
];

/** A cena das tarefas: a barra de busca e o quadro por etapa, com as classes do quadro de verdade (`kanban`). */
function TasksScene({ app }: { app: Mocks["app"] }) {
  const { tasks } = app;
  return (
    <div className={cx(styles.appScene, styles.taskScene)} data-scene="tasks">
      <p className={styles.taskBar}>
        <MagnifyingGlassIcon />
        <span>{tasks.search}</span>
        <b>
          <SlidersHorizontalIcon /> {tasks.filters}
        </b>
      </p>
      <div className={cx(kanban.rail, styles.taskRail)}>
        {taskColumns.map((column, position) => (
          <section key={column.id} className={cx(kanban.column, styles.taskColumn)} data-hue={column.hue} data-task-column={column.id}>
            <div className={kanban.head}>
              <div className={kanban.heading}>
                <span className={cx(kanban.stage, styles.taskStage)}>
                  <CircleDashedIcon className={kanban.glyph} />
                  <span className={kanban.name}>{tasks.columns[position]}</span>
                  <span className={kanban.count} data-task-count={column.id}>
                    {column.count}
                  </span>
                </span>
              </div>
              <div className={kanban.tools}>
                <IconButton label={tasks.filters} variant="ghost" size="sm">
                  <CaretUpDownIcon />
                </IconButton>
                <IconButton label={tasks.add} variant="ghost" size="sm">
                  <PlusIcon />
                </IconButton>
              </div>
            </div>
            <div className={cx(kanban.body, styles.taskBody)}>
              <ul className={cx(kanban.list, styles.taskList)}>
                {column.cards.map((card) => (
                  <li key={`${card.index}-${card.slot ?? "card"}`} className={cx(kanban.card, styles.taskCard)} data-task-move={card.move} data-task-slot={card.slot} data-task-card="">
                    <TaskCard app={app} index={card.index} priority={card.priority} late={card.late} />
                  </li>
                ))}
              </ul>
              <span className={kanban.add}>
                <PlusIcon /> {tasks.add}
              </span>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/* Os nós do fluxo, na ordem do texto: o ícone, a cor dele e o lugar no quadro. As ligações dizem de qual nó para
   qual, com o traço no quadro de 1040 por 460 do desenho (as posições dos nós no CSS usam os mesmos números). */
const flowNodes: { icon: Icon; tone: Tone; trigger?: boolean }[] = [
  { icon: SignatureIcon, tone: "green", trigger: true },
  { icon: WhatsappLogoIcon, tone: "green" },
  { icon: ListChecksIcon, tone: "blue" },
  { icon: BellIcon, tone: "amber" },
  { icon: EnvelopeSimpleIcon, tone: "blue" },
  { icon: MegaphoneIcon, tone: "lilac" },
];

const flowEdges = ["M144 150 L243 150", "M352 150 L451 150", "M560 150 L659 150", "M768 150 L867 150", "M560 150 C624 150 596 340 659 340"];

/** A cena dos fluxos: a barra do editor e o quadro com os nós, com as classes do editor de verdade. */
function FlowScene({ app }: { app: Mocks["app"] }) {
  const { flows } = app;
  return (
    <div className={cx(styles.appScene, styles.flowScene)} data-scene="flows">
      <div className={editor.bar}>
        <IconButton label={flows.back} variant="ghost" size="sm">
          <ArrowLeftIcon />
        </IconButton>
        <div className={editor.crumbs}>
          <span className={editor.crumb}>{flows.back}</span>
          <span className={editor.slash}>/</span>
          <strong className={styles.flowName}>{flows.name}</strong>
          <Badge size="sm" tone="success" className={editor.statusBadge}>
            {flows.status}
          </Badge>
        </div>
        <div className={editor.viewTabs}>
          {flows.tabs.map((tab, index) => (
            <span key={tab} className={cx(editor.viewTab, styles.flowTab)} aria-selected={index === 0 ? "true" : undefined}>
              {tab}
            </span>
          ))}
        </div>
        <Text variant="caption1" tone="secondary" className={editor.saveState}>
          {flows.saved}
        </Text>
        <div className={editor.barActions}>
          <span className={styles.flowSwitch}>
            <i />
          </span>
        </div>
      </div>
      <div className={styles.flowCanvas}>
        <div className={styles.flowStage}>
          <svg className={styles.flowEdges} viewBox="0 0 1040 460">
            {flowEdges.map((path, index) => (
              <g key={path}>
                <path className={editor.edgePath} d={path} />
                <path className={styles.flowPulse} d={path} pathLength={1} data-flow-edge={index} />
              </g>
            ))}
          </svg>
          {flowNodes.map((node, index) => (
            <div key={index} className={styles.flowSlot} data-node={index}>
              <div className={cx(editor.node, styles.flowNode)} data-trigger={node.trigger ? "true" : undefined} data-flow-node={index}>
                <span className={cx(editor.runRing, styles.flowRing)} />
                {node.trigger && (
                  <span className={editor.bolt}>
                    <LightningIcon weight="fill" />
                  </span>
                )}
                {!node.trigger && <span className={styles.flowIn} />}
                <node.icon weight="fill" className={cx(editor.nodeGlyph, styles.flowGlyph)} data-tone={node.tone} />
                <span className={styles.flowOut} />
                <span className={cx(editor.nodeStatus, styles.flowStatus)}>
                  <CheckIcon weight="bold" />
                </span>
                <div className={editor.nodeLabel}>
                  <span className={editor.nodeTitle}>{flows.nodes[index]?.title}</span>
                  <span className={editor.nodeSubtitle}>{flows.nodes[index]?.text}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* A prévia do herói é a tela de conversas do Specular, literalmente: a marcação repete a da tela de verdade e
   veste as classes dela (`sidebar.module.css`, `inbox.module.css`, `thread.module.css`, `composer.module.css`) e os
   componentes da casa (botão de ícone, campo, selo, avatar), então os tamanhos e os espaços são os do aplicativo,
   e mudam junto com ele. Só o que é só daqui tem estilo próprio: a janela, a barra do topo e os cartões da venda.
   A janela é `inert`: nada dentro dela recebe foco nem clique. As peças marcadas com `data-seq` entram uma a uma,
   e o ciclo recomeça. Sem movimento, ficam todas à vista. */
export function PreviewMock({ copy }: { copy: Mocks }) {
  const { app, preview } = copy;
  /* O que muda na barra do topo de uma cena para a outra: o caminho e a ação da tela. */
  const scenes: { id: Scene; crumbs: string[]; action: string; icon: Icon }[] = [
    { id: "chat", crumbs: app.crumbs, action: app.broadcast, icon: MegaphoneIcon },
    { id: "tasks", crumbs: app.tasks.crumbs, action: app.tasks.action, icon: PlusIcon },
    { id: "flows", crumbs: app.flows.crumbs, action: app.flows.action, icon: FlaskIcon },
  ];
  return (
    <div className={styles.window} aria-hidden="true" inert data-sequence="preview" data-scene="chat" data-beam-landing="">
      <div className={styles.windowBar}>
        <span className={styles.lights}>
          <i />
          <i />
          <i />
        </span>
        <span className={styles.address}>
          <LockSimpleIcon weight="fill" /> {new URL(company.app).host}
        </span>
      </div>
      <div className={styles.app}>
        <aside className={cx(sidebar.sidebar, styles.appSide)}>
          <div className={cx(sidebar.panel, styles.appPanel)}>
            <div className={sidebar.top}>
              <span className={styles.appTeamMark}>
                <i className={styles.mark} />
              </span>
              <Text variant="subheadline" weight="medium" truncate className={sidebar.teamName}>
                Specular
              </Text>
              <Badge size="sm" className={sidebar.teamPlan}>
                {app.plan}
              </Badge>
              <IconButton label={app.plan} variant="ghost" size="sm">
                <CaretUpDownIcon />
              </IconButton>
            </div>
            <div className={cx(sidebar.nav, styles.appNav)}>
              <div className={sidebar.layer}>
                {appNav.map((group, index) => (
                  <Fragment key={index}>
                    {index > 0 && <span className={sidebar.divider} />}
                    <div className={sidebar.group}>
                      {group.map((item) => {
                        const open = item.scene === "chat";
                        return item.children ? (
                          <div key={item.id} className={sidebar.folder} data-scene-folder={item.scene}>
                            <div className={sidebar.folderHead}>
                              <span className={sidebar.row} data-parent={open ? "true" : undefined} data-scene-parent="">
                                <item.icon />
                                <span className={sidebar.label}>{app.nav[item.id]}</span>
                                <CaretDownIcon className={sidebar.chevron} data-open={open ? "true" : undefined} data-scene-chevron="" />
                              </span>
                            </div>
                            <div className={sidebar.sub} data-open={open ? "true" : undefined} data-scene-sub="">
                              <span className={sidebar.stem} data-tone="path" />
                              <div className={sidebar.subInner}>
                                {item.children.map((child, position, list) => (
                                  <div key={child.id} className={sidebar.branch}>
                                    {position < list.length - 1 && <span className={sidebar.trunk} data-below={position === 0 ? "true" : undefined} />}
                                    <span className={sidebar.elbow} data-tone={position === 0 ? "active" : undefined} data-descends={position === 0 || position === list.length - 1 ? "true" : undefined} />
                                    <span className={sidebar.row} data-active={position === 0 ? "true" : undefined}>
                                      <child.icon />
                                      <span className={sidebar.label}>{app.nav[child.id]}</span>
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span key={item.id} className={sidebar.row} data-scene-row={item.scene}>
                            <item.icon />
                            <span className={sidebar.label}>{app.nav[item.id]}</span>
                            {item.folder && <CaretDownIcon className={sidebar.chevron} />}
                            {item.drill && <CaretRightIcon className={sidebar.chevron} />}
                          </span>
                        );
                      })}
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
            <div className={sidebar.foot}>
              <div className={sidebar.profile}>
                <Avatar name={AGENT} size="xs" />
                <span className={sidebar.profileText}>
                  <Text variant="subheadline" weight="medium" truncate>
                    {AGENT}
                  </Text>
                </span>
                <span className={sidebar.profileActions}>
                  <IconButton label={app.search} variant="ghost" size="sm">
                    <BellIcon />
                  </IconButton>
                  <IconButton label={app.plan} variant="ghost" size="sm">
                    <DotsThreeIcon />
                  </IconButton>
                </span>
              </div>
            </div>
          </div>
        </aside>
        <div className={styles.appMain}>
          <div className={styles.appTop}>
            <span className={styles.appArrows}>
              <i>
                <CaretLeftIcon />
              </i>
              <i>
                <CaretRightIcon />
              </i>
            </span>
            <div className={styles.appSets}>
              {scenes.map((scene) => (
                <p key={scene.id} className={styles.appCrumbs} data-scene={scene.id}>
                  {scene.crumbs.map((crumb, index) => (
                    <span key={crumb} data-current={index === scene.crumbs.length - 1 || undefined}>
                      {crumb}
                    </span>
                  ))}
                </p>
              ))}
            </div>
            <span className={styles.appSearch}>
              <MagnifyingGlassIcon /> {app.search} <kbd>⌘F</kbd>
            </span>
            <div className={cx(styles.appSets, styles.appActions)}>
              {scenes.map((scene) => (
                <b key={scene.id} className={styles.appAction} data-scene={scene.id}>
                  <scene.icon /> {scene.action}
                </b>
              ))}
            </div>
          </div>
          <div className={styles.appScenes}>
          <div className={cx(inbox.screen, styles.appInbox, styles.appScene)} data-open="" data-scene="chat">
            <div className={cx(inbox.list, styles.appList)}>
              <div className={inbox.listHead}>
                <div className={inbox.titleRow}>
                  <Text as="p" variant="title3" weight="semibold">
                    WhatsApp
                  </Text>
                  <IconButton label={app.searchChat} variant="outline" size="sm" radius="md">
                    <NotePencilIcon />
                  </IconButton>
                </div>
                <div className={inbox.searchRow}>
                  <Input type="search" size="sm" placeholder={app.searchChat} aria-label={app.searchChat} iconStart={<MagnifyingGlassIcon />} readOnly />
                  <IconButton label={app.filters[0] ?? ""} variant="outline" size="sm" radius="md">
                    <SlidersHorizontalIcon />
                  </IconButton>
                </div>
                <div className={inbox.chips}>
                  <div className={inbox.chipGroup}>
                    {app.filters.map((filter, index) => (
                      <span key={filter} className={inbox.chip} data-pressed={index === 0 ? "" : undefined}>
                        {filter}
                        {index === 1 && <span className={inbox.chipCount}>2</span>}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className={inbox.listBody}>
                <ul className={inbox.rows}>
                  {preview.deals.map((deal, index) => (
                    <li key={deal.name}>
                      <span className={inbox.item} data-selected={index === 0 ? "" : undefined} data-unread={index === 1 ? "" : undefined}>
                        <span className={inbox.itemAvatar}>
                          <Avatar name={deal.name} size="sm" />
                        </span>
                        <span className={inbox.itemText}>
                          <span className={inbox.itemRow}>
                            <strong className={inbox.itemName}>
                              <span>{deal.name}</span>
                            </strong>
                            <time>{deal.time}</time>
                          </span>
                          <span className={inbox.itemRow}>
                            <span className={inbox.preview}>
                              <span>{deal.text}</span>
                            </span>
                            {index === 1 && (
                              <span className={inbox.itemFlags}>
                                <Badge size="sm" tone="success" variant="solid" shape="pill">
                                  2
                                </Badge>
                              </span>
                            )}
                          </span>
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className={inbox.thread}>
              <div className={thread.head}>
                <span className={cx(thread.listToggle, styles.appOptional)}>
                  <IconButton label={app.searchChat} variant="ghost" size="sm">
                    <SidebarSimpleIcon />
                  </IconButton>
                </span>
                <Avatar name="Marina Duarte" size="sm" />
                <span className={thread.name}>
                  <span className={thread.title}>
                    <strong>Marina Duarte</strong>
                    <Badge size="sm" tone="success" icon={<LockSimpleOpenIcon />} label={app.windowOpen} />
                  </span>
                  <span className={thread.subline}>Duarte Arquitetura</span>
                </span>
                <div className={thread.actions}>
                  <span className={styles.appOptional}>
                    <IconButton label={AGENT} variant="outline" size="sm" radius="md">
                      <Avatar name={AGENT} size="xs" />
                    </IconButton>
                  </span>
                  <IconButton label={preview.stage} variant="ghost" size="sm">
                    <StarIcon />
                  </IconButton>
                  <IconButton label={app.plan} variant="ghost" size="sm">
                    <DotsThreeIcon />
                  </IconButton>
                </div>
              </div>
              <div className={thread.body}>
                <div className={cx(thread.messages, styles.appMessages)}>
                  <div className={thread.dayGroup}>
                    <div className={cx(thread.day, styles.appDay)}>
                      <span>{app.today}</span>
                    </div>
                    <Bubble time="10:28">{preview.messages[0]}</Bubble>
                    <Bubble time="10:30" out>
                      {preview.messages[1]}
                    </Bubble>
                    <QuoteBubble copy={copy.quote} />
                    <div className={thread.system} data-seq="">
                      <span>{preview.approved}</span>
                    </div>
                    <ContractBubble copy={copy.contract} />
                    <Receipt copy={copy.paid} />
                    <div className={thread.row} data-first="" data-typing="">
                      <div className={cx(thread.bubble, styles.typingBubble)} data-first="">
                        <i />
                        <i />
                        <i />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className={composer.composer}>
                <div className={composer.box}>
                  <p className={cx(composer.field, styles.appField)}>{preview.composer}</p>
                  <div className={composer.tools}>
                    <div className={composer.toolGroup}>
                      <IconButton label={app.search} variant="ghost" size="sm" className={composer.tool}>
                        <PaperclipIcon />
                      </IconButton>
                      <IconButton label={app.search} variant="ghost" size="sm" className={composer.tool}>
                        <LightningIcon />
                      </IconButton>
                      <IconButton label={app.search} variant="ghost" size="sm" className={composer.tool}>
                        <SmileyIcon />
                      </IconButton>
                    </div>
                    <div className={composer.toolGroup}>
                      <IconButton label={app.broadcast} variant="primary" size="sm" radius="md">
                        <PaperPlaneRightIcon weight="fill" />
                      </IconButton>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
            <TasksScene app={app} />
            <FlowScene app={app} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* Do centro (500, 220) até cada nó, no quadro de 1000 por 440 do desenho. As posições dos nós no CSS usam os
   mesmos números, em porcentagem. */
const wirePaths: Record<AreaId, string> = {
  sales: "M500 220 L180 120",
  finance: "M500 220 L820 96",
  projects: "M500 220 L800 350",
  inbox: "M500 220 L210 340",
};

const nodeIcons: Record<AreaId, Icon> = { sales: FunnelIcon, finance: CurrencyCircleDollarIcon, projects: KanbanIcon, inbox: ChatsCircleIcon };

/* O diagrama das áreas: o Specular no centro, as quatro áreas em volta, os fios pontilhados com um ponto correndo
   por eles e o balão de cada área aparecendo na vez dela. */
export function NetworkMock({ network }: { network: SiteCopy["network"] }) {
  return (
    <div className={styles.network} aria-hidden="true" data-sequence="network">
      <svg className={styles.wires} viewBox="0 0 1000 440" preserveAspectRatio="none">
        {network.nodes.map((node) => (
          <g key={node.id} data-wire={node.id}>
            <path className={styles.wire} d={wirePaths[node.id]} />
            <path className={styles.spark} d={wirePaths[node.id]} />
          </g>
        ))}
      </svg>
      <div className={styles.hub}>
        <span className={styles.hubTile}>
          <i className={styles.mark} />
        </span>
        <em>{network.hub}</em>
      </div>
      {network.nodes.map((node) => {
        const Glyph = nodeIcons[node.id];
        return (
          <div key={node.id} className={styles.node} data-node={node.id} data-tone={node.tone}>
            <span className={styles.bubble} data-bubble="">
              {node.bubble}
            </span>
            <span className={styles.nodeTile}>
              <Glyph weight="fill" />
            </span>
            <em>{node.label}</em>
          </div>
        );
      })}
    </div>
  );
}

/* O atendimento: uma conversa do WhatsApp passando de pessoa para pessoa. */
export function InboxMock({ copy }: { copy: Mocks["inbox"] }) {
  return (
    <div className={styles.panel} aria-hidden="true" data-sequence="inbox">
      <p className={styles.panelHead}>
        <span>
          <WhatsappLogoIcon weight="fill" /> Duarte Arquitetura
        </span>
        <span className={styles.faces}>
          <Face name="Camila" />
          <Face name="Aleph Ramos" />
          <Face name="Marina Duarte" />
        </span>
      </p>
      <Message name="Marina Duarte" time="9:12">
        {copy.messages[0]}
      </Message>
      <Event>{copy.passed}</Event>
      <Message name="Camila" time="9:26">
        {copy.messages[1]}
      </Message>
      <Message name="Marina Duarte" time="9:31">
        {copy.messages[2]}
      </Message>
      <Typing />
    </div>
  );
}

/* Os módulos em duas fileiras que correm em sentidos opostos. Cada fileira vem dobrada, para o laço fechar. */
export function MarqueeMock({ rows }: { rows: string[][] }) {
  return (
    <div className={styles.marquee} aria-hidden="true">
      {rows.map((row, index) => (
        <ul key={index} className={styles.marqueeTrack} data-reverse={index % 2 === 1 || undefined}>
          {[...row, ...row].map((name, position) => (
            <li key={`${name}-${position}`}>{name}</li>
          ))}
        </ul>
      ))}
    </div>
  );
}

/* O que fica guardado só para a equipe, com o cadeado que fecha. */
export function VaultMock({ copy }: { copy: Mocks["vault"] }) {
  return (
    <div className={styles.vault} aria-hidden="true">
      <p className={styles.vaultHead}>
        {copy.title}
        <span className={styles.lock} data-lock="">
          <LockIcon weight="fill" />
        </span>
      </p>
      {copy.rows.map((name) => (
        <p key={name} className={styles.vaultRow}>
          <FolderSimpleIcon /> {name}
        </p>
      ))}
    </div>
  );
}

export function TeamMock({ copy }: { copy: Mocks["team"] }) {
  return (
    <div className={styles.panel} aria-hidden="true" data-sequence="team">
      <p className={styles.panelHead}>
        <span>
          <HashIcon /> {copy.channel}
        </span>
        <span className={styles.faces}>
          <Face name="Maya" />
          <Face name="Camila" />
          <Face name="Sam" />
          <b className={styles.invite}>
            <UserPlusIcon /> {copy.invite}
          </b>
        </span>
      </p>
      <Message name="Maya" time="11:02">
        {copy.messages[0]}
      </Message>
      <Message name="Camila" time="11:05">
        {copy.messages[1]}
      </Message>
      <Message name="Sam" time="11:09">
        {copy.messages[2]}
      </Message>
    </div>
  );
}

export function HandoffMock({ copy }: { copy: Mocks["handoff"] }) {
  return (
    <div className={styles.panel} aria-hidden="true" data-sequence="handoff">
      <p className={styles.panelHead}>
        <span>
          <FileTextIcon /> ORC-2026-0005
        </span>
        <b className={styles.select}>{copy.model}</b>
      </p>
      <p className={styles.note} data-seq="">
        <strong>{copy.quote}</strong> <span>10:02</span>
        <br />
        {copy.quoteText}
      </p>
      <p className={cx(styles.note, styles.ask)} data-seq="">
        {copy.ask}
      </p>
      <p className={styles.note} data-seq="">
        <strong>{copy.contract}</strong> <span>10:04</span>
        <br />
        {copy.contractText}
      </p>
      <Event>{copy.done}</Event>
    </div>
  );
}

/* Os ícones dos passos do fluxo, na mesma ordem das fileiras que o texto traz. */
const flowIcons: Icon[][] = [[LightningIcon], [WhatsappLogoIcon, ListChecksIcon], [BellIcon, MegaphoneIcon]];

/* O fluxo: o gatilho dispara, os passos rodam em pares e a aprovação fecha. Cada nó tem a bolinha de situação, que
   gira enquanto roda e enche quando termina; os fios entre as fileiras se desenham na vez deles. */
export function WorkflowMock({ copy }: { copy: Mocks["flow"] }) {
  return (
    <div className={styles.workflow} aria-hidden="true" data-sequence="workflow">
      {copy.rows.map((row, index) => (
        <div key={index} className={styles.flowRow} data-flow-row="" data-count={row.length}>
          {index > 0 && <span className={styles.flowWire} data-flow-wire="" />}
          {row.map((step, position) => {
            const Glyph = flowIcons[index]?.[position] ?? LightningIcon;
            return (
              <div key={step.name} className={styles.flowNode} data-flow-node="">
                <p>
                  <Glyph weight="fill" />
                  <strong>{step.kind}</strong>
                  <i className={styles.port} />
                </p>
                <span>{step.name}</span>
              </div>
            );
          })}
        </div>
      ))}
      <div className={styles.flowRow} data-flow-row="" data-count={1}>
        <span className={styles.flowWire} data-flow-wire="" />
        <div className={cx(styles.flowNode, styles.approval)} data-flow-node="">
          <p>
            <CheckIcon weight="bold" />
            <strong>{copy.approval}</strong>
            <i className={styles.port} />
          </p>
          <span>{copy.question}</span>
          <b className={styles.approve} data-flow-approve="">
            <span data-flow-ask="">{copy.approve}</span>
            <span data-flow-done="">{copy.approved}</span>
          </b>
        </div>
      </div>
    </div>
  );
}

const teamIcons: Record<TeamIcon, Icon> = { roles: ShieldCheckIcon, shared: UsersThreeIcon, assign: UserSwitchIcon, portfolio: BriefcaseIcon };

export function TeamGlyph({ icon }: { icon: TeamIcon }) {
  const Glyph = teamIcons[icon];
  return <Glyph weight="light" />;
}

const moduleIcons: Record<ModuleIcon, Icon> = {
  funnel: FunnelIcon,
  quote: FileTextIcon,
  contract: SignatureIcon,
  charge: ReceiptIcon,
  finance: ChartLineUpIcon,
  inbox: ChatsCircleIcon,
  projects: KanbanIcon,
  tasks: CheckCircleIcon,
  stock: PackageIcon,
  flows: LightningIcon,
  ai: RobotIcon,
  portfolio: BriefcaseIcon,
};

export function ModuleGlyph({ icon }: { icon: ModuleIcon }) {
  const Glyph = moduleIcons[icon];
  return <Glyph weight="fill" />;
}

const channelIcons: Record<ChannelIcon, Icon> = {
  browser: BrowserIcon,
  mobile: DeviceMobileIcon,
  whatsapp: WhatsappLogoIcon,
  instagram: InstagramLogoIcon,
  api: CodeIcon,
  webhooks: WebhooksLogoIcon,
};

export function ChannelGlyph({ icon }: { icon: ChannelIcon }) {
  const Glyph = channelIcons[icon];
  return <Glyph weight="fill" />;
}

/* O mosaico da chamada final: azulejos coloridos com o S, que piscam cada um no seu tempo. */
const mosaicTones: Tone[] = ["lilac", "green", "amber", "blue", "coral", "mint"];

export function Mosaic({ count }: { count: number }) {
  return (
    <div className={styles.mosaic} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={styles.mosaicTile} data-tone={mosaicTones[(index * 5 + Math.floor(index / 7)) % mosaicTones.length]} data-beat={index % 7}>
          <i className={styles.mark} />
        </span>
      ))}
    </div>
  );
}
