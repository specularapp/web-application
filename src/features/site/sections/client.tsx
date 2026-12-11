import type { ReactNode } from "react";
import { CheckCircleIcon, CheckIcon, CopyIcon, DeviceMobileIcon, DownloadSimpleIcon, EyeIcon, HandCoinsIcon, InfoIcon, LinkSimpleIcon, PaletteIcon, PixLogoIcon, SignatureIcon, XIcon, type Icon } from "@/components/ui/icon";
import { cx } from "@/lib/utils/cx";
import type { SiteLocale } from "../locales";
import { clientCopy } from "./client.copy";
import { ClientMotion } from "./client-motion";
import styles from "./client.module.css";

type Copy = (typeof clientCopy)[SiteLocale];
type Mock = Copy["mock"];
type PageId = keyof Copy["pages"];
type PointId = keyof Copy["points"];

/* A equipe e os documentos de exemplo, os mesmos em todo idioma e os mesmos das outras telas do site: a venda do
   site institucional para a Duarte Arquitetura, de R$ 12.800,00 em duas parcelas. */
const TEAM = "Estúdio Lume";
const PROJECT = "Site institucional";
const TOTAL = "R$ 12.800,00";
const INSTALLMENT = "R$ 6.400,00";
const PIX_KEY = "3f1c9a7e-52b4-4d0e-9a61";

/* O traço da assinatura, num quadro de 120 por 40. Desenhado com `pathLength` 1, para o movimento puxar o traço
   de ponta a ponta sem medir o caminho. O tracejado é "1 2": com o vão igual ao traço, a ponta redonda do traço
   seguinte deixava um ponto no fim do campo enquanto a assinatura ainda estava escondida. */
const SIGNATURE = "M6 27c5-14 11-20 14-13 3 8-6 17-2 15 6-3 8-17 13-15 4 2-1 13 3 12 5-1 5-11 10-10 3 1 0 9 4 8 6-2 7-12 12-9 3 2-2 9 3 8 9-2 20-9 47-6";

const order: PageId[] = ["quote", "contract", "charge", "tracking", "survey"];

const points: { id: PointId; icon: Icon; tone: string }[] = [
  { id: "account", icon: DeviceMobileIcon, tone: "lilac" },
  { id: "brand", icon: PaletteIcon, tone: "amber" },
  { id: "viewed", icon: EyeIcon, tone: "blue" },
  { id: "link", icon: LinkSimpleIcon, tone: "green" },
];

/** A marca da equipe no topo da página do cliente: a inicial num quadrado, como o sistema faz quando não há logo. */
const Brand = ({ children }: { children?: ReactNode }) => (
  <p className={styles.brand}>
    <span className={styles.brandMark}>{TEAM.slice(0, 1)}</span>
    <strong>{TEAM}</strong>
    {children}
  </p>
);

/** Duas peças no mesmo lugar: a de antes da ação e a de depois. O CSS troca uma pela outra pelo estado do telefone. */
const Swap = ({ before, after, className }: { before: ReactNode; after: ReactNode; className?: string }) => (
  <span className={cx(styles.swap, className)}>
    <span className={styles.before}>{before}</span>
    <span className={styles.after}>{after}</span>
  </span>
);

/** A bolinha de uma etapa do projeto: cheia e marcada quando concluída, acesa quando em andamento, vazia depois. */
const Dot = ({ stage }: { stage: "done" | "current" | "next" }) => (
  <i className={styles.dot} data-stage={stage}>
    {stage === "done" && <CheckIcon weight="bold" />}
  </i>
);

/* O orçamento: a folha com os itens e o total, e a barra flutuante do pé com baixar, detalhes, aprovar e recusar.
   A ação é o aprovar apertado, que troca a barra por "Você aprovou". */
function QuoteScreen({ copy }: { copy: Mock["quote"] }) {
  return (
    <>
      <Brand />
      <div className={styles.paper} data-fill="">
        <p className={styles.reference}>ORC-2026-0005</p>
        <p className={styles.title}>{PROJECT}</p>
        <p className={styles.subtitle}>{copy.client}</p>
        <ul className={styles.lines}>
          {copy.items.map(([name, value]) => (
            <li key={name}>
              <span>{name}</span>
              <b>{value}</b>
            </li>
          ))}
        </ul>
        <p className={styles.total}>
          <span>{copy.total}</span>
          <strong>{TOTAL}</strong>
        </p>
        <ul className={styles.facts}>
          {copy.facts.map(([name, value]) => (
            <li key={name}>
              <span>{name}</span>
              <b>{value}</b>
            </li>
          ))}
        </ul>
      </div>
      <Swap
        className={styles.toolbar}
        before={
          <>
            <i className={styles.tool}>
              <DownloadSimpleIcon />
            </i>
            <i className={styles.tool}>
              <InfoIcon />
            </i>
            <i className={styles.divider} />
            <b className={styles.button} data-client-press="">
              <CheckIcon weight="bold" />
              {copy.approve}
            </b>
            <i className={styles.tool}>
              <XIcon weight="bold" />
            </i>
          </>
        }
        after={
          <span className={styles.answer}>
            <CheckCircleIcon weight="fill" />
            {copy.approved}
          </span>
        }
      />
    </>
  );
}

