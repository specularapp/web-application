import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  ChatCircleTextIcon,
  CheckCircleIcon,
  CheckIcon,
  DeviceMobileIcon,
  DownloadSimpleIcon,
  EyeIcon,
  HandCoinsIcon,
  InfoIcon,
  LinkSimpleIcon,
  LockSimpleIcon,
  PaletteIcon,
  ReceiptIcon,
  SealCheckIcon,
  SignatureIcon,
  TrendUpIcon,
  XIcon,
  type Icon,
} from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Text } from "@/components/ui/text";
import contractPage from "@/features/contracts/components/contract-public-view.module.css";
import { ContractDocument } from "@/features/contracts/document";
import { ChargePublicView } from "@/features/finance/components/charge-public-view";
import { ProjectTrackingPublic } from "@/features/projects/components/project-tracking-public";
import { QuoteDocument } from "@/features/quotes/components/quote-document";
import { siteConfig } from "@/lib/metadata";
import { cx } from "@/lib/utils/cx";
import type { SiteLocale } from "../locales";
import { clientCopy } from "./client.copy";
import { ClientMotion } from "./client-motion";
import { clientSample, type ClientSample } from "./client.sample";
import { ClientSurvey } from "./client-survey";
import styles from "./client.module.css";

type Copy = (typeof clientCopy)[SiteLocale];
type PageId = keyof Copy["pages"];
type PointId = keyof Copy["points"];

const order: { id: PageId; icon: Icon }[] = [
  { id: "quote", icon: ReceiptIcon },
  { id: "contract", icon: SignatureIcon },
  { id: "charge", icon: HandCoinsIcon },
  { id: "tracking", icon: TrendUpIcon },
  { id: "survey", icon: ChatCircleTextIcon },
];

/* A rota de cada página no aplicativo, para o endereço da janela. */
const paths: Record<PageId, string> = { quote: "orcamento", contract: "contrato", charge: "cobranca", tracking: "acompanhar", survey: "pesquisa" };

const points: { id: PointId; icon: Icon }[] = [
  { id: "account", icon: DeviceMobileIcon },
  { id: "brand", icon: PaletteIcon },
  { id: "viewed", icon: EyeIcon },
  { id: "link", icon: LinkSimpleIcon },
];

/* A peça que muda quando a ação acontece: o antes e o depois ocupam a mesma caixa, e a moldura troca um pelo outro
   quando ganha `data-step="done"`. Sem movimento fica o antes, que é a página como o cliente a recebe. */
function Swap({ before, after, className }: { before: ReactNode; after: ReactNode; className?: string }) {
  return (
    <div className={cx(styles.swap, className)}>
      <div className={styles.before}>{before}</div>
      <div className={styles.after}>{after}</div>
    </div>
  );
}

/* O aviso que a página mostra depois da ação, com os mesmos textos do sistema, numa pílula escura e opaca: sobre
   a página clara ele se lê sem o documento aparecer por trás. */
function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className={styles.notice}>
      <SealCheckIcon weight="fill" />
      <span className={styles.noticeCopy}>
        <b>{title}</b>
        <span>{text}</span>
      </span>
    </div>
  );
}

/* O orçamento: a folha Padrão inteira, a mesma do link e do PDF, no tamanho de A4, sobre o fundo da página pública. */
function QuoteScreen({ sample }: { sample: ClientSample }) {
  return (
    <div className={styles.desk}>
      <div className={styles.paper}>
        <QuoteDocument quote={sample.quote} />
      </div>
    </div>
  );
}

/* A barra flutuante do orçamento: baixar, detalhes, aprovar e recusar. Depois de aprovado os dois botões saem e a
   resposta entra no lugar; a troca é por `display`, para a barra ter sempre a largura do que mostra. */
