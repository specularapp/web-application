import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ArrowDownLeftIcon, BarcodeIcon, CalendarBlankIcon, CheckIcon, CreditCardIcon, EyeIcon, InstagramLogoIcon, LockSimpleIcon, PixLogoIcon, SealCheckIcon, SignatureIcon, WhatsappLogoIcon } from "@/components/ui/icon";
import { company } from "@/lib/company";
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

const Face = ({ name }: { name: string }) => <Avatar name={name} size="xs" className={styles.face} />;

/** A barra de endereço de uma página pública: o cadeado e a rota por token, com o token no lugar das reticências. */
const Address = ({ path }: { path: string }) => (
  <p className={styles.address}>
    <LockSimpleIcon weight="fill" />
    <span>
      {HOST}/{path}/…
    </span>
  </p>
);

/* A conversa do WhatsApp aberta, com a etapa do contato no alto, e uma do Instagram esperando logo abaixo: os
   dois canais caem na mesma caixa. */
function ContactMock({ copy }: { copy: Mocks["contact"] }) {
  return (
    <div className={styles.panel}>
      <p className={styles.row}>
        <Face name={CLIENT} />
        <span className={styles.grow}>
          <strong>{CLIENT}</strong>
          <small>
            <WhatsappLogoIcon weight="fill" /> WhatsApp
          </small>
        </span>
        <span className={styles.pill}>{copy.stage}</span>
      </p>
      <div className={styles.chat}>
        <p className={styles.bubble} data-journey-piece="">
          {copy.messages[0]}
        </p>
        <p className={styles.bubble} data-out="" data-journey-piece="">
          {copy.messages[1]}
        </p>
      </div>
      <p className={styles.queue} data-journey-piece="">
        <span className={styles.channel}>
          <InstagramLogoIcon weight="fill" />
        </span>
        <span className={styles.grow}>
          <strong>Padaria Aurora</strong>
          <small>{copy.other}</small>
        </span>
        <b className={styles.count}>1</b>
      </p>
    </div>
  );
}

/* O quadro do funil: a oportunidade acabou de nascer na primeira coluna, com o valor e o rosto de quem responde. */
function FunnelMock({ copy }: { copy: Mocks["funnel"] }) {
  const ghosts = [1, 2, 1];
  return (
    <div className={styles.board}>
      {copy.columns.map((name, index) => (
        <div key={name} className={styles.column} data-current={index === 0 ? "" : undefined}>
          <p className={styles.columnHead}>
            <i />
            <span>{name}</span>
            <b>{ghosts[index] + (index === 0 ? 1 : 0)}</b>
          </p>
          {index === 0 && (
            <div className={styles.deal} data-journey-piece="">
              <strong>{copy.deal}</strong>
              <small>{CLIENT_COMPANY}</small>
              <p className={styles.dealFoot}>
                <span>{copy.value}</span>
                <Face name={AGENT} />
              </p>
            </div>
          )}
          {Array.from({ length: ghosts[index] }, (_, position) => (
            <span key={position} className={styles.ghost} />
          ))}
        </div>
      ))}
    </div>
  );
}

/* A página pública do orçamento: a folha com os itens e o total, a marca de visualizado e os dois atalhos do pé. */
function QuoteMock({ copy }: { copy: Mocks["quote"] }) {
  return (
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
          <span className={styles.pill} data-journey-piece="">
            <EyeIcon /> {copy.viewed}
          </span>
        </p>
        <div className={styles.lines}>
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
        <p className={styles.actions}>
          <span className={styles.button} data-quiet="">
            {copy.pdf}
          </span>
          <span className={styles.button} data-journey-piece="">
            <CheckIcon weight="bold" /> {copy.approve}
          </span>
        </p>
      </div>
    </div>
  );
}

/* O contrato que nasceu do orçamento: a folha, a assinatura de cada parte sobre a sua linha e o selo de assinado. */
function ContractMock({ copy }: { copy: Mocks["contract"] }) {
  const parties: [string, string][] = [
    [CLIENT, copy.client],
    [AGENT, copy.issuer],
  ];
  return (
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
          <i />
          <i />
          <i />
          <i />
        </p>
        <div className={styles.signatures}>
          {parties.map(([name, role]) => (
            <p key={name} className={styles.signature} data-journey-piece="">
              <SignatureIcon />
              <span className={styles.grow}>
                <strong>{name}</strong>
                <small>{role}</small>
              </span>
            </p>
          ))}
        </div>
      </div>
      <p className={styles.sealed} data-journey-piece="">
        <SealCheckIcon weight="fill" /> {copy.signed}
      </p>
    </div>
  );
}

/* A cobrança com as três formas de pagar e a parcela baixada; embaixo, a entrada que a baixa cria no financeiro. */
function ChargeMock({ copy }: { copy: Mocks["charge"] }) {
  return (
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
          <span data-current="">
            <PixLogoIcon /> Pix
          </span>
          <span>
            <BarcodeIcon /> {copy.boleto}
          </span>
          <span>
            <CreditCardIcon /> {copy.card}
          </span>
        </p>
        <p className={styles.settled} data-journey-piece="">
          <span className={styles.check}>
            <CheckIcon weight="bold" />
          </span>
          <span className={styles.grow}>
            <strong>{copy.paid}</strong>
            <small>{copy.detail}</small>
          </span>
        </p>
      </div>
      <i className={styles.link} />
      <p className={styles.entry} data-journey-piece="">
        <span className={styles.check} data-quiet="">
          <ArrowDownLeftIcon weight="bold" />
        </span>
        <span className={styles.grow}>
          <strong>{copy.finance}</strong>
          <small>{copy.entry}</small>
        </span>
        <strong className={styles.plus}>+ {copy.value}</strong>
      </p>
    </div>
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
          <b>40%</b>
          <span className={styles.meter}>
            <i />
          </span>
        </p>
        <div className={styles.stages}>
          {copy.stages.map(([name, state], index) => (
            <p key={name} data-kind={kinds[index]} data-journey-piece="">
              <span className={styles.stageMark}>{index === 0 && <CheckIcon weight="bold" />}</span>
              <strong>{name}</strong>
              <small>{state}</small>
            </p>
          ))}
        </div>
        <p className={styles.due}>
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
                <div className={styles.mock}>{screenOf(id, copy.mocks)}</div>
              </div>
            </li>
          );
        })}
      </ol>
      <JourneyMotion />
    </section>
  );
}
