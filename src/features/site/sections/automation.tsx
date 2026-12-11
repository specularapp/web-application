import {
  ArrowUpIcon,
  ArrowsSplitIcon,
  BellRingingIcon,
  CalendarBlankIcon,
  CheckIcon,
  CheckSquareIcon,
  CornersOutIcon,
  CurrencyCircleDollarIcon,
  EnvelopeSimpleIcon,
  FlaskIcon,
  FunnelIcon,
  GlobeIcon,
  HandTapIcon,
  LightningIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
  PaperPlaneTiltIcon,
  PencilSimpleIcon,
  PlusIcon,
  SignatureIcon,
  SparkleIcon,
  WebhooksLogoIcon,
  WhatsappLogoIcon,
  type Icon,
} from "@/components/ui/icon";
import type { SiteLocale } from "../locales";
import { AutomationMotion } from "./automation-motion";
import { automationCopy, type AutomationText } from "./automation.copy";
import styles from "./automation.module.css";

type EditorText = AutomationText["editor"];
type NodeId = keyof EditorText["nodes"];
type NodeTone = "trigger" | "logic" | "action" | "whatsapp";

/* As medidas do quadro são as do editor de verdade (`automation-editor.module.css`): o quadrado de 96, o canto de 8
   (36 no lado esquerdo do gatilho), o glifo de 40 no meio e o visto de 16 na quina de baixo. O quadro é um SVG com
   `viewBox`, então cada posição é coordenada dele e nada precisa de `style`. */
const NODE = 96;
const CORNER = 8;
const TRIGGER_CORNER = 36;
const GLYPH = 40;
const MARK = 16;
const BOARD = { width: 1080, height: 400 };

/* Onde o pulso descansa, em fração da ligação: um pouco antes da saída, fora da curva. Vai no atributo, e não no
   CSS, porque é pelo atributo que o `AutomationMotion` o faz correr (`PULSE_HIDDEN`, lá, é este mesmo número). */
const PULSE_REST = 0.2;

type FlowNode = { id: NodeId; x: number; y: number; icon: Icon; tone: NodeTone; ms?: number };

/* O fluxo do exemplo, só com passos que existem no catálogo e com um gatilho que a casa de fato dispara. O `ms` é o
   tempo do passo no registro; quem não tem `ms` não roda nesta execução (o ramo do Não). */
const flowNodes: FlowNode[] = [
  { id: "trigger", x: 70, y: 142, icon: SignatureIcon, tone: "trigger", ms: 6 },
  { id: "email", x: 280, y: 142, icon: EnvelopeSimpleIcon, tone: "action", ms: 412 },
  { id: "condition", x: 490, y: 142, icon: ArrowsSplitIcon, tone: "logic", ms: 2 },
  { id: "task", x: 700, y: 52, icon: CheckSquareIcon, tone: "action", ms: 128 },
  { id: "whatsapp", x: 910, y: 52, icon: WhatsappLogoIcon, tone: "whatsapp", ms: 640 },
  { id: "team", x: 700, y: 232, icon: BellRingingIcon, tone: "action" },
];

const flowEdges: { from: NodeId; to: NodeId; port?: "yes" | "no" }[] = [
  { from: "trigger", to: "email" },
  { from: "email", to: "condition" },
  { from: "condition", to: "task", port: "yes" },
  { from: "condition", to: "team", port: "no" },
  { from: "task", to: "whatsapp" },
];

const runNodes = flowNodes.filter((node) => node.ms !== undefined);
const nodeAt = (id: NodeId) => flowNodes.find((node) => node.id === id) ?? flowNodes[0];
const runIndex = (id: NodeId) => runNodes.findIndex((node) => node.id === id);

/** A altura de uma saída no nó: no meio, ou a um terço e a dois terços quando a condição tem Sim e Não. */
const portY = (node: FlowNode, port?: "yes" | "no") => node.y + (port === "yes" ? NODE / 3 : port === "no" ? (NODE * 2) / 3 : NODE / 2);

