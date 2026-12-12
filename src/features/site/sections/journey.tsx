import type { ReactNode } from "react";
import { Avatar } from "../components/site-avatar";
import { Badge } from "@/components/ui/badge";
import { BrandIcon } from "@/components/ui/brand-icon";
import { ArrowDownLeftIcon, BarcodeIcon, CalendarBlankIcon, CheckIcon, ChecksIcon, ThermometerIcon, CreditCardIcon, EyeIcon, LockSimpleIcon, PixLogoIcon, SealCheckIcon } from "@/components/ui/icon";
import opportunity from "@/features/crm/components/opportunity-card.module.css";
import inbox from "@/features/inbox/components/inbox.module.css";
import thread from "@/features/inbox/components/thread.module.css";
import { company } from "@/lib/company";
import { cx } from "@/lib/utils/cx";
import type { Tone } from "../base";
import type { SiteLocale } from "../locales";
import { journeyCopy, journeySteps, type JourneyStep } from "./journey.copy";
import { JourneyMotion } from "./journey-motion";
import styles from "./journey.module.css";

type Mocks = (typeof journeyCopy)[SiteLocale]["mocks"];

/* A cor de cada passo. O trecho da linha entre dois números vai da cor de um à do seguinte. */
const tones: Record<JourneyStep, Tone> = { contact: "blue", funnel: "amber", quote: "lilac", contract: "coral", charge: "green", project: "mint" };

/* A venda de exemplo, a mesma das outras telas do site e igual em todo idioma: a Marina, da Duarte Arquitetura,
   atendida pela Camila, e o site institucional de R$ 12.800,00 em duas parcelas. */
const CLIENT = "Marina Duarte";
const CLIENT_COMPANY = "Duarte Arquitetura";
const AGENT = "Camila Reis";
const QUOTE = "ORC-2026-0005";

/* Onde os links públicos moram, para a barra de endereço das telas que o cliente abre. */
const HOST = new URL(company.app).host;

/** A barra de endereço de uma página pública: o cadeado e a rota por token, com o token no lugar das reticências. */
const Address = ({ path }: { path: string }) => (
  <p className={styles.address}>
    <LockSimpleIcon weight="fill" />
    <span>
      {HOST}/{path}/…
    </span>
  </p>
);

/* O cursor das telas, para quem aceita movimento: some sem script, e o `JourneyMotion` o leva até o que ele clica
   ou arrasta. A bolinha embaixo da ponta é o toque do clique. */
const Pointer = () => (
  <span className={styles.pointer} data-j="pointer">
    <i data-j="ripple" />
    <svg viewBox="0 0 20 20">
      <path d="M4 2.5v14l3.8-3.5 2.6 5.6 2.4-1.1-2.5-5.5h5.2z" />
    </svg>
  </span>
);

/* Os três pontinhos de quem está digitando, de um lado ou do outro da conversa. */
const Typing = ({ side }: { side: "in" | "out" }) => (
  <span className={styles.typing} data-side={side} data-j={`typing-${side}`}>
    <i />
    <i />
    <i />
  </span>
);

/* Uma mensagem com as classes da conversa de verdade (`thread.module.css`), como na prévia do topo: o balão do
   contato à esquerda, o da equipe à direita, em azul, com a hora e os tiques de lido. */
function Message({ time, out, children }: { time: string; out?: boolean; children: ReactNode }) {
  return (
    <div className={thread.row} data-out={out || undefined} data-first="" data-j={out ? "out" : "in"}>
      <div className={thread.bubble} data-tone={out ? "agent" : undefined} data-first="">
        <p className={thread.text}>
          {children}
          <span className={thread.spacer} data-out={out || undefined} />
        </p>
        <span className={thread.meta}>
          <time>{time}</time>
          {out && <ChecksIcon data-read="" />}
        </span>
      </div>
    </div>
  );
}

/* A conversa do WhatsApp num pedaço da caixa de entrada, solto, com o topo da conversa e a etapa do contato; por
   cima, a conversa do Instagram que chega na lista, como uma linha da lista de verdade: os dois canais caem na
   mesma caixa. */
