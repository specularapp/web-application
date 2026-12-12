import { Fragment, type ReactNode } from "react";
import sidebar from "@/components/layout/sidebar/sidebar.module.css";
import { Avatar } from "./site-avatar";
import { Badge } from "@/components/ui/badge";
import { BrandIcon } from "@/components/ui/brand-icon";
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
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CaretUpDownIcon,
  ChatTextIcon,
  ChatsCircleIcon,
  CheckIcon,
  ChecksIcon,
  CurrencyCircleDollarIcon,
  DatabaseIcon,
  DotsThreeIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  FolderSimpleIcon,
  FunnelIcon,
  HeartIcon,
  InstagramLogoIcon,
  LightningIcon,
  ListChecksIcon,
  LockSimpleIcon,
  LockSimpleOpenIcon,
  MagnifyingGlassIcon,
  MegaphoneIcon,
  NotePencilIcon,
  PackageIcon,
  PaperPlaneRightIcon,
  PaperclipIcon,
  UserSwitchIcon,
  SealCheckIcon,
  ShieldCheckIcon,
  ShoppingCartIcon,
  SidebarSimpleIcon,
  SignatureIcon,
  SlidersHorizontalIcon,
  SmileyIcon,
  SquaresFourIcon,
  StarIcon,
  UsersThreeIcon,
  WhatsappLogoIcon,
  ArrowLeftIcon,
  CircleDashedIcon,
  ClipboardTextIcon,
  FlaskIcon,
  FlowArrowIcon,
  PlusIcon,
  SparkleIcon,
  TreeStructureIcon,
  HeadsetIcon,
  type Icon,
  ModuleAiIcon,
  ModuleChargeIcon,
  ModuleContractIcon,
  ModuleFinanceIcon,
  ModuleFlowsIcon,
  ModuleFunnelIcon,
  ModuleInboxIcon,
  ModulePortfolioIcon,
  ModuleProjectsIcon,
  ModuleQuoteIcon,
  ModuleStockIcon,
  ModuleTasksIcon,
} from "@/components/ui/icon";
import { company } from "@/lib/company";
import { cx } from "@/lib/utils/cx";
import { siteLinks } from "../base";
import type { ModuleIcon, SiteCopy, TeamIcon, Tone } from "../content";
import styles from "./site-mocks.module.css";

/**
 * As telas vivas do site público: pedaços do sistema desenhados em HTML e CSS, com dados de exemplo, no lugar de
 * captura de tela. Cada uma traz os atributos `data-*` que o `SiteMotion` anima em sequência (as mensagens que
 * chegam, o fluxo que se desenha, os balões do diagrama). São enfeite: quem lê com leitor de tela já tem o título e
 * o texto do cartão, então tudo aqui fica fora da árvore de acessibilidade.
 */

/** O que as telas trazem escrito, no idioma da página. */
type Mocks = SiteCopy["mocks"];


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

/* Os três fluxos que se montam, como na abertura do n8n, num quadro de 1160 por 440. Os passos ficam numa grade
   de cinco colunas e três linhas: o CSS põe cada um no ponto dela em porcentagem do quadro, e as ligações saem da
   bolinha da direita de um e chegam na da esquerda do outro, em curva. O último passo fica sempre na linha do meio,
   e o "+" na frente dele. Os passos são os do catálogo das automações que rodam hoje. */
const COLS = [120, 330, 540, 750, 940] as const;
const ROWS = [120, 220, 320] as const;
const HALF = 44;
const PLUS = { x: 1080, y: 220 };

type FlowStep = { icon: Icon; tone: Tone; col: number; row: number; trigger?: boolean; brand?: boolean };
type FlowLink = { from: number; to: number; tag?: "yes" | "no" };

