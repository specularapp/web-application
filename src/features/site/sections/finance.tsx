import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ArrowsClockwiseIcon,
  CalculatorIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockCounterClockwiseIcon,
  ClockIcon,
  CopyIcon,
  GlobeIcon,
  HandCoinsIcon,
  LinkIcon,
  PaletteIcon,
  PaperPlaneTiltIcon,
  PixLogoIcon,
  ReceiptIcon,
  SealCheckIcon,
  TrendUpIcon,
  type Icon,
} from "@/components/ui/icon";
import { cx } from "@/lib/utils/cx";
import { formatMoney } from "@/lib/utils/format";
import type { SiteLocale } from "../locales";
import { financeCopy, financeFacts, type FinanceFact } from "./finance.copy";
import { FinanceMotion } from "./finance-motion";
import styles from "./finance.module.css";

type Mocks = (typeof financeCopy)[SiteLocale]["mocks"];

/* Os valores de exemplo, em centavos. Uma cobrança de três parcelas iguais atravessa as telas: a segunda parcela é
   a que o cliente paga no link, e por isso o saldo, as entradas e o que falta receber andam o valor dela. */
const REFERENCE = "COB-2026-0031";
const INVOICE = "NF-2026-0003";
const INSTALLMENT = 240_000;
const TOTAL = INSTALLMENT * 3;
const BALANCE = 4_832_000;
const INFLOW = 3_240_000;
const OUTFLOW = 1_185_000;
const RECEIVABLE = 1_860_000;
const PAYABLE = 624_000;

/* As curvas do gráfico num quadro de 644 por 220: sete trechos de 92, o sexto ponto é hoje e os dois últimos são
   a projeção. As alças são horizontais, então a curva passa pelos pontos sem ultrapassar nenhum. */
const INCOME_PATH = "M0,168 C46,168 46,138 92,138 C138,138 138,150 184,150 C230,150 230,96 276,96 C322,96 322,112 368,112 C414,112 414,58 460,58";
const EXPENSE_PATH = "M0,190 C46,190 46,176 92,176 C138,176 138,182 184,182 C230,182 230,160 276,160 C322,160 322,172 368,172 C414,172 414,150 460,150";
const FORECAST_PATH = "M460,58 C506,58 506,74 552,74 C598,74 598,40 644,40";

const factIcons: Record<FinanceFact, Icon> = { receipt: HandCoinsIcon, reminder: PaperPlaneTiltIcon, history: ClockCounterClockwiseIcon, recurring: ArrowsClockwiseIcon };

const billLooks: { icon: Icon; amount: number; tone: "warning" | "neutral" | "success" }[] = [
  { icon: GlobeIcon, amount: 18_900, tone: "warning" },
  { icon: CalculatorIcon, amount: 45_000, tone: "neutral" },
  { icon: PaletteIcon, amount: 31_200, tone: "success" },
];

/* As últimas movimentações do caixa: o lado (entrou ou saiu), o valor e o meio. Os nomes vêm do texto. */
const moveLooks: { side: "in" | "out"; amount: number; method: string }[] = [
  { side: "in", amount: INSTALLMENT, method: "Pix" },
  { side: "out", amount: 31_200, method: "Boleto" },
  { side: "in", amount: 640_000, method: "Pix" },
];

/** Um valor que o movimento conta de `from` até `to` quando a parcela é paga. O servidor já escreve o valor final. */
function Count({ from, to }: { from: number; to: number }) {
  return (
    <span className={styles.count} data-finance-count="" data-from={from} data-to={to}>
      {formatMoney(to)}
    </span>
  );
}

/* O fluxo de caixa: o saldo, as duas curvas do período, a projeção pontilhada depois de hoje, os três números e as
   últimas movimentações. As curvas ficam dentro de uma máscara que abre da esquerda para a direita, e é isso que
   as desenha. */