function ContactMock({ copy }: { copy: Mocks["contact"] }) {
  return (
    <>
      <div className={cx(inbox.palette, styles.window)}>
        <div className={cx(thread.head, styles.windowHead)}>
          <Avatar name={CLIENT} size="sm" />
          <span className={thread.name}>
            <span className={thread.title}>
              <strong>{CLIENT}</strong>
            </span>
            <span className={cx(thread.subline, styles.network)}>
              <BrandIcon name="networks/whatsapp" color /> WhatsApp
            </span>
          </span>
          <span className={styles.pill} data-j="stage">
            {copy.stage}
          </span>
        </div>
        <div className={styles.messages}>
          <Message time="10:28">{copy.messages[0]}</Message>
          <Message time="10:30" out>
            {copy.messages[1]}
          </Message>
          <Typing side="in" />
          <Typing side="out" />
        </div>
      </div>
      <div className={cx(inbox.palette, styles.arrival)} data-j="queue">
        <span className={cx(inbox.item, styles.arrivalItem)} data-unread="">
          <span className={cx(inbox.itemAvatar, styles.arrivalAvatar)}>
            <Avatar name="Padaria Aurora" size="sm" />
            <i className={styles.channel}>
              <BrandIcon name="networks/instagram" color />
            </i>
          </span>
          <span className={inbox.itemText}>
            <span className={inbox.itemRow}>
              <strong className={inbox.itemName}>
                <span>Padaria Aurora</span>
              </strong>
              <time>10:31</time>
            </span>
            <span className={inbox.itemRow}>
              <span className={inbox.preview}>
                <span>{copy.other}</span>
              </span>
              <span className={inbox.itemFlags} data-j="badge">
                <Badge size="sm" tone="success" variant="solid" shape="pill">
                  1
                </Badge>
              </span>
            </span>
          </span>
        </span>
      </div>
    </>
  );
}

type Heat = "cold" | "warm" | "hot";

/* A cor de cada temperatura, a mesma do cartão de oportunidade do CRM (`temperatureHues`). */
const heatHues: Record<Heat, string> = { cold: "gray", warm: "warning", hot: "danger" };

/* As vendas do funil que ficam atrás da do exemplo, empilhadas como um baralho, com o nome vindo do texto
   (`others`, na mesma ordem). */
const behind: { client: string; value: string; heat: Heat; owner: string }[] = [
  { client: "Padaria Aurora", value: "R$ 3.200", heat: "warm", owner: AGENT },
  { client: "Estúdio Lume", value: "R$ 4.600", heat: "cold", owner: "Sam Costa" },
];

const stagesOf = ["lead", "contact", "proposal"] as const;

/* Um cartão de oportunidade com as classes do cartão do CRM: o rosto do cliente, o nome da venda com a empresa
   embaixo e, no pé, o valor, o termômetro na cor da temperatura e quem responde. */