/* O contrato: o cabeçalho da parte, a folha com o texto e o campo de assinatura, e a barra com baixar e assinar.
   A ação é o assinar apertado, o traço que se desenha no campo e o registro da assinatura. */
function ContractScreen({ copy }: { copy: Mock["contract"] }) {
  return (
    <>
      <div className={styles.heading}>
        <p className={styles.reference}>CTR-2026-0003</p>
        <p className={styles.title}>{copy.title}</p>
        <p className={styles.subtitle}>{copy.party}</p>
      </div>
      <div className={styles.paper} data-fill="" data-spread="">
        <span className={styles.text}>
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className={styles.signField}>
          <svg className={styles.signature} viewBox="0 0 120 40" fill="none" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
            <path d={SIGNATURE} pathLength={1} strokeDasharray="1 2" data-client-signature="" />
          </svg>
          <small>{copy.field}</small>
        </span>
      </div>
      <Swap
        className={styles.toolbar}
        before={
          <>
            <span className={styles.ghost}>
              <DownloadSimpleIcon />
              {copy.download}
            </span>
            <b className={styles.button} data-client-press="">
              <SignatureIcon />
              {copy.sign}
            </b>
          </>
        }
        after={
          <span className={styles.answer}>
            <CheckCircleIcon weight="fill" />
            {copy.signed}
          </span>
        }
      />
    </>
  );
}

/* A cobrança: o valor, as duas parcelas e como pagar por Pix. A ação é o "Já paguei" da primeira parcela, que
   vira "Aviso enviado": quem confirma o recebimento é a equipe, e a tela não finge o contrário. */
function ChargeScreen({ copy }: { copy: Mock["charge"] }) {
  return (
    <>
      <div className={styles.heading}>
        <p className={styles.reference}>
          {TEAM}, {copy.head} <span className={styles.code}>COB-2026-0012</span>
        </p>
        <p className={styles.title}>{PROJECT}</p>
      </div>
      <div className={styles.sheet}>
        <p className={styles.label}>{copy.total}</p>
        <p className={styles.amount}>{TOTAL}</p>
        <ul className={styles.installments}>
          <li>
            <b>{copy.first}</b>
            <b>{INSTALLMENT}</b>
            <em className={styles.badge} data-tone="warning">
              {copy.due}
            </em>
            <Swap
              className={styles.report}
              before={
                <b className={styles.outline} data-client-press="">
                  <HandCoinsIcon />
                  {copy.paid}
                </b>
              }
              after={
                <span className={styles.reported}>
                  <CheckCircleIcon weight="fill" />
                  {copy.reported}
                </span>
              }
            />
          </li>
          <li>
            <b>{copy.second}</b>
            <b>{INSTALLMENT}</b>
            <em className={styles.badge}>{copy.later}</em>
          </li>
        </ul>
        <p className={styles.payment}>
          <PixLogoIcon />
          <b>{copy.how}</b>
          <CopyIcon />
          <small>{PIX_KEY}</small>
        </p>
      </div>
    </>
  );
}

/* O acompanhamento do projeto: a marca da equipe com a situação, a previsão de entrega, as etapas e a barra de
   andamento. A ação é a etapa em andamento ser concluída: a seguinte assume e a barra avança. */
function TrackingScreen({ copy }: { copy: Mock["tracking"] }) {
  const states = [
    { before: "done", after: "done" },
    { before: "current", after: "done" },
    { before: "next", after: "current" },
    { before: "next", after: "next" },
  ] as const;

  return (
    <>
      <Brand>
        <em className={styles.badge} data-tone="success">
          {copy.status}
        </em>
      </Brand>
      <div className={styles.sheet}>
        <p className={styles.reference}>{copy.project} PRJ-2026-0011</p>
        <p className={styles.title}>{PROJECT}</p>
        <p className={styles.subtitle}>{copy.client}</p>
        <p className={styles.forecast}>
          <span className={styles.label}>{copy.forecast}</span>
          <b>{copy.date}</b>
        </p>
        <ol className={styles.timeline}>
          {copy.stages.map((stage, index) => {
            const { before, after } = states[index];
            return (
              <li key={stage}>
                <Swap className={styles.step} before={<Dot stage={before} />} after={<Dot stage={after} />} />
                <b>{stage}</b>
                {before === after ? <span className={styles.stage}>{copy[before]}</span> : <Swap className={styles.stage} before={copy[before]} after={copy[after]} />}
              </li>
            );
          })}
        </ol>
        <p className={styles.progress}>
          <span className={styles.label}>{copy.progress}</span>
          <Swap before="50%" after="75%" />
        </p>
        <span className={styles.track}>
          <i />
        </span>
      </div>
    </>
  );
}