function QuoteBar() {
  return (
    <div className={styles.bar}>
      <IconButton label="Baixar o orçamento em PDF" variant="ghost" size="sm">
        <DownloadSimpleIcon />
      </IconButton>
      <IconButton label="Detalhes do orçamento" variant="ghost" size="sm">
        <InfoIcon />
      </IconButton>
      <span className={styles.divider} />
      <span className={styles.barBefore}>
        <Button size="sm" radius="md" iconStart={<CheckIcon weight="bold" />} data-client-press="">
          Aprovar
        </Button>
        <Button variant="ghost" size="sm" radius="md" iconStart={<XIcon weight="bold" />}>
          Recusar
        </Button>
      </span>
      <span className={styles.barAfter}>
        <CheckCircleIcon weight="fill" />
        Você aprovou
      </span>
    </div>
  );
}

/* O contrato: o cabeçalho da parte que abriu o link e a folha escrita pelo modelo da casa, com as assinaturas no pé.
   A contratada já assinou; a assinatura da contratante é o movimento que desenha, no lugar em que a página a põe. */
function ContractScreen({ sample }: { sample: ClientSample }) {
  const { contract } = sample;
  const party = contract.parties[1];

  return (
    <div className={contractPage.page}>
      <header className={contractPage.top}>
        <div className={contractPage.heading}>
          <Text as="p" variant="caption1" tone="secondary">
            {contract.reference}
          </Text>
          <Text as="p" variant="title3" weight="semibold">
            {contract.title}
          </Text>
          <Text as="p" variant="footnote" tone="secondary">
            Para {party.name}, como contratante
            {contract.expiresAt ? `, até ${format(parseISO(contract.expiresAt), "d 'de' MMMM", { locale: ptBR })}` : ""}
          </Text>
        </div>
      </header>
      <div className={contractPage.paper}>
        <ContractDocument contract={contract} />
      </div>
    </div>
  );
}

function ContractBar() {
  return (
    <div className={styles.bar}>
      <Button variant="ghost" size="sm" radius="md" iconStart={<DownloadSimpleIcon />}>
        Baixar PDF
      </Button>
      <span className={styles.barBefore}>
        <Button size="sm" radius="md" iconStart={<SignatureIcon />} data-client-press="">
          Assinar
        </Button>
      </span>
      <span className={styles.barAfter}>
        <CheckCircleIcon weight="fill" />
        Assinado por todas as partes
      </span>
    </div>
  );
}

function Screen({ page, sample }: { page: PageId; sample: ClientSample }) {
  if (page === "quote") return <QuoteScreen sample={sample} />;
  if (page === "contract") return <ContractScreen sample={sample} />;
  /* A cobrança e o acompanhamento são a página real duas vezes, antes e depois da ação, uma sobre a outra. */
  if (page === "charge") {
    return <Swap before={<ChargePublicView charge={sample.charge.open} issuerName={sample.organization.name} />} after={<ChargePublicView charge={sample.charge.reported} issuerName={sample.organization.name} />} />;
  }
  if (page === "tracking") return <Swap before={<ProjectTrackingPublic tracking={sample.tracking.before} />} after={<ProjectTrackingPublic tracking={sample.tracking.after} />} />;
  return <ClientSurvey survey={sample.survey} organization={sample.organization} contact={sample.contact} />;
}

/* O aviso de depois da ação, nos textos que cada página do sistema mostra. A pesquisa agradece na própria página. */
const notices: Partial<Record<PageId, { title: string; text: string }>> = {
  quote: { title: "Orçamento aprovado", text: "Estúdio Lume já foi avisada e entra em contato para começar." },
  contract: { title: "Contrato assinado por todas as partes", text: "A cópia assinada foi enviada por e-mail para as duas partes." },
  charge: { title: "Aviso enviado", text: "Estúdio Lume vai conferir e confirmar o recebimento." },
};