const flowShapes: { steps: FlowStep[]; links: FlowLink[] }[] = [
  {
    /* O pagamento entra, o cliente recebe o recibo e os próximos passos, e na primeira parcela o projeto começa. */
    steps: [
      { icon: CurrencyCircleDollarIcon, tone: "green", col: 0, row: 1, trigger: true },
      { icon: WhatsappLogoIcon, tone: "green", col: 1, row: 0, brand: true },
      { icon: EnvelopeSimpleIcon, tone: "blue", col: 1, row: 2 },
      { icon: TreeStructureIcon, tone: "amber", col: 2, row: 1 },
      { icon: ListChecksIcon, tone: "blue", col: 3, row: 1 },
      { icon: MegaphoneIcon, tone: "lilac", col: 4, row: 1 },
    ],
    links: [{ from: 0, to: 1 }, { from: 0, to: 2 }, { from: 1, to: 3 }, { from: 2, to: 3 }, { from: 3, to: 4, tag: "yes" }, { from: 4, to: 5 }],
  },
  {
    /* O contrato é assinado, o cliente recebe as boas-vindas, e o tamanho da venda decide o caminho. */
    steps: [
      { icon: SignatureIcon, tone: "lilac", col: 0, row: 1, trigger: true },
      { icon: EnvelopeSimpleIcon, tone: "blue", col: 1, row: 1 },
      { icon: TreeStructureIcon, tone: "amber", col: 2, row: 1 },
      { icon: ListChecksIcon, tone: "blue", col: 3, row: 0 },
      { icon: BellIcon, tone: "amber", col: 3, row: 2 },
      { icon: MegaphoneIcon, tone: "lilac", col: 4, row: 1 },
    ],
    links: [{ from: 0, to: 1 }, { from: 1, to: 2 }, { from: 2, to: 3, tag: "yes" }, { from: 2, to: 4, tag: "no" }, { from: 3, to: 5 }, { from: 4, to: 5 }],
  },
  {
    /* Chega uma mensagem pedindo orçamento: o cliente recebe a resposta, a tarefa nasce e vendas assume. */
    steps: [
      { icon: WhatsappLogoIcon, tone: "green", col: 0, row: 1, trigger: true, brand: true },
      { icon: FunnelIcon, tone: "amber", col: 1, row: 1 },
      { icon: WhatsappLogoIcon, tone: "green", col: 2, row: 0, brand: true },
      { icon: ListChecksIcon, tone: "blue", col: 2, row: 2 },
      { icon: HeadsetIcon, tone: "lilac", col: 3, row: 1 },
      { icon: MegaphoneIcon, tone: "lilac", col: 4, row: 1 },
    ],
    links: [{ from: 0, to: 1 }, { from: 1, to: 2 }, { from: 1, to: 3 }, { from: 2, to: 4 }, { from: 3, to: 4 }, { from: 4, to: 5 }],
  },
];

const pointOf = (step: FlowStep) => ({ x: COLS[step.col] ?? 0, y: ROWS[step.row] ?? 0 });

function curve(from: { x: number; y: number }, to: { x: number; y: number }, plain = false) {
  const x1 = from.x + HALF;
  const x2 = to.x - (plain ? 22 : HALF);
  const pull = Math.max(36, (x2 - x1) / 2);
  return `M${x1} ${from.y} C${x1 + pull} ${from.y} ${x2 - pull} ${to.y} ${x2} ${to.y}`;
}

/* As áreas trabalhando juntas, em três automações que se revezam. O movimento monta cada fluxo nó a nó, roda a
   execução de ponta a ponta e passa para o próximo. Sem movimento, fica o primeiro, montado. */
export function NetworkMock({ network }: { network: SiteCopy["network"] }) {
  const { flow } = network;
  return (
    <div className={styles.autoScroller} data-flow-scroller="">
      <div className={styles.autoStage} data-sequence="network">
        {flowShapes.map((shape, flowIndex) => {
          const texts = flow.flows[flowIndex] ?? [];
          const last = shape.steps[shape.steps.length - 1];
          return (
            <div key={flowIndex} className={styles.autoBoard} data-flow-board={flowIndex} aria-hidden="true">
              <svg className={styles.autoLines} viewBox="0 0 1160 440">
                {shape.links.map((link) => {
                  const from = pointOf(shape.steps[link.from]!);
                  const to = pointOf(shape.steps[link.to]!);
                  const d = curve(from, to);
                  return (
                    <g key={`${link.from}-${link.to}`} data-flow-link={`${link.from}-${link.to}`}>
                      <path className={styles.autoLine} d={d} pathLength={1} data-flow-line="" />
                      <path className={styles.autoRun} d={d} pathLength={1} data-flow-run="" />
                      {link.tag && (
                        <text className={styles.autoTag} x={(from.x + HALF + to.x - HALF) / 2} y={(from.y + to.y) / 2 - 10} textAnchor="middle" data-flow-tag="">
                          {flow[link.tag]}
                        </text>
                      )}
                    </g>
                  );
                })}
                {last && (
                  <g data-flow-link="end">
                    <path className={styles.autoLine} d={curve(pointOf(last), PLUS, true)} pathLength={1} data-flow-line="" />
                  </g>
                )}
              </svg>
              {shape.steps.map((step, index) => (
                <div key={index} className={styles.autoStep} data-flow-step={index} data-col={step.col} data-row={step.row} data-tone={step.tone} data-trigger={step.trigger || undefined}>
                  <span className={styles.autoBox} data-flow-box="">
                    {step.trigger && <LightningIcon weight="fill" className={styles.autoBolt} />}
                    {!step.trigger && <i className={styles.autoPortIn} />}
                    {step.brand ? <BrandIcon name="networks/whatsapp" color className={styles.autoGlyph} /> : <step.icon weight="fill" className={styles.autoGlyph} />}
                    <i className={styles.autoPortOut} />
                    <span className={styles.autoDone}>
                      <CheckIcon weight="bold" />
                    </span>
                  </span>
                  <span className={styles.autoLabel} data-flow-label="">
                    <strong>{texts[index]?.title}</strong>
                    <span>{texts[index]?.text}</span>
                  </span>
                </div>
              ))}
            </div>
          );
        })}
        <a className={styles.autoPlus} href={siteLinksSignup} data-flow-plus="" aria-label={flow.ctaLabel}>
          <span className={styles.autoCta} data-flow-cta="">
            {flow.cta}
          </span>
          <span className={styles.autoPlusBox}>
            <PlusIcon weight="bold" />
          </span>
        </a>
      </div>
    </div>
  );
}

