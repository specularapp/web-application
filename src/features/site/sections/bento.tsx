import { Avatar } from "../components/site-avatar";
import { BrandIcon } from "@/components/ui/brand-icon";
import { ArrowDownLeftIcon, CheckIcon, FolderSimpleIcon, LinkSimpleIcon, ListChecksIcon, LockIcon, SealCheckIcon, UserPlusIcon, UsersThreeIcon } from "@/components/ui/icon";
import type { SiteCopy } from "../content";
import { Logo } from "@/components/layout/logo";
import type { SiteLocale } from "../locales";
import { bentoCopy } from "./bento.copy";
import { journeyCopy } from "./journey.copy";
import styles from "./bento.module.css";

type Mocks = SiteCopy["mocks"];

/* O cursor das cenas: a seta e o nome de quem mexe, numa etiqueta preta. */
const Cursor = ({ name, id }: { name: string; id: string }) => (
  <span className={styles.cursor} data-cursor={id}>
    <svg viewBox="0 0 20 20">
      <path d="M4 2.5v14l3.8-3.5 2.6 5.6 2.4-1.1-2.5-5.5h5.2z" />
    </svg>
    <b>{name}</b>
  </span>
);

/* Os feixes da cena da caixa, num quadro de 600 por 200: do centro do logo de cada canal até o centro da marca, em
   curva. O CSS posiciona os logos e a marca pelos mesmos números, em porcentagem do quadro. */
const beams = [
  { channel: "whatsapp", d: "M 96 56 C 220 56, 190 150, 300 150" },
  { channel: "instagram", d: "M 504 56 C 380 56, 410 150, 300 150" },
] as const;

/**
 * "WhatsApp e Instagram na mesma caixa" (2026-12-11, reconstruída a pedido: "está horrível mesmo ... reconstrua e
 * pegue referência para deixar melhor e mais interessante"). A referência é a dos bentos de integração: os logos de
 * verdade dos dois canais em cima, ligados por feixes em curva à marca da Specular no meio, e embaixo a pilha de
 * notificações. A cada mensagem o logo do canal pulsa, um traço de luz na cor dele corre pelo feixe até a marca,
 * que conta mais uma, e a conversa cai na frente da pilha, com as anteriores recuando atrás dela. No fim a da frente
 * é passada para a Camila. As conversas vêm da mais antiga para a mais nova, que é a ordem em que chegam; sem
 * movimento ficam as três últimas empilhadas.
 */