/**
 * "O que o seu cliente vê": as páginas que o cliente final abre pelo link, sem conta e sem instalar nada. Cada
 * moldura mostra a **página real do sistema**, e não um desenho dela: a folha Padrão do orçamento
 * (`QuoteDocument`), a folha do contrato escrita pelo modelo da casa (`ContractDocument`), a página de cobrança
 * (`ChargePublicView`), a de acompanhamento (`ProjectTrackingPublic`) e a pesquisa (`SurveyPage`), todas com a
 * venda de exemplo de `client.sample.ts`. A página é montada na largura em que foi desenhada e reduzida por
 * `scale` até caber na moldura, como o link do orçamento já faz com a folha no celular. Por ser a página real, o
 * que está escrito dentro dela é o português do sistema em qualquer idioma do site.
 *
 * As páginas do cliente são claras, então cada moldura é uma ilha de tema claro (`data-scheme="light"`) dentro da
 * página escura do site, vestida de janela de Mac: a barra de título com as três bolinhas e o endereço da página
 * no aplicativo. As janelas são enfeite: ficam `inert` e fora da árvore de acessibilidade, e quem lê por leitor de
 * tela tem a legenda de cada uma e os pontos de baixo.
 *
 * A marcação é do servidor e já sai legível, com cada página no estado de antes da ação e o trilho rolando de
 * lado. O movimento entra por cima em `ClientMotion`, que lê os atributos `data-client-*` daqui.
 */
export function ClientSection({ locale }: { locale: SiteLocale }) {
  const copy = clientCopy[locale];
  const sample = clientSample();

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

      <div className={styles.showcase}>
        {/* As abas só aparecem com o movimento ligado: sem ele o trilho rola de lado e as legendas dizem o resto. */}
        <div className={styles.tabs} role="group" aria-label={copy.rail} data-client-tabs="">
          {order.map(({ id, icon: TabIcon }, index) => (
            <button key={id} type="button" className={styles.tab} aria-pressed={index === 0} data-client-tab={id}>
              <TabIcon weight="regular" aria-hidden="true" />
              {copy.pages[id].tab}
            </button>
          ))}
        </div>

        <div className={styles.rail} role="region" aria-label={copy.rail} tabIndex={0} data-client-rail="">
          <ul className={styles.row}>
            {order.map(({ id }, index) => (
              <li key={id} className={styles.item} data-client-item={id} data-active={index === 0 ? "" : undefined}>
                {/* A janela: a barra de título com as três bolinhas e o endereço da página, e a página embaixo. */}
                <div className={styles.window} aria-hidden="true" inert data-scheme="light">
                  <div className={styles.chrome}>
                    <span className={styles.lights}>
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className={styles.address}>
                      <LockSimpleIcon weight="fill" />
                      {siteConfig.hosts.app}/{paths[id]}
                    </span>
                  </div>
                  <div className={styles.frame} data-page={id} data-client-frame="">
                    <div className={styles.viewport} data-client-viewport="">
                      <div className={styles.scroll} data-document="" data-client-scroll="">
                        <Screen page={id} sample={sample} />
                      </div>
                    </div>
                    {id === "quote" && <QuoteBar />}
                    {id === "contract" && <ContractBar />}
                    {notices[id] && <Notice {...notices[id]} />}
                    <svg className={styles.cursor} viewBox="0 0 24 24" data-client-cursor="">
                      <path d="M5 3.2v16.4l4.6-4.3 2.9 6.5 2.9-1.3-2.9-6.4h6.3Z" />
                    </svg>
                  </div>
                </div>
                <h3>{copy.pages[id].name}</h3>
                <p>{copy.pages[id].text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <ul className={styles.points}>
        {points.map((point) => (
          <li key={point.id} className={styles.point} data-reveal="">
            {/* O ícone vai em traço: o preenchido da casa é montado por máscara e, nestes desenhos, saía borrado. */}
            <span className={styles.glyph} aria-hidden="true">
              <point.icon weight="regular" />
            </span>
            <h3>{copy.points[point.id].title}</h3>
            <p>{copy.points[point.id].text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