/** O contorno do nó: o canto de 8 em volta e, no gatilho, o lado esquerdo todo arredondado. */
function nodeOutline({ x, y, tone }: FlowNode) {
  const left = tone === "trigger" ? TRIGGER_CORNER : CORNER;
  const right = x + NODE;
  const bottom = y + NODE;
  return `M${x + left},${y} H${right - CORNER} A${CORNER},${CORNER} 0 0 1 ${right},${y + CORNER} V${bottom - CORNER} A${CORNER},${CORNER} 0 0 1 ${right - CORNER},${bottom} H${x + left} A${left},${left} 0 0 1 ${x},${bottom - left} V${y + left} A${left},${left} 0 0 1 ${x + left},${y} Z`;
}

/** A ligação em curva, da bolinha de saída até a barrinha de entrada, com os dois puxadores no meio do caminho. */
function edgeCurve(from: FlowNode, to: FlowNode, port?: "yes" | "no") {
  const start = { x: from.x + NODE + 1, y: portY(from, port) };
  const end = { x: to.x - 5, y: to.y + NODE / 2 };
  const middle = (start.x + end.x) / 2;
  /* O "1 item" fica em cima do meio da curva. Na ligação que sobe ou desce ele termina antes do meio (`slant`), para
     a curva não passar por dentro do texto, seja qual for o tamanho dele no idioma. */
  const slant = start.y !== end.y;
  const label = { x: slant ? middle - 8 : middle, y: (start.y + end.y) / 2 - 8 };
  return { d: `M${start.x},${start.y} C${middle},${start.y} ${middle},${end.y} ${end.x},${end.y}`, label, slant };
}

const formatTime = (ms: number) => `${ms}ms`;

/**
 * O quadro do editor de fluxos, desenhado como o de verdade: os nós quadrados com o glifo no matiz da categoria, o
 * nome e o resumo embaixo, a barrinha de entrada, a bolinha de saída e as ligações em curva. O que sai do servidor é
 * a execução terminada (borda verde, visto e "1 item" no caminho que rodou), que é o que se vê sem JavaScript e com
 * movimento reduzido; o `AutomationMotion` limpa isso e conta a execução passo a passo, em laço.
 */