function Card({ title, client, value, heat, owner, depth }: { title: string; client: string; value: string; heat: Heat; owner: string; depth?: number }) {
  const main = depth === undefined;
  return (
    <div className={cx(opportunity.card, styles.card)} data-depth={depth} data-j={main ? "deal" : "behind"}>
      <div className={cx(opportunity.inner, styles.cardInner)}>
        <div className={opportunity.head}>
          <Avatar name={client} size="md" shape="rounded" />
          <span className={opportunity.who}>
            <strong className={cx(opportunity.title, styles.cardTitle)}>{title}</strong>
            <small className={styles.cardClient}>{client}</small>
          </span>
        </div>
        <div className={opportunity.foot}>
          <strong className={cx(opportunity.value, styles.cardValue)}>{value}</strong>
          <span className={opportunity.meta}>
            <span className={cx(opportunity.signal, styles.signal)} data-heat={heatHues[heat]} data-j={main ? "heat" : undefined}>
              <ThermometerIcon weight="bold" />
            </span>
            <span className={opportunity.signal}>
              <Avatar name={owner} size="sm" />
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

/* O funil de uma venda só: a trilha das etapas, com a da vez marcada pela pílula que desliza, e o cartão da
   oportunidade na frente do baralho das outras vendas. O cursor avança a venda de etapa e o termômetro esquenta.
   Sem movimento a venda está na última etapa. */
function FunnelMock({ copy }: { copy: Mocks["funnel"] }) {
  return (
    <>
      <div className={styles.track} data-j="track">
        <span className={styles.thumb} data-j="thumb" />
        {copy.columns.map((name, index) => (
          <span key={name} className={styles.stop} data-column={stagesOf[index]} data-current={index === copy.columns.length - 1 ? "" : undefined} data-j="stop">
            <i />
            <span>{name}</span>
          </span>
        ))}
      </div>
      <div className={styles.deck}>
        {behind.map((deal, index) => (
          <Card key={deal.client} title={copy.others[index] ?? deal.client} {...deal} depth={index + 1} />
        ))}
        <Card title={copy.deal} client={CLIENT_COMPANY} value={copy.value} heat="hot" owner={AGENT} />
      </div>
      <Pointer />
    </>
  );
}

/* A página pública do orçamento: a folha com os itens e o total, a marca de visualizado e os dois atalhos do pé. O
   cursor aprova, e o aviso de aprovado sobe por cima da folha. */
function QuoteMock({ copy }: { copy: Mocks["quote"] }) {
  return (
    <>
      <div className={styles.browser}>
        <Address path="orcamento" />
        <div className={styles.paper}>
          <p className={styles.row}>
            <span className={styles.grow}>
              <small>
                {copy.label} {QUOTE}
              </small>
              <strong>{copy.name}</strong>
            </span>
            <span className={styles.pill} data-j="viewed">
              <EyeIcon /> {copy.viewed}
            </span>
          </p>
          <div className={styles.lines}>
            {copy.items.map(([name, value]) => (
              <p key={name} data-j="item">
                <span>{name}</span>
                <span>{value}</span>
              </p>
            ))}
            <p data-j="total">
              <strong>{copy.total}</strong>
              <strong>{copy.value}</strong>
            </p>
          </div>
          <p className={styles.actions}>
            <span className={styles.button} data-quiet="">
              {copy.pdf}
            </span>
            <span className={styles.button} data-j="approve">
              <CheckIcon weight="bold" /> {copy.approve}
            </span>
          </p>
        </div>
      </div>
      <p className={styles.toast} data-j="toast">
        <span className={styles.check}>
          <CheckIcon weight="bold" />
        </span>
        <span className={styles.grow}>
          <strong>{copy.approved}</strong>
          <small>
            {QUOTE}, {CLIENT}
          </small>
        </span>
      </p>
      <Pointer />
    </>
  );
}

/* Os traços das duas assinaturas, feitos à mão, que o movimento desenha da esquerda para a direita. */
const inks = ["M4 26c6-16 12-20 14-8s-2 14 4 4 10-16 12-4-4 12 4 6 8-12 14-6 6 10 14 2 14-6 20-2 12 6 22 2", "M4 22c8 2 10-14 16-14s-4 18 2 18 10-18 16-14-2 12 6 10 10-12 16-8 4 10 12 6 16-8 26-4"];

/* O contrato que nasceu do orçamento: a folha, a assinatura de cada parte sobre a sua linha e o selo de assinado. */
function ContractMock({ copy }: { copy: Mocks["contract"] }) {
  const parties: [string, string][] = [
    [CLIENT, copy.client],
    [AGENT, copy.issuer],
  ];
  return (
    <>
      <div className={styles.browser}>
        <div className={styles.paper}>
          <p className={styles.row}>
            <span className={styles.grow}>
              <small>
                CTR-2026-0003, {copy.origin.toLowerCase()} {QUOTE}
              </small>
              <strong>{copy.name}</strong>
            </span>
          </p>
          <p className={styles.clauses}>
            <i data-j="clause" />
            <i data-j="clause" />
            <i data-j="clause" />
            <i data-j="clause" />
          </p>
          <div className={styles.signatures}>
            {parties.map(([name, role], index) => (
              <div key={name} className={styles.signature} data-j="signature">
                <span className={styles.pen} data-j="pen">
                  <svg className={styles.ink} viewBox="0 0 120 34">
                    <path d={inks[index]} pathLength={1} data-j="ink" />
                  </svg>
                </span>
                <p className={styles.grow} data-j="signer">
                  <strong>{name}</strong>
                  <small>{role}</small>
                </p>
              </div>
            ))}
          </div>
        </div>
        <p className={styles.sealed} data-j="seal">
          <SealCheckIcon weight="fill" /> {copy.signed}
        </p>
      </div>
      <Pointer />
    </>
  );
}

/* A cobrança com as três formas de pagar e a parcela baixada; embaixo, a entrada que a baixa cria no financeiro. */
function ChargeMock({ copy }: { copy: Mocks["charge"] }) {
  return (
    <>
      <div className={styles.stack}>
        <div className={styles.panel}>
          <p className={styles.row}>
            <span className={styles.grow}>
              <small>{copy.label} COB-2026-0008</small>
              <strong>{copy.step}</strong>
            </span>
            <strong className={styles.amount}>{copy.value}</strong>
          </p>
          <p className={styles.methods}>
            <span data-current="" data-j="method">
              <PixLogoIcon /> Pix
            </span>
            <span data-j="method">
              <BarcodeIcon /> {copy.boleto}
            </span>
            <span data-j="method">
              <CreditCardIcon /> {copy.card}
            </span>
          </p>
          <p className={styles.settled} data-j="settled">
            <span className={styles.check} data-j="tick">
              <CheckIcon weight="bold" />
            </span>
            <span className={styles.grow}>
              <strong>{copy.paid}</strong>
              <small>{copy.detail}</small>
            </span>
          </p>
        </div>
        <span className={styles.link} data-j="link">
          <i data-j="pulse" />
        </span>
        <p className={styles.entry} data-j="entry">
          <span className={styles.check} data-quiet="">
            <ArrowDownLeftIcon weight="bold" />
          </span>
          <span className={styles.grow}>
            <strong>{copy.finance}</strong>
            <small>{copy.entry}</small>
          </span>
          <strong className={styles.plus} data-j="plus">
            + {copy.value}
          </strong>
        </p>
      </div>
      <Pointer />
    </>
  );
}

/* A página de acompanhamento que o cliente abre: o andamento, as etapas (feita, em curso, próxima) e a previsão. */
function ProjectMock({ copy }: { copy: Mocks["project"] }) {
  const kinds = ["done", "current", "next"];
  return (
    <div className={styles.browser}>
      <Address path="acompanhar" />
      <div className={styles.tracking}>
        <p className={styles.row}>
          <span className={styles.grow}>
            <small>PRJ-2026-0004, {CLIENT_COMPANY}</small>
            <strong>{copy.name}</strong>
          </span>
          <span className={styles.pill}>{copy.status}</span>
        </p>
        <p className={styles.progress}>
          <span>{copy.progress}</span>
          <b data-j="percent">40%</b>
          <span className={styles.meter}>
            <i data-j="bar" />
          </span>
        </p>
        <div className={styles.stages}>
          {copy.stages.map(([name, state], index) => (
            <p key={name} data-kind={kinds[index]} data-j="stage">
              <span className={styles.stageMark}>{index === 0 && <CheckIcon weight="bold" />}</span>
              <strong>{name}</strong>
              <small>{state}</small>
            </p>
          ))}
        </div>
        <p className={styles.due} data-j="due">
          <span>
            <CalendarBlankIcon /> {copy.due}
          </span>
          <strong>{copy.date}</strong>
        </p>
      </div>
    </div>
  );
}

function screenOf(step: JourneyStep, mocks: Mocks): ReactNode {
  if (step === "contact") return <ContactMock copy={mocks.contact} />;
  if (step === "funnel") return <FunnelMock copy={mocks.funnel} />;
  if (step === "quote") return <QuoteMock copy={mocks.quote} />;
  if (step === "contract") return <ContractMock copy={mocks.contract} />;
  if (step === "charge") return <ChargeMock copy={mocks.charge} />;
  return <ProjectMock copy={mocks.project} />;
}

/**
 * "Do primeiro contato ao pagamento": o caminho de uma venda dentro do sistema, em seis passos, contado com a
 * rolagem. Uma linha desce pela esquerda ligando os números; cada passo traz o módulo, o título, uma frase e uma
 * pequena tela desenhada do que acontece ali. No computador o texto do passo fica preso enquanto a tela dele passa
 * ao lado; no celular vira uma lista só, com a tela embaixo do texto.
 *
 * A marcação sai do servidor completa e acesa: todos os números na cor, a linha cheia, as telas à vista. O
 * `JourneyMotion` entra por cima (enche a linha, acende o passo da vez, traz cada tela) e só para quem aceita
 * movimento. As telas são enfeite e ficam fora da árvore de acessibilidade: o leitor de tela lê a lista ordenada
 * com o título e a frase de cada passo.
 */
export function JourneySection({ locale }: { locale: SiteLocale }) {
  const copy = journeyCopy[locale];

  return (
    <section id="fluxo" className={styles.journey} aria-labelledby="site-fluxo" data-journey="">
      <div className={styles.head}>
        <h2 id="site-fluxo" className={styles.title} data-reveal="">
          {copy.title}
        </h2>
        <p className={styles.lead} data-reveal="">
          {copy.text}
        </p>
      </div>
      <ol className={styles.steps}>
        {journeySteps.map((id, index) => {
          const step = copy.steps[id];
          const next = journeySteps[index + 1];
          return (
            <li key={id} className={styles.step} data-tone={tones[id]} data-next={next ? tones[next] : undefined} data-journey-step="">
              {next && (
                <span className={styles.segment} aria-hidden="true" data-journey-segment="">
                  <i className={styles.fill} />
                  <i className={styles.tip} />
                </span>
              )}
              <span className={styles.node} aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className={styles.copy}>
                <p className={styles.tag}>{step.label}</p>
                <h3>{step.title}</h3>
                <p className={styles.text}>{step.text}</p>
              </div>
              <div className={styles.screen} aria-hidden="true" data-journey-screen="">
                <span className={styles.texture}>
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <div className={styles.mock} data-journey-mock={id}>
                  {screenOf(id, copy.mocks)}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <JourneyMotion />
    </section>
  );
}
