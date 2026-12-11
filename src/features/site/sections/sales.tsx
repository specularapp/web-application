import { Avatar } from "@/components/ui/avatar";
import {
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  EyeIcon,
  FilePdfIcon,
  FileTextIcon,
  FunnelIcon,
  LinkSimpleIcon,
  PackageIcon,
  PaperPlaneTiltIcon,
  ReceiptIcon,
  SealCheckIcon,
  ShoppingCartIcon,
  SignatureIcon,
  TruckIcon,
  WrenchIcon,
  type Icon,
} from "@/components/ui/icon";
import { company } from "@/lib/company";
import type { SiteLocale } from "../locales";
import { salesCopy, type SalesCopy } from "./sales.copy";
import { SalesMotion } from "./sales-motion";
import styles from "./sales.module.css";

/* Quem aparece nas telas: a cliente e a pessoa da equipe, as mesmas da prévia do topo do site, e o documento
   da mesma venda (o orçamento de R$ 12.800,00 que vira contrato e pedido). */
const CLIENT = "Marina Duarte";
const AGENT = "Camila Reis";
const QUOTE_NUMBER = "ORC-2026-0005";
const QUOTE_TOTAL = "R$ 12.800,00";

const Face = ({ name }: { name: string }) => <Avatar name={name} size="xs" className={styles.face} />;

/** O texto de um bloco: a etiqueta do módulo, o título, a frase e os três fatos. */
function Copy({ block, icon: Glyph }: { block: SalesCopy["funnel" | "quote" | "contract" | "orders"]; icon: Icon }) {
  return (
    <div className={styles.copy}>
      <p className={styles.tag}>
        <Glyph weight="fill" aria-hidden="true" />
        {block.tag}
      </p>
      <h3>{block.title}</h3>
      <p className={styles.text}>{block.text}</p>
      <ul className={styles.points}>
        {block.points.map((point) => (
          <li key={point}>
            <CheckIcon weight="bold" aria-hidden="true" />
            {point}
          </li>
        ))}
      </ul>
    </div>
  );
}

type StageId = keyof SalesCopy["funnel"]["stages"];
type Heat = keyof SalesCopy["funnel"]["heat"];

/* As quatro colunas do quadro, com a oportunidade que já mora em cada uma. A que viaja é outra: a da venda que as
   demais telas contam. */
const columns: { id: StageId; deal: { name: string; value: string; heat: Heat; owner: string } }[] = [
  { id: "lead", deal: { name: "Estúdio Lume", value: "R$ 4.600", heat: "cold", owner: "Sam Costa" } },
  { id: "contact", deal: { name: "Padaria Aurora", value: "R$ 3.200", heat: "warm", owner: AGENT } },
  { id: "proposal", deal: { name: "Loja Bloom", value: "R$ 5.400", heat: "warm", owner: "Maya Lins" } },
  { id: "won", deal: { name: "Clínica Vitalis", value: "R$ 9.600", heat: "hot", owner: AGENT } },
];

function Deal({ name, value, heat, label, owner, stage }: { name: string; value: string; heat: Heat; label: string; owner: string; stage?: StageId }) {
  return (
    <div className={styles.deal} data-deal={stage}>
      <p className={styles.dealName}>{name}</p>
      <p className={styles.dealValue}>{value}</p>
      <p className={styles.dealFoot}>
        <span className={styles.heat} data-heat={heat}>
          {label}
        </span>
        <Face name={owner} />
      </p>
      {stage && (
        <span className={styles.dealWon}>
          <CheckIcon weight="bold" />
        </span>
      )}
    </div>
  );
}

/* O funil: uma coluna por etapa e, em cada uma, uma cópia da oportunidade que viaja. Só a cópia da etapa em vigor
   (`data-stage` no quadro) aparece; o `SalesMotion` troca a etapa e faz a cópia nova sair de onde a anterior
   estava, que é o cartão sendo arrastado. Mudar um nó de pai aqui quebraria a árvore que o React guarda. */
function FunnelMock({ copy }: { copy: SalesCopy["funnel"] }) {
  return (
    <div className={styles.board} aria-hidden="true" data-sales-board="" data-stage="proposal">
      {columns.map((column) => (
        <div key={column.id} className={styles.column} data-column={column.id}>
          <p className={styles.columnHead}>
            <i />
            {copy.stages[column.id]}
          </p>
          <Deal {...column.deal} label={copy.heat[column.deal.heat]} />
          <Deal name="Duarte Arquitetura" value="R$ 12.800" heat="hot" label={copy.heat.hot} owner={AGENT} stage={column.id} />
        </div>
      ))}
    </div>
  );
}