const siteLinksSignup = siteLinks.signup;

const teamIcons: Record<TeamIcon, Icon> = { roles: ShieldCheckIcon, shared: UsersThreeIcon, assign: UserSwitchIcon, portfolio: BriefcaseIcon };

export function TeamGlyph({ icon }: { icon: TeamIcon }) {
  const Glyph = teamIcons[icon];
  return <Glyph weight="light" />;
}

const moduleIcons: Record<ModuleIcon, Icon> = {
  funnel: ModuleFunnelIcon,
  quote: ModuleQuoteIcon,
  contract: ModuleContractIcon,
  charge: ModuleChargeIcon,
  finance: ModuleFinanceIcon,
  inbox: ModuleInboxIcon,
  projects: ModuleProjectsIcon,
  tasks: ModuleTasksIcon,
  stock: ModuleStockIcon,
  flows: ModuleFlowsIcon,
  ai: ModuleAiIcon,
  portfolio: ModulePortfolioIcon,
};

export function ModuleGlyph({ icon }: { icon: ModuleIcon }) {
  const Glyph = moduleIcons[icon];
  /* Em traço: o preenchido da casa é montado por máscara e, nestes desenhos, saía borrado. */
  return <Glyph weight="regular" />;
}

/* As cores das casas da colmeia, por nome. Sem roxo. */
const hexTones = ["rose", "tangerine", "sun", "leaf", "aqua", "sky", "coral"] as const;

/**
 * A colmeia da chamada final (2026-12-11, a pedido, sobre a chamada final da OpenBot: "precisa ficar igual à
 * referência, um efeito mais bonito"): fileiras de hexágonos de canto arredondado, encaixadas, cada casa numa cor
 * sólida, sem degradê, com a marca da Specular no meio. O desenho é o da referência; as casas são daqui (lá são
 * rostos de pelúcia em imagem).
 *
 * O lugar do título é um recorte da própria colmeia (a pedido: "deixe o recorte como se fosse o próprio desenho dos
 * hexágonos"): nas três fileiras de baixo, as casas do meio não são desenhadas (`data-hole`), e o que aparece ali é
 * o fundo da página. O recorte alarga uma casa a cada fileira, então a borda dele é o zigue-zague dos hexágonos, e
 * a base se abre para a página de baixo. A cor e o recorte saem de uma conta fixa com a fileira e a
 * coluna, então o servidor e o navegador desenham a mesma colmeia.
 */
export function Honeycomb({ rows, columns }: { rows: number; columns: number }) {
  const middle = (columns - 1) / 2;
  /* Meia largura do recorte em cada uma das três fileiras de baixo, em casas. */
  const reach = [3.1, 3.6, 4.1];

  return (
    <div className={styles.honeycomb} aria-hidden="true">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className={styles.honeyRow}>
          {Array.from({ length: columns }, (_, column) => {
            /* As fileiras pares andam meia casa para o lado. */
            const offset = Math.abs(column + (row % 2 === 1 ? 0.5 : 0) - middle);
            const depth = row - (rows - reach.length);
            const hole = depth >= 0 && offset < reach[depth];
            return (
              <span key={column} className={styles.hex} data-hex="" data-hole={hole ? "" : undefined} data-tone={hexTones[(row * 3 + column * 5 + Math.floor(column / 3)) % hexTones.length]}>
                {!hole && <i className={styles.mark} />}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
