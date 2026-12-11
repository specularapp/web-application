import { Avatar } from "@/components/ui/avatar";
import { ArrowRightIcon, CalendarBlankIcon, CheckIcon, FlagIcon, KanbanIcon, LockSimpleIcon, PaperclipIcon, UsersThreeIcon, XIcon, type Icon } from "@/components/ui/icon";
import { company } from "@/lib/company";
import type { SiteLocale } from "../locales";
import { deliveryCopy, type DeliveryCopy } from "./delivery.copy";
import { DeliveryMotion } from "./delivery-motion";
import styles from "./delivery.module.css";

/** O id da seção: é a âncora do menu e é por ele que `DeliveryMotion` acha a raiz dela. */
const SECTION_ID = "entrega";

type Mocks = DeliveryCopy["mocks"];
type Priority = keyof Mocks["board"]["priorities"];
type StageTone = "blue" | "amber" | "lilac" | "green";

/* Os nomes das telas são os mesmos em todo idioma, como no resto do site. */
const PROJECT = "Duarte Arquitetura";
const CLIENT = "Marina Duarte";
const OWNER = "Camila Reis";

/* O rosto desenhado é traço escuro: no site escuro ele ganha o fundo de papel que tem no sistema claro. */
const Face = ({ name }: { name: string }) => <Avatar name={name} size="xs" className={styles.face} />;

/** A marca do projeto sem logo: a inicial num azulejo, como a página de acompanhamento desenha. */
const Mark = ({ name }: { name: string }) => <span className={styles.mark}>{name.slice(0, 1)}</span>;

type TaskData = { title: string; due: string; priority: Priority; owner: string };

/** O cartão do quadro, com o que o de verdade mostra: a prioridade, o título, quem cuida e o prazo. */
function Task({ task, priorities, moving }: { task: TaskData; priorities: Mocks["board"]["priorities"]; moving?: boolean }) {
  return (
    <span className={styles.task} data-delivery-slot={moving ? "" : undefined}>
      <span className={styles.priority} data-priority={task.priority}>
        <FlagIcon weight="fill" /> {priorities[task.priority]}
      </span>
      <strong>{task.title}</strong>
      <span className={styles.taskFoot}>
        <Face name={task.owner} />
        <span className={styles.due}>
          <CalendarBlankIcon /> {task.due}
        </span>
      </span>
    </span>
  );
}

/* As colunas do quadro, nas cores que as etapas de mesmo nome têm no catálogo de uma equipe nova, e o cartão fixo
   de cada uma (prioridade e responsável; o título e o prazo vêm do texto, na mesma ordem). */
const columns: { tone: StageTone; priority: Priority; owner: string }[] = [
  { tone: "blue", priority: "normal", owner: "Sam" },
  { tone: "amber", priority: "urgent", owner: "Maya" },
  { tone: "lilac", priority: "normal", owner: OWNER },
  { tone: "green", priority: "low", owner: "Sam" },
];

/* O quadro de tarefas de um projeto. O cartão que anda existe em todas as colunas, escondido, e só aparece na
   coluna marcada com `data-here`: o movimento leva o da vez até o lugar do seguinte e troca a marca, então nada no
   quadro muda de tamanho. Sem movimento, ele fica parado na segunda coluna. */