const layouts = ["standard", "essential", "compact", "summary"] as const;

const quoteStatuses: { id: keyof SalesCopy["quote"]["statuses"]; icon: Icon }[] = [
  { id: "sent", icon: PaperPlaneTiltIcon },
  { id: "viewed", icon: EyeIcon },
  { id: "approved", icon: CheckCircleIcon },
];

type Sheet = SalesCopy["quote"]["sheet"];

const itemValues: Record<keyof Sheet["items"], string> = { identity: "R$ 2.800,00", site: "R$ 7.800,00", kit: "R$ 2.200,00" };

/** Uma linha de item do documento; `detail` acrescenta a linha de descrição que só o modelo completo traz. */
function Line({ sheet, item, detail }: { sheet: Sheet; item: keyof Sheet["items"]; detail?: boolean }) {
  return (
    <p className={styles.line}>
      <span>
        {sheet.items[item]}
        {detail && <i />}
      </span>
      <span>{itemValues[item]}</span>
    </p>
  );
}

const Total = ({ sheet }: { sheet: Sheet }) => (
  <p className={styles.total}>
    <span>{sheet.total}</span>
    <strong>{QUOTE_TOTAL}</strong>
  </p>
);

/* O orçamento: o mesmo documento nos quatro modelos, um sobre o outro na mesma célula, e só o do `data-layout`
   em vigor à vista. Cada folha desenha o que distingue o modelo de verdade: o banner do Padrão, os grupos por tipo
   do Essencial, as linhas finas do Compacto e o quadro de total, pagamento e validade do Resumo no topo. Embaixo,
   o link público e a situação, que anda de enviado a aprovado. */
function QuoteMock({ copy }: { copy: SalesCopy["quote"] }) {
  const { sheet } = copy;
  return (
    <div className={styles.screen} aria-hidden="true" data-sales-quote="" data-layout="standard" data-status="approved">
      <div className={styles.bar}>
        <span className={styles.reference}>
          <FileTextIcon weight="fill" />
          {QUOTE_NUMBER}
        </span>
        <span className={styles.statuses}>
          {quoteStatuses.map(({ id, icon: Glyph }) => (
            <b key={id} className={styles.status} data-status={id}>
              <Glyph weight="fill" />
              {copy.statuses[id]}
            </b>
          ))}
        </span>
      </div>
      <div className={styles.quote}>
        <ul className={styles.models}>
          {layouts.map((layout) => (
            <li key={layout} className={styles.model} data-model={layout}>
              <strong>{copy.models[layout].name}</strong>
              <span>{copy.models[layout].note}</span>
            </li>
          ))}
        </ul>
        <div className={styles.sheets}>
          <div className={styles.sheet} data-sheet="standard">
            <p className={styles.banner}>
              <strong>{sheet.name}</strong>
              <span>Duarte Arquitetura</span>
            </p>
            <p className={styles.sheetHead}>
              <span>{sheet.label}</span>
              <span>{QUOTE_NUMBER}</span>
            </p>
            <Line sheet={sheet} item="identity" detail />
            <Line sheet={sheet} item="site" detail />
            <Line sheet={sheet} item="kit" detail />
            <Total sheet={sheet} />
          </div>
          <div className={styles.sheet} data-sheet="essential">
            <p className={styles.sheetHead}>
              <strong>{sheet.name}</strong>
              <span>{QUOTE_NUMBER}</span>
            </p>
            <p className={styles.group}>{sheet.groups.services}</p>
            <Line sheet={sheet} item="identity" />
            <Line sheet={sheet} item="site" />
            <p className={styles.group}>{sheet.groups.products}</p>
            <Line sheet={sheet} item="kit" />
            <Total sheet={sheet} />
          </div>
          <div className={styles.sheet} data-sheet="compact" data-dense="">
            <p className={styles.sheetHead}>
              <strong>{sheet.name}</strong>
              <span>{QUOTE_NUMBER}</span>
            </p>
            <Line sheet={sheet} item="identity" />
            <Line sheet={sheet} item="site" />
            <Line sheet={sheet} item="kit" />
            <Total sheet={sheet} />
            <p className={styles.sentence}>{sheet.paymentValue}</p>
          </div>
          <div className={styles.sheet} data-sheet="summary">
            <div className={styles.summary}>
              <p>
                <span>{sheet.total}</span>
                <strong>{QUOTE_TOTAL}</strong>
              </p>
              <p>
                <span>{sheet.payment}</span>
                {sheet.paymentValue}
              </p>
              <p>
                <span>{sheet.validity}</span>
                {sheet.validityValue}
              </p>
            </div>
            <Line sheet={sheet} item="identity" />
            <Line sheet={sheet} item="site" />
            <Line sheet={sheet} item="kit" />
          </div>
        </div>
      </div>
      <p className={styles.share}>
        <span className={styles.address}>
          <LinkSimpleIcon />
          <span>{new URL(company.app).host}/orcamento</span>
        </span>
        <span className={styles.chip}>
          <FilePdfIcon weight="fill" />
          PDF
        </span>
      </p>
    </div>
  );
}