function CashMock({ copy }: { copy: Mocks["cash"] }) {
  return (
    <div className={styles.cash} aria-hidden="true" data-finance-cash="">
      <div className={styles.cashHead}>
        <p className={styles.balance}>
          <small>{copy.balance}</small>
          <strong>
            <Count from={BALANCE - INSTALLMENT} to={BALANCE} />
          </strong>
          <em>
            <TrendUpIcon weight="bold" /> {copy.delta}
          </em>
        </p>
        <b className={styles.pill}>{copy.period}</b>
      </div>
      <p className={styles.legend}>
        <span data-series="income">{copy.legend.income}</span>
        <span data-series="expense">{copy.legend.expense}</span>
        <span data-series="forecast">{copy.legend.forecast}</span>
      </p>
      <div className={styles.plot}>
        <div className={styles.trace} data-finance-trace="">
          <svg className={styles.chart} viewBox="0 0 644 220" preserveAspectRatio="none">
            <defs>
              <linearGradient id="finance-area" x1="0" y1="0" x2="0" y2="1">
                <stop className={styles.areaStart} offset="0" />
                <stop className={styles.areaEnd} offset="1" />
              </linearGradient>
            </defs>
            <path d={`${INCOME_PATH} L460,220 L0,220 Z`} fill="url(#finance-area)" />
            <path className={styles.line} data-series="expense" d={EXPENSE_PATH} />
            <path className={styles.line} data-series="income" d={INCOME_PATH} />
          </svg>
        </div>
        <div className={styles.trace} data-finance-forecast="">
          <svg className={styles.chart} viewBox="0 0 644 220" preserveAspectRatio="none">
            <path className={styles.line} data-series="forecast" d={FORECAST_PATH} />
          </svg>
        </div>
        <i className={styles.today} data-finance-today="" />
        <p className={styles.entry} data-finance-entry="">
          <span className={styles.entryMark}>
            <CheckIcon weight="bold" />
          </span>
          <span className={styles.grow}>
            <strong>{copy.entry.title}</strong>
            <small>{copy.entry.detail}</small>
          </span>
          <strong className={styles.count}>+ {formatMoney(INSTALLMENT)}</strong>
        </p>
      </div>
      <p className={styles.axis}>
        {copy.axis.map((label, index) => (
          <span key={label} data-today={index === 5 ? "" : undefined}>
            {label}
          </span>
        ))}
      </p>
      <div className={styles.figures}>
        <p data-series="income">
          <small>{copy.figures.income}</small>
          <strong>
            <Count from={INFLOW - INSTALLMENT} to={INFLOW} />
          </strong>
        </p>
        <p data-series="expense">
          <small>{copy.figures.expense}</small>
          <strong className={styles.count}>{formatMoney(OUTFLOW)}</strong>
        </p>
        <p data-series="forecast">
          <small>{copy.figures.due}</small>
          <strong>
            <Count from={RECEIVABLE + INSTALLMENT} to={RECEIVABLE} />
          </strong>
        </p>
      </div>
      <div className={styles.moves}>
        <p className={styles.label}>{copy.moves.title}</p>
        <ul className={styles.rows}>
          {copy.moves.rows.map((row, index) => {
            const { side, amount, method } = moveLooks[index];
            const Glyph = side === "in" ? ArrowDownLeftIcon : ArrowUpRightIcon;
            return (
              <li key={row.title} className={styles.row}>
                <span className={styles.tile} data-side={side}>
                  <Glyph weight="bold" />
                </span>
                <span className={styles.grow}>
                  <strong>{row.title}</strong>
                  <small>{row.text}</small>
                </span>
                <span className={styles.rowEnd}>
                  <strong>
                    {side === "in" ? "+" : "-"} {formatMoney(amount)}
                  </strong>
                  <small>{method}</small>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/* A página que o cliente abre pelo link: quem cobra, o valor da parcela, como pagar por Pix e o botão de avisar.
   A situação anda como no sistema: em aberto, aviso enviado pelo cliente e paga quando a equipe confirma. O
   servidor manda a cena final (`paid`), que é a que fica para quem não tem movimento. */
function ChargeMock({ copy }: { copy: Mocks["charge"] }) {
  return (
    <div className={cx(styles.pay, styles.live)} aria-hidden="true" data-finance-charge="" data-state="paid">
      <p className={styles.payBar}>
        <span>
          <LinkIcon /> {copy.link}
        </span>
        <b className={styles.pill}>{copy.access}</b>
      </p>
      <p className={styles.docHead}>
        <small>
          {copy.issuer} {REFERENCE}
        </small>
        <span className={styles.swap} data-align="end">
          <b className={styles.badge} data-tone="info" data-when="open">
            {copy.statuses.open}
          </b>
          <b className={styles.badge} data-tone="warning" data-when="reported">
            {copy.statuses.reported}
          </b>
          <b className={styles.badge} data-tone="success" data-when="paid">
            <CheckCircleIcon weight="fill" /> {copy.statuses.paid}
          </b>
        </span>
        <strong>{copy.title}</strong>
      </p>
      <p className={styles.payAmount}>
        <strong className={styles.count}>{formatMoney(INSTALLMENT)}</strong>
        <small>{copy.step}</small>
      </p>
      <p className={styles.payMethod}>
        <span className={styles.tile} data-tone="mint">
          <PixLogoIcon weight="fill" />
        </span>
        <span className={styles.grow}>
          <strong>{copy.method}</strong>
          <small>{copy.key} 7d1c…b02f</small>
        </span>
        <CopyIcon />
      </p>
      <p className={styles.swap}>
        <b className={styles.payButton} data-when="open" data-finance-press="">
          <HandCoinsIcon /> {copy.action}
        </b>
        <span className={styles.payNote} data-when="reported">
          <ClockIcon /> {copy.waiting}
        </span>
        <span className={styles.payNote} data-tone="success" data-when="paid">
          <CheckCircleIcon weight="fill" /> {copy.confirmed}
        </span>
      </p>
    </div>
  );
}

/* As parcelas da mesma cobrança: a primeira já paga, a segunda mudando junto com o link e a terceira por vir. A
   régua de cima enche um terço a cada parcela baixada. */
function PlanMock({ copy }: { copy: Mocks["plan"] }) {
  return (
    <div className={cx(styles.plan, styles.live)} aria-hidden="true" data-finance-plan="" data-state="paid">
      <p className={styles.planHead}>
        <span>
          <ReceiptIcon /> {REFERENCE}
        </span>
        <b className={styles.pill}>{copy.count}</b>
      </p>
      <p className={styles.progress}>
        <span>
          <Count from={INSTALLMENT} to={INSTALLMENT * 2} /> {copy.received[0]} {formatMoney(TOTAL)} {copy.received[1]}
        </span>
        <i className={styles.bar}>
          <i />
        </i>
      </p>
      <ul className={styles.rows}>
        <li className={styles.row}>
          <span className={styles.step} data-done="">
            <CheckIcon weight="bold" />
          </span>
          <span className={styles.grow}>
            <strong>{copy.labels[0]}</strong>
            <small>{copy.first}</small>
          </span>
          <span className={styles.rowEnd}>
            <strong>{formatMoney(INSTALLMENT)}</strong>
            <b className={styles.badge} data-tone="success">
              {copy.statuses.paid}
            </b>
          </span>
        </li>
        <li className={styles.row}>
          <span className={cx(styles.step, styles.swap)} data-current="">
            <i data-when="open">2</i>
            <CheckIcon weight="bold" data-when="paid" />
          </span>
          <span className={styles.grow}>
            <strong>{copy.labels[1]}</strong>
            <span className={styles.swap}>
              <small data-when="open">{copy.second.open}</small>
              <small data-when="paid">{copy.second.paid}</small>
            </span>
          </span>
          <span className={styles.rowEnd}>
            <strong>{formatMoney(INSTALLMENT)}</strong>
            <span className={styles.swap} data-align="end">
              <b className={styles.badge} data-tone="info" data-when="open">
                {copy.statuses.open}
              </b>
              <b className={styles.badge} data-tone="success" data-when="paid">
                {copy.statuses.paid}
              </b>
            </span>
          </span>
        </li>
        <li className={styles.row}>
          <span className={styles.step}>
            <i>3</i>
          </span>
          <span className={styles.grow}>
            <strong>{copy.labels[2]}</strong>
            <small>{copy.third}</small>
          </span>
          <span className={styles.rowEnd}>
            <strong>{formatMoney(INSTALLMENT)}</strong>
            <b className={styles.badge} data-tone="neutral">
              {copy.statuses.open}
            </b>
          </span>
        </li>
      </ul>
    </div>
  );
}

/* A nota fiscal registrada, em papel claro: enquanto aguarda, os dados fiscais são só o lugar deles; conciliada,
   o número, o código e a data aparecem e o selo vira "autorizada". No pé, o título a receber que nasceu com ela. */
function InvoiceMock({ copy }: { copy: Mocks["invoice"] }) {
  return (
    <div className={cx(styles.note, styles.live)} aria-hidden="true" data-finance-invoice="" data-state="authorized">
      <p className={styles.docHead}>
        <small>NFS-e, {INVOICE}</small>
        <span className={styles.swap} data-align="end">
          <b className={styles.badge} data-tone="warning" data-when="pending">
            <ClockIcon /> {copy.statuses.pending}
          </b>
          <b className={styles.badge} data-tone="success" data-when="authorized">
            <SealCheckIcon weight="fill" /> {copy.statuses.authorized}
          </b>
        </span>
        <strong>{copy.client}</strong>
      </p>
      <dl className={styles.noteRows}>
        <div>
          <dt>{copy.rows.number}</dt>
          <dd>000128</dd>
        </div>
        <div>
          <dt>{copy.rows.code}</dt>
          <dd>A7F2-9K1D</dd>
        </div>
        <div>
          <dt>{copy.rows.date}</dt>
          <dd>{copy.rows.dateValue}</dd>
        </div>
      </dl>
      <p className={styles.noteFoot}>
        <span>
          <LinkIcon /> {copy.receivable}
        </span>
        <strong className={styles.count}>{formatMoney(TOTAL)}</strong>
      </p>
    </div>
  );
}

/* O que vence nos próximos 30 dias, dos dois lados, e as contas a pagar mais próximas. A régua reparte a largura
   na proporção entre o que há a receber e o que há a pagar. */
function BillsMock({ copy }: { copy: Mocks["bills"] }) {
  return (
    <div className={styles.bills} aria-hidden="true">
      <p className={styles.label}>{copy.window}</p>
      <div className={styles.sides}>
        <p data-side="in">
          <small>{copy.receivable}</small>
          <strong>
            <Count from={RECEIVABLE + INSTALLMENT} to={RECEIVABLE} />
          </strong>
        </p>
        <p data-side="out">
          <small>{copy.payable}</small>
          <strong className={styles.count}>{formatMoney(PAYABLE)}</strong>
        </p>
      </div>
      <i className={styles.split} data-finance-split="">
        <i data-side="in" />
        <i data-side="out" />
      </i>
      <ul className={styles.rows}>
        {copy.rows.map((row, index) => {
          const { icon: Glyph, amount, tone } = billLooks[index];
          return (
            <li key={row.name} className={styles.row}>
              <span className={styles.tile}>
                <Glyph />
              </span>
              <span className={styles.grow}>
                <strong>{row.name}</strong>
                <small>{row.party}</small>
              </span>
              <span className={styles.rowEnd}>
                <strong>{formatMoney(amount)}</strong>
                <b className={styles.badge} data-tone={tone}>
                  {row.due}
                </b>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * A seção de cobrança e financeiro do site público: o título, o texto de apoio e uma composição de cinco cartões
 * que contam uma história só. O cartão grande é o fluxo de caixa, com o gráfico que se desenha ao entrar na tela;
 * ao lado, o link que o cliente abre e as parcelas da cobrança; embaixo, a nota fiscal e as contas a pagar. Quando
 * o pagamento é confirmado no link, a parcela vira paga, a entrada aparece no gráfico e o saldo sobe.
 *
 * A marcação é do servidor e sai na cena final, legível sem JavaScript; o movimento entra por cima em
 * `FinanceMotion`, que lê os atributos `data-finance-*`. Os cartões e os títulos usam `data-reveal`, do movimento
 * global da página. As telas são enfeite e ficam fora da árvore de acessibilidade.
 */
export function FinanceSection({ locale }: { locale: SiteLocale }) {
  const { title, text, cards, facts, mocks } = financeCopy[locale];

  return (
    <section id="financeiro" className={styles.section} aria-labelledby="site-financeiro" data-finance="">
      <FinanceMotion />
      <div className={styles.head}>
        <h2 id="site-financeiro" className={styles.title} data-reveal="">
          {title}
        </h2>
        <p className={styles.lead} data-reveal="">
          {text}
        </p>
      </div>
      <div className={styles.grid} data-finance-stage="">
        <article className={styles.card} data-area="cash" data-reveal="">
          <CashMock copy={mocks.cash} />
          <h3>{cards.cash.title}</h3>
          <p>{cards.cash.text}</p>
        </article>
        <article className={styles.card} data-area="charge" data-reveal="">
          <ChargeMock copy={mocks.charge} />
          <h3>{cards.charge.title}</h3>
          <p>{cards.charge.text}</p>
        </article>
        <article className={styles.card} data-area="plan" data-reveal="">
          <PlanMock copy={mocks.plan} />
          <h3>{cards.plan.title}</h3>
          <p>{cards.plan.text}</p>
        </article>
        <article className={styles.card} data-area="invoice" data-reveal="">
          <InvoiceMock copy={mocks.invoice} />
          <h3>{cards.invoice.title}</h3>
          <p>{cards.invoice.text}</p>
        </article>
        <article className={styles.card} data-area="bills" data-reveal="">
          <BillsMock copy={mocks.bills} />
          <h3>{cards.bills.title}</h3>
          <p>{cards.bills.text}</p>
        </article>
      </div>
      <ul className={styles.facts}>
        {financeFacts.map((id) => {
          const Glyph = factIcons[id];
          return (
            <li key={id} className={styles.fact} data-reveal="">
              <Glyph />
              <h3>{facts[id].title}</h3>
              <p>{facts[id].text}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