export function InboxScene({ locale }: { locale: SiteLocale }) {
  const copy = bentoCopy[locale].inbox;
  const arrivals = [...copy.rows].reverse();
  return (
    <div className={styles.unified} aria-hidden="true" data-bento="inbox">
      <div className={styles.stage}>
        <svg className={styles.beams} viewBox="0 0 600 200">
          {beams.map((beam) => (
            <g key={beam.channel}>
              <path className={styles.beam} d={beam.d} />
              <path className={styles.beamRun} d={beam.d} pathLength={1} data-beam={beam.channel} />
            </g>
          ))}
        </svg>
        {beams.map((beam) => (
          <span key={beam.channel} className={styles.source} data-source={beam.channel}>
            <i data-ripple="" />
            <BrandIcon name={`networks/${beam.channel}`} color />
          </span>
        ))}
        <span className={styles.hubCore} data-hub="">
          <Logo variant="icon" height={24} className={styles.coreMark} />
          <b className={styles.unread} data-count="">
            {copy.rows.length}
          </b>
        </span>
      </div>
      <ul className={styles.stack}>
        {arrivals.map((row, index) => (
          <li key={row.name} className={styles.note} data-note="" data-channel={row.channel}>
            <span className={styles.noteFace}>
              <Avatar name={row.name} size="sm" />
              <i>
                <BrandIcon name={`networks/${row.channel}`} color />
              </i>
            </span>
            <span className={styles.noteText}>
              <span>
                <strong>{row.name}</strong>
                <time>{row.time}</time>
              </span>
              <small>{row.text}</small>
            </span>
            {index === arrivals.length - 1 && (
              <em className={styles.passed} data-passed="">
                <Avatar name="Camila Reis" size="xs" /> {copy.passed}
              </em>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* As ferramentas que a pessoa junta hoje para fazer o que o Specular faz sozinho, cada uma com o logo de verdade, na
   ordem dos módulos que a frase do cartão cita: HubSpot (funil), Canva (orçamentos), Notion (contratos e
   documentos), Stripe (cobrança), Google Sheets (financeiro e estoque), Trello (projetos), Asana (tarefas), Zapier
   (automações), Behance (portfólio) e WhatsApp (atendimento). */
const tools = ["skills/hubspot", "canva", "skills/notion", "skills/stripe", "skills/googlesheets", "skills/trello", "skills/asana", "skills/zapier", "networks/behance", "networks/whatsapp"];

/**
 * "Um sistema no lugar de dez" (2026-12-11, a pedido: "use o ícone da logo real de cada sistema que faça o que
 * fazemos"). Os logos das dez ferramentas orbitam a marca da Specular, num bloco preto no meio; de tempo em tempo
 * todos são puxados para dentro dela e voltam para a órbita.
 */
export function ModulesScene() {
  return (
    <div className={styles.orbit} aria-hidden="true" data-bento="modules">
      <span className={styles.ring} />
      <span className={styles.ring} data-outer="" />
      {tools.map((tool, index) => (
        <span key={tool} className={styles.planet} data-planet={index}>
          <BrandIcon name={tool} color />
        </span>
      ))}
      <span className={styles.core} data-core="">
        <Logo variant="icon" height={26} className={styles.coreMark} />
      </span>
    </div>
  );
}

/**
 * O endereço do documento, no cartão preto de "Cada equipe vê só o que é seu": a rota pública e a chave longa (sem o
 * domínio, que tomaria a pílula inteira na coluna estreita), que
 * de tempo em tempo embaralha e assenta numa nova, com o cadeado fechando. A chave que sai do servidor é fixa; a
 * nova só nasce no navegador.
 */
export function VaultLink() {
  return (
    <div className={styles.link} aria-hidden="true" data-bento="vault">
      <span className={styles.linkLock} data-lock="">
        <LockIcon weight="fill" />
      </span>
      <span className={styles.linkText}>
        /orcamento/<b data-token="">k7Qz2mVx9pLd4RtWc8NbYh3F</b>
      </span>
    </div>
  );
}

/* A lista do que é só da equipe, em papel claro saindo pela ponta do cartão preto. */
export function VaultList({ copy }: { copy: Mocks["vault"] }) {
  return (
    <div className={styles.vault} aria-hidden="true">
      <p className={styles.vaultHead}>
        <UsersThreeIcon /> {copy.title}
      </p>
      {copy.rows.map((name) => (
        <p key={name} className={styles.vaultRow} data-vault-row="">
          <FolderSimpleIcon /> {name}
        </p>
      ))}
    </div>
  );
}

/**
 * "A equipe inteira no mesmo lugar". O projeto aberto com as tarefas e três pessoas mexendo nele ao mesmo tempo,
 * cada uma com o seu cursor: a Maya conclui uma tarefa, a Camila pega outra para si e o Sam convida mais alguém,
 * que entra no grupo do alto.
 */
export function TeamScene({ locale }: { locale: SiteLocale }) {
  const copy = bentoCopy[locale].team;
  return (
    <div className={styles.team} aria-hidden="true" data-bento="team">
      <div className={styles.board}>
        <p className={styles.boardHead}>
          <strong>
            <ListChecksIcon /> {copy.board}
          </strong>
          <span className={styles.faces}>
            <Avatar name="Maya Lins" size="xs" />
            <Avatar name="Camila Reis" size="xs" />
            <Avatar name="Sam Costa" size="xs" />
            <span className={styles.joiner} data-joiner="">
              <Avatar name="Lia Prado" size="xs" />
            </span>
            <b className={styles.invite} data-invite="">
              <UserPlusIcon /> {copy.invite}
            </b>
          </span>
        </p>
        {copy.tasks.map((task, index) => (
          <p key={task} className={styles.task} data-task={index} data-done={index === 0 ? "" : undefined}>
            <span className={styles.check} data-check="">
              <CheckIcon weight="bold" />
            </span>
            <span className={styles.taskName}>{task}</span>
            <span className={styles.assignee} data-assignee="">
              {index === 1 && (
                <span data-assigned="">
                  <Avatar name="Camila Reis" size="xs" />
                </span>
              )}
            </span>
          </p>
        ))}
      </div>
      <Cursor id="maya" name="Maya" />
      <Cursor id="camila" name="Camila" />
      <Cursor id="sam" name="Sam" />
    </div>
  );
}

/**
 * "Do orçamento ao contrato, sem redigitar" (2026-12-11, redesenhado duas vezes a pedido, a última: "mais
 * profissional e sem cara de IA"). Dois documentos retos, lado a lado, em papel claro sobre o cartão preto, com o
 * conteúdo de verdade da venda de exemplo: o orçamento com os itens, o total e o selo de aprovado, e o contrato
 * ligado a ele, com a origem, o mesmo valor, as duas partes e o visto de quem assinou. O orçamento se monta e é
 * aprovado, o contrato nasce ao lado já com o valor, cada parte assina e o selo fecha. Sem movimento os dois estão
 * prontos. O texto dos documentos é o da seção do caminho da venda.
 */
export function HandoffScene({ locale }: { locale: SiteLocale }) {
  const copy = bentoCopy[locale].handoff;
  const quote = journeyCopy[locale].mocks.quote;
  const contract = journeyCopy[locale].mocks.contract;
  const parties: [string, string][] = [
    ["Marina Duarte", contract.client],
    ["Camila Reis", contract.issuer],
  ];
  return (
    <div className={styles.deal} aria-hidden="true" data-bento="handoff">
      <div className={styles.paper} data-paper="quote">
        <div className={styles.paperHead}>
          <span>
            <small>{quote.label} ORC-2026-0005</small>
            <strong>{quote.name}</strong>
          </span>
          <b className={styles.state} data-state="approved" data-approved="">
            <CheckIcon weight="bold" /> {copy.approved}
          </b>
        </div>
        <div className={styles.rows}>
          {quote.items.map(([name, value]) => (
            <p key={name} data-item="">
              <span>{name}</span>
              <span>{value}</span>
            </p>
          ))}
        </div>
        <p className={styles.sum} data-sum="">
          <span>{quote.total}</span>
          <strong>{quote.value}</strong>
        </p>
      </div>
      <span className={styles.joint} data-joint="">
        <LinkSimpleIcon />
      </span>
      <div className={styles.paper} data-paper="contract">
        <div className={styles.paperHead}>
          <span>
            <small>{copy.contract} CTR-2026-0003</small>
            <strong>{contract.name}</strong>
          </span>
        </div>
        <div className={styles.rows}>
          <p data-fact="">
            <span>{contract.origin}</span>
            <span>ORC-2026-0005</span>
          </p>
          <p data-fact="">
            <span>{copy.value}</span>
            <strong data-amount="">{quote.value}</strong>
          </p>
        </div>
        <div className={styles.parties}>
          {parties.map(([name, role]) => (
            <p key={name} data-party="">
              <Avatar name={name} size="xs" />
              <span className={styles.party}>
                <strong>{name}</strong>
                <small>{role}</small>
              </span>
              <i data-signed="">
                <CheckIcon weight="bold" />
              </i>
            </p>
          ))}
        </div>
        <p className={styles.state} data-state="signed" data-seal="">
          <SealCheckIcon weight="fill" /> {copy.signed}
        </p>
      </div>
    </div>
  );
}

/**
 * "Cobrança por Pix, boleto ou cartão" (2026-12-11, no lugar do cartão de automações, a pedido: "use outra coisa ...
 * já falamos muito de automação"). A página da cobrança que o cliente abre: a parcela, o valor, as três formas de
 * pagar com os logos de verdade e o QR do Pix; a forma é escolhida, o QR é lido, o pagamento aparece recebido e,
 * embaixo, a entrada cai no financeiro. O texto é o da seção do caminho da venda, que já diz que a entrada nasce
 * da baixa do pagamento. Sem movimento a parcela já está paga.
 */
export function BillingScene({ locale }: { locale: SiteLocale }) {
  const copy = journeyCopy[locale].mocks.charge;
  return (
    <div className={styles.pay} aria-hidden="true" data-bento="billing">
      <div className={styles.payCard}>
        <p className={styles.payHead}>
          <span>
            <small>{copy.label} COB-2026-0008</small>
            <strong>{copy.step}</strong>
          </span>
          <span className={styles.parcels}>
            <i data-parcel="" data-on="" />
            <i />
          </span>
        </p>
        <p className={styles.payAmount}>{copy.value}</p>
        <p className={styles.methods}>
          <span className={styles.method} data-method="pix" data-current="">
            <BrandIcon name="pix" className={styles.pixLogo} /> Pix
          </span>
          <span className={styles.method} data-method="boleto">
            <BrandIcon name="boleto" /> {copy.boleto}
          </span>
          <span className={styles.method} data-method="card">
            <BrandIcon name="cards/visa" color />
            <BrandIcon name="cards/mastercard" color />
          </span>
        </p>
        <div className={styles.qr}>
          <BrandIcon name="qr-model" color className={styles.qrCode} data-qr="" />
          <i className={styles.scan} data-scan="" />
          <span className={styles.paidMark} data-paid-mark="">
            <CheckIcon weight="bold" />
          </span>
        </div>
        <p className={styles.paid} data-paid="">
          <span className={styles.paidIcon}>
            <CheckIcon weight="bold" />
          </span>
          <span>
            <strong>{copy.paid}</strong>
            <small>{copy.detail}</small>
          </span>
        </p>
      </div>
      <i className={styles.payLink} data-pay-link="" />
      <p className={styles.entry} data-entry="">
        <span className={styles.entryIcon}>
          <ArrowDownLeftIcon weight="bold" />
        </span>
        <span>
          <strong>{copy.finance}</strong>
          <small>{copy.entry}</small>
        </span>
        <b data-entry-value="">+ {copy.value}</b>
      </p>
    </div>
  );
}