/* Os dois traços de assinatura, desenhados à mão no quadro de 120 por 36. Cada um é um caminho só, sem levantar a
   caneta, para o tracejado que o desenha andar de uma ponta à outra. */
const strokes = {
  client: "M6 26 C12 6 22 4 20 20 C18 32 30 8 38 16 C44 22 46 30 54 20 C60 12 66 28 74 21 C84 12 92 26 114 14",
  issuer: "M8 22 C16 2 24 32 32 16 C38 4 46 30 56 18 C62 10 70 30 78 20 C86 10 96 30 112 18",
};

const contractStatuses: { id: keyof SalesCopy["contract"]["statuses"]; icon: Icon }[] = [
  { id: "waiting", icon: ClockIcon },
  { id: "partial", icon: SignatureIcon },
  { id: "signed", icon: CheckCircleIcon },
];

/* O contrato: a folha ligada ao orçamento de origem e, no pé, as duas partes. `data-signed` diz quantas já
   assinaram (nenhuma, só quem contrata, as duas), e o CSS desenha o traço, acende o registro e troca a etiqueta. */
function ContractMock({ copy }: { copy: SalesCopy["contract"] }) {
  const { paper } = copy;
  const parties = [
    { id: "client", name: CLIENT, role: paper.client, stamp: paper.stamps[0] },
    { id: "issuer", name: AGENT, role: paper.issuer, stamp: paper.stamps[1] },
  ] as const;

  return (
    <div className={styles.screen} aria-hidden="true" data-sales-contract="" data-signed="2">
      <div className={styles.bar}>
        <span className={styles.reference}>
          <SignatureIcon weight="fill" />
          CTR-2026-0003
        </span>
        <span className={styles.badges}>
          {contractStatuses.map(({ id, icon: Glyph }, index) => (
            <b key={id} className={styles.badge} data-when={index} data-badge={id}>
              <Glyph weight="fill" />
              {copy.statuses[id]}
            </b>
          ))}
        </span>
      </div>
      <div className={styles.paper}>
        <p className={styles.paperTitle}>{paper.name}</p>
        <p className={styles.origin}>
          <FileTextIcon weight="fill" />
          <span>
            {paper.origin} {QUOTE_NUMBER}
          </span>
          <strong>{QUOTE_TOTAL}</strong>
        </p>
        <span className={styles.prose}>
          <i />
          <i />
          <i />
          <i />
        </span>
        <div className={styles.parties}>
          {parties.map((party) => (
            <div key={party.id} className={styles.party} data-party={party.id}>
              <svg className={styles.stroke} viewBox="0 0 120 36" fill="none">
                <path d={strokes[party.id]} pathLength={1} />
              </svg>
              <p className={styles.signer}>
                <Face name={party.name} />
                <span>
                  <strong>{party.name}</strong>
                  <small>{party.role}</small>
                </span>
              </p>
              <p className={styles.stamp}>
                <SealCheckIcon weight="fill" />
                {party.stamp}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

type OrderStage = keyof SalesCopy["orders"]["stages"];

/* As situações do pedido na ordem do caminho, com os glifos de `features/sales/kinds.ts`. */
const orderStages: { id: OrderStage; icon: Icon }[] = [
  { id: "open", icon: ClockIcon },
  { id: "production", icon: WrenchIcon },
  { id: "progress", icon: TruckIcon },
  { id: "invoiced", icon: ReceiptIcon },
  { id: "done", icon: PackageIcon },
];

/* Quanto do pedido já foi entregue e faturado em cada situação (0 nada, 1 parte, 2 tudo), na mesma régua do
   sistema: em andamento é parte entregue ou faturada, faturado é tudo faturado, concluído é tudo dos dois. */
const orderMeters: { id: keyof SalesCopy["orders"]["meters"]; levels: number[] }[] = [
  { id: "delivered", levels: [0, 0, 1, 1, 2] },
  { id: "invoiced", levels: [0, 0, 1, 2, 2] },
];

/** A situação em que a tela sai do servidor, e fica quando não há movimento: em andamento. */
const ORDER_STEP = 2;

/* O pedido: de onde nasceu, a régua das situações e as duas barras do que já foi entregue e faturado. O
   `SalesMotion` anda a régua e lê de `data-levels` o quanto cada barra enche em cada passo. */
function OrdersMock({ copy }: { copy: SalesCopy["orders"] }) {
  return (
    <div className={styles.screen} aria-hidden="true" data-sales-orders="">
      <div className={styles.bar}>
        <span className={styles.reference}>
          <ShoppingCartIcon weight="fill" />
          PED-2026-0012
        </span>
        <span className={styles.chip}>
          <FileTextIcon weight="fill" />
          {copy.origin} {QUOTE_NUMBER}
        </span>
      </div>
      <p className={styles.orderHead}>
        <Face name={CLIENT} />
        <span>
          <strong>Duarte Arquitetura</strong>
          <small>{QUOTE_TOTAL}</small>
        </span>
      </p>
      <ol className={styles.rail}>
        {orderStages.map(({ id, icon: Glyph }, index) => (
          <li key={id} className={styles.step} data-order-step="" data-state={index < ORDER_STEP ? "done" : index === ORDER_STEP ? "current" : undefined}>
            <i>
              <Glyph weight="fill" />
            </i>
            <span>{copy.stages[id]}</span>
          </li>
        ))}
      </ol>
      <div className={styles.meters}>
        {orderMeters.map((meter) => (
          <p key={meter.id} className={styles.meter} data-order-meter="" data-levels={meter.levels.join(",")} data-level={meter.levels[ORDER_STEP]}>
            <span>{copy.meters[meter.id]}</span>
            <i />
          </p>
        ))}
      </div>
    </div>
  );
}

/**
 * A seção de vendas do site público: o caminho de uma venda em quatro cartões, cada um com a tela do módulo
 * desenhada em HTML e CSS no lugar de captura. O funil e o pedido ocupam a largura toda, com o texto de um lado e
 * a tela do outro, em lados trocados; o orçamento e o contrato dividem a fileira do meio, com a tela em cima.
 *
 * As telas saem do servidor já num estado que faz sentido parado (a proposta enviada, o orçamento aprovado, o
 * contrato assinado, o pedido em andamento), que é o que fica sem JavaScript e com movimento reduzido. O
 * `SalesMotion` entra por cima e só troca os atributos `data-*` que o CSS desenha. A entrada de cada peça é a
 * do site (`data-reveal`, no `SiteMotion`).
 */
export function SalesSection({ locale }: { locale: SiteLocale }) {
  const copy = salesCopy[locale];

  return (
    <section id="vendas" className={styles.section} aria-labelledby="site-vendas" data-sales="">
      <SalesMotion />
      <div className={styles.head}>
        <h2 id="site-vendas" className={styles.display} data-reveal="">
          {copy.title}
        </h2>
        <p className={styles.lead} data-reveal="">
          {copy.lead}
        </p>
      </div>
      <div className={styles.grid}>
        <article className={styles.card} data-area="funnel" data-tone="amber" data-reveal="">
          <Copy block={copy.funnel} icon={FunnelIcon} />
          <FunnelMock copy={copy.funnel} />
        </article>
        <article className={styles.card} data-area="quote" data-tone="blue" data-reveal="">
          <QuoteMock copy={copy.quote} />
          <Copy block={copy.quote} icon={FileTextIcon} />
        </article>
        <article className={styles.card} data-area="contract" data-tone="coral" data-reveal="">
          <ContractMock copy={copy.contract} />
          <Copy block={copy.contract} icon={SignatureIcon} />
        </article>
        <article className={styles.card} data-area="orders" data-tone="mint" data-reveal="">
          <OrdersMock copy={copy.orders} />
          <Copy block={copy.orders} icon={ShoppingCartIcon} />
        </article>
      </div>
    </section>
  );
}