function BoardMock({ copy }: { copy: Mocks["board"] }) {
  const moving: TaskData = { ...copy.moving, priority: "high", owner: OWNER };
  return (
    <div className={styles.board} aria-hidden="true" data-delivery-board="">
      <p className={styles.boardHead}>
        <span className={styles.identity}>
          <Mark name={PROJECT} />
          <span className={styles.grow}>
            <strong>{PROJECT}</strong>
            <small>PRJ-2026-0011</small>
          </span>
        </span>
        <span className={styles.boardMeta}>
          <span className={styles.faces}>
            <Face name={OWNER} />
            <Face name="Sam" />
            <Face name="Maya" />
          </span>
          <span className={styles.chip}>
            <CalendarBlankIcon /> {copy.due}
          </span>
        </span>
      </p>
      <div className={styles.columns}>
        {columns.map((column, index) => (
          <div key={copy.stages[index]} className={styles.column} data-tone={column.tone} data-delivery-column="" data-here={index === 1 ? "" : undefined}>
            <p className={styles.columnHead}>
              <i />
              <span>{copy.stages[index]}</span>
              <span className={styles.count}>
                <b>1</b>
                <b>2</b>
              </span>
            </p>
            <Task task={{ ...copy.tasks[index], priority: column.priority, owner: column.owner }} priorities={copy.priorities} />
            <Task task={moving} priorities={copy.priorities} moving />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Em que etapa a página de acompanhamento sai do servidor: a segunda em andamento, a primeira concluída. */
const CURRENT_STEP = 1;

/* A página pública de acompanhamento, que o cliente abre pelo link: o projeto, a previsão da entrega, as etapas e
   o andamento. As etapas trazem `data-state` (`done`, `current`, `next`), que o CSS desenha e o movimento avança. */
function TrackingMock({ copy }: { copy: Mocks["tracking"] }) {
  return (
    <div className={styles.panel} aria-hidden="true" data-delivery-tracking="">
      <p className={styles.address}>
        <LockSimpleIcon weight="fill" /> {new URL(company.app).host}/acompanhar
      </p>
      <p className={styles.panelHead}>
        <span className={styles.identity}>
          <Mark name={PROJECT} />
          <span className={styles.grow}>
            <strong>{PROJECT}</strong>
            <small>{copy.client}</small>
          </span>
        </span>
        <span className={styles.status} data-tone="green">
          <i /> {copy.status}
        </span>
      </p>
      <p className={styles.forecast}>
        <span>{copy.forecast}</span>
        <strong>{copy.date}</strong>
      </p>
      <ol className={styles.journey}>
        {copy.steps.map((step, index) => (
          <li key={step} className={styles.step} data-delivery-step="" data-state={index < CURRENT_STEP ? "done" : index === CURRENT_STEP ? "current" : "next"}>
            <span className={styles.stepMark}>
              <CheckIcon weight="bold" />
            </span>
            <span className={styles.stepName}>{step}</span>
          </li>
        ))}
      </ol>
      <p className={styles.progress}>
        <span>{copy.progress}</span>
        <b data-delivery-percent="">{Math.round((CURRENT_STEP / copy.steps.length) * 100)}%</b>
      </p>
      <span className={styles.bar}>
        <i data-delivery-fill="" />
      </span>
    </div>
  );
}

/* O pedido de aprovação como o cliente o vê: a versão enviada, a entrega em miniatura e os dois botões. Com
   `data-approved` na raiz a situação troca de "aguardando" para "aprovado", o botão de recusar sai e a linha de
   baixo passa a dizer quem aprovou. Sem movimento, fica aguardando. */
function ApprovalMock({ copy }: { copy: Mocks["approval"] }) {
  return (
    <div className={styles.panel} aria-hidden="true" data-delivery-approval="">
      <p className={styles.panelHead}>
        <span className={styles.grow}>
          <small>APR-2026-0007</small>
          <strong>{copy.title}</strong>
        </span>
        <span className={styles.swap}>
          <span className={styles.status} data-tone="amber" data-when="waiting">
            <i /> {copy.waiting}
          </span>
          <span className={styles.status} data-tone="green" data-when="approved">
            <CheckIcon weight="bold" /> {copy.approved}
          </span>
        </span>
      </p>
      <span className={styles.shot}>
        <span className={styles.shotBar}>
          <i />
          <i />
          <i />
        </span>
        <span className={styles.shotHero} />
        <span className={styles.shotLine} />
        <span className={styles.shotLine} data-short="" />
        <span className={styles.shotGrid}>
          <i />
          <i />
          <i />
        </span>
      </span>
      <p className={styles.decision}>
        <span className={styles.version}>{copy.version}</span>
        <span className={styles.decide}>
          <span className={styles.answer} data-kind="reject">
            <XIcon weight="bold" />
          </span>
          <span className={styles.answer} data-kind="approve" data-delivery-approve="">
            <CheckIcon weight="bold" />
          </span>
        </span>
      </p>
      <p className={styles.log}>
        <Face name={CLIENT} />
        <span className={styles.logText}>
          <span data-when="waiting">{copy.pending}</span>
          <span data-when="approved">{copy.log}</span>
        </span>
      </p>
    </div>
  );
}

const workTones = ["amber", "green"] as const;

/* O portfólio publicado no domínio da pessoa: a janela do navegador com quem ela é e os projetos, e, por cima, o
   interruptor que põe um projeto na vitrine, como na tela de Portfólio. Sem `data-published` o interruptor desliga
   e o segundo projeto sai da vitrine; o movimento liga de novo. Sem movimento, fica publicado. */
function PortfolioMock({ copy }: { copy: Mocks["portfolio"] }) {
  const picked = copy.works[copy.works.length - 1];
  return (
    <div className={styles.showcase} aria-hidden="true" data-delivery-portfolio="" data-published="">
      <div className={styles.window}>
        <p className={styles.windowBar}>
          <span className={styles.lights}>
            <i />
            <i />
            <i />
          </span>
          <span className={styles.address}>
            <LockSimpleIcon weight="fill" /> {copy.domain}
          </span>
        </p>
        <p className={styles.owner}>
          <Avatar name={OWNER} size="sm" className={styles.face} />
          <span className={styles.grow}>
            <strong>{OWNER}</strong>
            <small>{copy.headline}</small>
          </span>
        </p>
        <div className={styles.works}>
          {copy.works.map((work, index) => (
            <p key={work.name} className={styles.work} data-tone={workTones[index % workTones.length]} data-fresh={work === picked ? "" : undefined}>
              <span className={styles.cover}>
                <i>{work.name.slice(0, 1)}</i>
              </span>
              <strong>{work.name}</strong>
              <small>{work.kind}</small>
            </p>
          ))}
        </div>
      </div>
      <p className={styles.pick}>
        <Mark name={picked.name} />
        <span className={styles.grow}>
          <strong>{picked.name}</strong>
          <small>{copy.shown}</small>
        </span>
        <span className={styles.switch}>
          <i />
        </span>
      </p>
    </div>
  );
}

/* Um ícone por fato, na ordem do texto: etapas, o que o cartão mostra, o que a ficha guarda, a equipe. */
const factIcons: Icon[] = [KanbanIcon, FlagIcon, PaperclipIcon, UsersThreeIcon];

/**
 * A seção de entrega do site público: projetos, tarefas, acompanhamento, aprovações e portfólio. O título e o
 * texto de apoio em cima; embaixo, quatro cartões com telas vivas desenhadas em HTML e CSS: o quadro de tarefas em
 * que um cartão anda de coluna, a página de acompanhamento que avança de etapa, o pedido de aprovação que vira
 * aprovado e o portfólio publicado. As telas são enfeite, fora da árvore de acessibilidade: o que elas mostram está
 * dito no título e no texto de cada cartão. A marcação é do servidor e já sai legível parada; o laço das telas
 * entra por cima, em `DeliveryMotion`.
 */
export function DeliverySection({ locale }: { locale: SiteLocale }) {
  const copy = deliveryCopy[locale];
  const { cards, mocks } = copy;

  return (
    <section id={SECTION_ID} className={styles.section} aria-labelledby="site-entrega">
      <DeliveryMotion target={SECTION_ID} />
      <div className={styles.head}>
        <h2 id="site-entrega" className={styles.title} data-reveal="">
          {copy.title}
        </h2>
        <p className={styles.lead} data-reveal="">
          {copy.lead}
        </p>
      </div>

      <div className={styles.grid}>
        <article className={styles.card} data-area="board" data-reveal="">
          <BoardMock copy={mocks.board} />
          <div className={styles.boardCopy}>
            <div className={styles.copy}>
              <h3>{cards.board.title}</h3>
              <p>{cards.board.text}</p>
            </div>
            <ul className={styles.facts}>
              {copy.facts.map((fact, index) => {
                const Glyph = factIcons[index % factIcons.length];
                return (
                  <li key={fact.title}>
                    <Glyph aria-hidden="true" />
                    <strong>{fact.title}</strong>
                    <span>{fact.text}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </article>

        <article className={styles.card} data-area="tracking" data-reveal="">
          <TrackingMock copy={mocks.tracking} />
          <h3>{cards.tracking.title}</h3>
          <p>{cards.tracking.text}</p>
        </article>

        <article className={styles.card} data-area="approval" data-reveal="">
          <ApprovalMock copy={mocks.approval} />
          <h3>{cards.approval.title}</h3>
          <p>{cards.approval.text}</p>
        </article>

        <article className={styles.card} data-area="portfolio" data-reveal="">
          <div className={styles.copy}>
            <h3>{cards.portfolio.title}</h3>
            <p>{cards.portfolio.text}</p>
            <a href="#planos" className={styles.link}>
              {copy.plansLink} <ArrowRightIcon aria-hidden="true" />
            </a>
          </div>
          <PortfolioMock copy={mocks.portfolio} />
        </article>
      </div>
    </section>
  );
}