function FlowBoard({ copy }: { copy: EditorText }) {
  return (
    <svg className={styles.flow} viewBox={`0 0 ${BOARD.width} ${BOARD.height}`}>
      {flowEdges.map((edge) => {
        const curve = edgeCurve(nodeAt(edge.from), nodeAt(edge.to), edge.port);
        const into = runIndex(edge.to);
        const visited = into >= 0;
        return (
          <g key={`${edge.from}-${edge.to}`} className={styles.edge} data-auto-edge="" data-auto-into={visited ? into : undefined} data-run={visited ? "done" : undefined}>
            <path className={styles.edgeLine} d={curve.d} pathLength={1} data-auto-line="" />
            {visited && (
              <>
                <path className={styles.edgeGlow} d={curve.d} pathLength={1} strokeDashoffset={PULSE_REST} data-auto-pulse="" />
                <path className={styles.edgePulse} d={curve.d} pathLength={1} strokeDashoffset={PULSE_REST} data-auto-pulse="" />
                <text className={styles.edgeCount} x={curve.label.x} y={curve.label.y} data-slant={curve.slant ? "" : undefined}>
                  {copy.item}
                </text>
              </>
            )}
          </g>
        );
      })}

      {flowNodes.map((node) => {
        const { x, y, tone } = node;
        const text = copy.nodes[node.id];
        const step = runIndex(node.id);
        const outline = nodeOutline(node);
        const branches = node.id === "condition" ? (["yes", "no"] as const) : [undefined];
        return (
          <g key={node.id} className={styles.node} data-tone={tone} data-auto-node="" data-auto-step={step >= 0 ? step : undefined} data-run={step >= 0 ? "done" : undefined}>
            {tone === "trigger" && <LightningIcon className={styles.nodeBolt} weight="fill" x={x - 26} y={y + NODE / 2 - MARK / 2} size={MARK} />}
            <path className={styles.nodeShape} d={outline} />
            <path className={styles.nodeRing} d={outline} pathLength={100} />
            <node.icon className={styles.nodeGlyph} weight="duotone" x={x + (NODE - GLYPH) / 2} y={y + (NODE - GLYPH) / 2} size={GLYPH} />
            {tone !== "trigger" && <rect className={styles.nodeInput} x={x - 5} y={y + NODE / 2 - 8} width={8} height={16} rx={2} />}
            {branches.map((branch) => (
              <circle key={branch ?? "next"} className={styles.nodeOutput} cx={x + NODE + 1} cy={portY(node, branch)} r={6} />
            ))}
            {node.id === "condition" && (
              <>
                <text className={styles.nodeBranch} x={x + NODE + 9} y={portY(node, "yes") - 9}>
                  {copy.yes}
                </text>
                <text className={styles.nodeBranch} x={x + NODE + 9} y={portY(node, "no") - 9}>
                  {copy.no}
                </text>
              </>
            )}
            <g className={styles.nodeStatus}>
              <CheckIcon weight="bold" x={x + NODE - 5 - MARK} y={y + NODE - 5 - MARK} size={MARK} />
            </g>
            <text className={styles.nodeTitle} x={x + NODE / 2} y={y + NODE + 24}>
              {text.name}
            </text>
            <text className={styles.nodeSummary} x={x + NODE / 2} y={y + NODE + 43}>
              {text.summary}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* A tela do editor inteira: a barra com o nome, as abas e o interruptor; o quadro pontilhado com as ferramentas nos
   cantos e o "Testar fluxo" no pé; e o painel de Registros, com um passo por linha e o tempo de cada um. */
function EditorMock({ copy }: { copy: EditorText }) {
  return (
    <div className={styles.editor} aria-hidden="true" data-auto-editor="">
      <p className={styles.bar}>
        <span className={styles.crumbs}>
          <span>{copy.crumb}</span>
          <i>/</i>
          <strong>{copy.name}</strong>
        </span>
        <span className={styles.tabs}>
          <span data-on="">{copy.tabs[0]}</span>
          <span>{copy.tabs[1]}</span>
        </span>
        <span className={styles.switch}>
          {copy.active}
          <i />
        </span>
      </p>

      <div className={styles.canvas} data-auto-canvas="">
        <div className={styles.viewport} data-auto-viewport="">
          <FlowBoard copy={copy} />
        </div>
        <span className={styles.toolAdd}>
          <PlusIcon weight="bold" />
        </span>
        <span className={styles.toolZoom}>
          <CornersOutIcon />
          <MagnifyingGlassPlusIcon />
          <MagnifyingGlassMinusIcon />
        </span>
        <span className={styles.test} data-auto-test="">
          <FlaskIcon />
          <span className={styles.testLabel}>
            <span data-label="idle">{copy.test}</span>
            <span data-label="busy">{copy.testing}</span>
          </span>
        </span>
      </div>

      <div className={styles.logs}>
        <p className={styles.logsBar}>
          <span>{copy.logs}</span>
          <span className={styles.logsTotal} data-auto-total="">
            <CheckIcon weight="bold" />
            {copy.total}
          </span>
        </p>
        <ol>
          {runNodes.map((node) => {
            const text = copy.nodes[node.id];
            return (
              <li key={node.id} className={styles.logRow} data-tone={node.tone} data-auto-log="">
                <node.icon weight="duotone" />
                <strong>{text.name}</strong>
                <span>{"log" in text ? text.log : ""}</span>
                <em>{copy.done.replace("{time}", formatTime(node.ms ?? 0))}</em>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

type StepTone = "trigger" | "logic" | "action";

const triggerIcons: Record<keyof AutomationText["steps"]["triggers"]["items"], Icon> = {
  contractSent: PaperPlaneTiltIcon,
  contractSigned: SignatureIcon,
  paymentReceived: CurrencyCircleDollarIcon,
  webhook: WebhooksLogoIcon,
  manual: HandTapIcon,
};

const logicIcons: Record<keyof AutomationText["steps"]["logic"]["items"], Icon> = {
  condition: ArrowsSplitIcon,
  filter: FunnelIcon,
  setFields: PencilSimpleIcon,
  dateTime: CalendarBlankIcon,
};

const actionIcons: Record<keyof AutomationText["steps"]["actions"]["items"], Icon> = {
  sendEmail: EnvelopeSimpleIcon,
  notifyTeam: BellRingingIcon,
  createTask: CheckSquareIcon,
  appNotification: BellRingingIcon,
  whatsapp: WhatsappLogoIcon,
  httpRequest: GlobeIcon,
  callWebhook: WebhooksLogoIcon,
};

/** Um grupo de passos em pílulas, cada uma com o glifo que o passo tem no editor, no matiz da categoria. */
function StepGroup<Key extends string>({ tone, label, items, icons }: { tone: StepTone; label: string; items: Record<Key, string>; icons: Record<Key, Icon> }) {
  const keys = Object.keys(items) as Key[];
  return (
    <div className={styles.group} data-tone={tone}>
      <p className={styles.groupLabel}>{label}</p>
      <ul className={styles.pills}>
        {keys.map((key) => {
          const Glyph: Icon = icons[key];
          return (
            <li key={key} className={styles.pill}>
              <Glyph weight="duotone" />
              {items[key]}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* Os eventos que um webhook assina, com o nome que chega no corpo e no cabeçalho `X-Specular-Event`: são os de
   `webhookEvents`, em `features/integrations/catalog.ts`, e não mudam com o idioma. */
const webhookEvents = ["cliente.criado", "orcamento.aprovado", "orcamento.recusado", "contrato.enviado", "contrato.assinado", "pagamento.recebido"];

type CodeToken = [kind: "plain" | "verb" | "key" | "text" | "value", text: string];

/* A chamada é a do exemplo que a tela de chaves mostra (`curlOf`, em `api-settings.tsx`), com a variável de ambiente
   no lugar da chave. A resposta é um recorte da lista de clientes: `items` e `total`. */
const requestLines: CodeToken[][] = [
  [["verb", "GET"], ["plain", " /api/v1/clientes?page=1"]],
  [["key", "Authorization"], ["plain", ": Bearer "], ["value", "$SPECULAR_API_KEY"]],
  [["key", "Accept"], ["plain", ": application/json"]],
];

const responseLines: CodeToken[][] = [
  [["plain", "{"]],
  [["plain", "  "], ["key", "\"items\""], ["plain", ": ["]],
  [["plain", "    {"]],
  [["plain", "      "], ["key", "\"name\""], ["plain", ": "], ["text", "\"Marina Duarte\""], ["plain", ","]],
  [["plain", "      "], ["key", "\"company\""], ["plain", ": "], ["text", "\"Duarte Arquitetura\""], ["plain", ","]],
  [["plain", "      "], ["key", "\"city\""], ["plain", ": "], ["text", "\"Curitiba\""], ["plain", ","]],
  [["plain", "      "], ["key", "\"active\""], ["plain", ": "], ["value", "true"]],
  [["plain", "    }"]],
  [["plain", "  ],"]],
  [["plain", "  "], ["key", "\"total\""], ["plain", ": "], ["value", "1"]],
  [["plain", "}"]],
];

function Code({ lines }: { lines: CodeToken[][] }) {
  return (
    <pre className={styles.code}>
      {lines.map((line, index) => (
        <span key={index} className={styles.codeLine}>
          {line.map(([kind, text], position) => (
            <span key={position} data-kind={kind}>
              {text}
            </span>
          ))}
        </span>
      ))}
    </pre>
  );
}

/**
 * "Automação, IA e integrações", a seção do site que mostra o editor de fluxos por dentro. Em cima, o título e a
 * tela grande do editor contando uma execução; embaixo, três cartões: os passos que existem, em pílulas, o SpeculAI
 * respondendo com os dados da conta e a API com uma chamada e a resposta dela.
 *
 * A marcação é do servidor e já sai completa; o movimento entra por cima, em `AutomationMotion`, lendo os atributos
 * `data-auto-*` daqui. A entrada das peças (`data-reveal`) é a do `SiteMotion`, a mesma do resto da página. A paleta
 * e as medidas (`--site-*`, `--tone-*`) vêm do `.page` do site, que é ancestral desta seção.
 */
export function AutomationSection({ locale }: { locale: SiteLocale }) {
  const copy = automationCopy[locale];

  return (
    <section id="automacao" className={styles.root} aria-labelledby="site-automacao">
      <AutomationMotion />

      <div className={styles.head}>
        <h2 id="site-automacao" className={styles.title} data-reveal="">
          {copy.title}
        </h2>
        <p className={styles.lead} data-reveal="">
          {copy.lead}
        </p>
      </div>

      <div className={styles.stage} data-reveal="">
        <EditorMock copy={copy.editor} />
      </div>

      <div className={styles.grid}>
        <article className={styles.card} data-area="steps" data-reveal="">
          <div className={styles.groups}>
            <StepGroup tone="trigger" label={copy.steps.triggers.label} items={copy.steps.triggers.items} icons={triggerIcons} />
            <StepGroup tone="logic" label={copy.steps.logic.label} items={copy.steps.logic.items} icons={logicIcons} />
            <StepGroup tone="action" label={copy.steps.actions.label} items={copy.steps.actions.items} icons={actionIcons} />
          </div>
          <h3 className={styles.cardTitle}>{copy.steps.title}</h3>
          <p className={styles.cardText}>{copy.steps.text}</p>
        </article>

        <article className={styles.card} data-area="ai" data-reveal="">
          <div className={styles.chat} aria-hidden="true" data-auto-sequence="">
            <p className={styles.ask} data-auto-item="0.5">
              {copy.ai.question}
            </p>
            <p className={styles.reading} data-auto-item="0.5">
              <SparkleIcon weight="fill" />
              {copy.ai.reading}
            </p>
            <div className={styles.answer} data-auto-item="1">
              <p>{copy.ai.answer}</p>
              <ul className={styles.sources}>
                {copy.ai.sources.map((source) => (
                  <li key={source}>{source}</li>
                ))}
              </ul>
            </div>
            <p className={styles.composer}>
              <span className={styles.scope}>
                <SparkleIcon weight="fill" />
                {copy.ai.scope}
              </span>
              <span className={styles.placeholder}>{copy.ai.placeholder}</span>
              <span className={styles.send}>
                <ArrowUpIcon weight="bold" />
              </span>
            </p>
          </div>
          <h3 className={styles.cardTitle}>{copy.ai.title}</h3>
          <p className={styles.cardText}>{copy.ai.text}</p>
        </article>

        <article className={styles.card} data-area="api" data-reveal="">
          <div className={styles.apiCopy}>
            <h3 className={styles.cardTitle}>{copy.api.title}</h3>
            <p className={styles.cardText}>{copy.api.text}</p>
            <div className={styles.events}>
              <p className={styles.groupLabel}>{copy.api.events}</p>
              <ul className={styles.pills}>
                {webhookEvents.map((event) => (
                  <li key={event} className={styles.pill} data-code="">
                    {event}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className={styles.terminal} aria-hidden="true" data-auto-sequence="">
            <div className={styles.pane}>
              <p className={styles.paneLabel}>{copy.api.request}</p>
              <Code lines={requestLines} />
            </div>
            <div className={styles.pane} data-auto-item="0.9">
              <p className={styles.paneLabel}>
                {copy.api.response}
                <b className={styles.status}>200 OK</b>
              </p>
              <Code lines={responseLines} />
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