/* A pesquisa de satisfação: a capa e a logo da equipe, a pergunta da nota de 0 a 10 e o enviar. A ação é a nota 9
   ser escolhida, o enviar apertado e o agradecimento no lugar do formulário. */
function SurveyScreen({ copy }: { copy: Mock["survey"] }) {
  return (
    <>
      <span className={styles.cover} />
      <div className={styles.profile}>
        <span className={styles.brandMark} data-round="">
          {TEAM.slice(0, 1)}
        </span>
        <strong>{TEAM}</strong>
      </div>
      <Swap
        className={styles.survey}
        before={
          <>
            <b className={styles.question}>{copy.question}</b>
            <span className={styles.scale}>
              {Array.from({ length: 11 }, (_, score) => (
                <i key={score} data-pick={score === 9 ? "" : undefined}>
                  {score}
                </i>
              ))}
            </span>
            <span className={styles.legend}>
              <span>{copy.low}</span>
              <span>{copy.high}</span>
            </span>
            <b className={styles.question} data-more="">
              {copy.more}
            </b>
            <i className={styles.field} />
            <b className={styles.button} data-wide="" data-client-press="">
              {copy.send}
            </b>
          </>
        }
        after={
          <span className={styles.thanks}>
            <CheckCircleIcon weight="fill" />
            <b>{copy.thanks}</b>
            <span>{copy.thanksText}</span>
          </span>
        }
      />
    </>
  );
}

function Screen({ page, mock }: { page: PageId; mock: Mock }) {
  if (page === "quote") return <QuoteScreen copy={mock.quote} />;
  if (page === "contract") return <ContractScreen copy={mock.contract} />;
  if (page === "charge") return <ChargeScreen copy={mock.charge} />;
  if (page === "tracking") return <TrackingScreen copy={mock.tracking} />;
  return <SurveyScreen copy={mock.survey} />;
}

/**
 * "O que o seu cliente vê": as páginas que o cliente final abre pelo link, sem conta e sem instalar nada, cada uma
 * num telefone desenhado em HTML e CSS. As páginas do cliente são claras no sistema, então a tela de cada telefone
 * é uma ilha de tema claro (`data-scheme="light"`) e veste os tokens do aplicativo, dentro da página escura do
 * site. As telas são enfeite e ficam fora da árvore de acessibilidade: quem lê por leitor de tela tem a legenda de
 * cada uma, os pontos de baixo e a linha das outras páginas que também saem por link.
 *
 * A marcação é do servidor e já sai legível, com cada tela no estado de antes da ação. O movimento entra por cima
 * em `ClientMotion`, que lê os atributos `data-client-*` daqui: os telefones chegam em cascata e uma ação acontece
 * em cada um, em laço, só enquanto a seção está à vista.
 */
export function ClientSection({ locale }: { locale: SiteLocale }) {
  const copy = clientCopy[locale];

  return (
    <section id="cliente" className={styles.section} aria-labelledby="site-cliente" data-client="">
      <ClientMotion />
      <div className={styles.head}>
        <h2 id="site-cliente" className={styles.display} data-reveal="">
          {copy.title}
        </h2>
        <p className={styles.lead} data-reveal="">
          {copy.lead}
        </p>
      </div>

      {/* O trilho rola de lado dentro dele mesmo quando os cinco telefones não cabem; por isso recebe foco e nome. */}
      <div className={styles.rail} role="region" aria-label={copy.rail} tabIndex={0} data-client-rail="">
        <ul className={styles.row}>
          {order.map((page) => (
            <li key={page} className={styles.item} data-client-item="">
              <div className={styles.phone} aria-hidden="true" data-client-phone={page}>
                <div className={styles.screen} data-scheme="light" data-page={page}>
                  <span className={styles.island} />
                  <Screen page={page} mock={copy.mock} />
                </div>
              </div>
              <h3>{copy.pages[page].name}</h3>
              <p>{copy.pages[page].text}</p>
            </li>
          ))}
        </ul>
      </div>

      <ul className={styles.points}>
        {points.map((point) => (
          <li key={point.id} className={styles.point} data-reveal="">
            <span className={styles.glyph} data-tone={point.tone} aria-hidden="true">
              <point.icon weight="fill" />
            </span>
            <h3>{copy.points[point.id].title}</h3>
            <p>{copy.points[point.id].text}</p>
          </li>
        ))}
      </ul>

      <div className={styles.also} data-reveal="">
        <h3>{copy.also.label}</h3>
        <ul>
          {copy.also.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
