import { Logo } from "@/components/layout/logo";
import { Avatar } from "@/components/ui/avatar";
import {
  BriefcaseIcon,
  ChartLineUpIcon,
  ChatsCircleIcon,
  CheckIcon,
  ClipboardTextIcon,
  CurrencyCircleDollarIcon,
  FileTextIcon,
  FolderSimpleIcon,
  KanbanIcon,
  LightningIcon,
  ListChecksIcon,
  ReceiptIcon,
  SignatureIcon,
  TableIcon,
  TextAaIcon,
  UsersThreeIcon,
  XIcon,
  type Icon,
} from "@/components/ui/icon";
import type { Tone } from "../base";
import type { SiteLocale } from "../locales";
import { CompareMotion } from "./compare-motion";
import { compareCopy, compareItems, type CompareItem } from "./compare.copy";
import styles from "./compare.module.css";

/* O que não muda com o idioma: o ícone da ferramenta solta, o do módulo que a troca, a cor do módulo e a
   inclinação do cartão solto. A inclinação vai num atributo porque o CSS a desenha e o movimento a desfaz no voo. */
const looks: Record<CompareItem, { tool: Icon; module: Icon; tone: Tone; tilt: -3 | -2 | 2 | 3 }> = {
  clients: { tool: TableIcon, module: UsersThreeIcon, tone: "lilac", tilt: -3 },
  quote: { tool: TextAaIcon, module: FileTextIcon, tone: "blue", tilt: 2 },
  contract: { tool: SignatureIcon, module: SignatureIcon, tone: "coral", tilt: -2 },
  charge: { tool: ReceiptIcon, module: ReceiptIcon, tone: "green", tilt: 3 },
  tasks: { tool: KanbanIcon, module: ListChecksIcon, tone: "amber", tilt: 2 },
  inbox: { tool: ChatsCircleIcon, module: ChatsCircleIcon, tone: "blue", tilt: -3 },
  finance: { tool: ChartLineUpIcon, module: CurrencyCircleDollarIcon, tone: "mint", tilt: 3 },
  forms: { tool: ClipboardTextIcon, module: ClipboardTextIcon, tone: "lilac", tilt: -2 },
  portfolio: { tool: FolderSimpleIcon, module: BriefcaseIcon, tone: "coral", tilt: 2 },
  flows: { tool: LightningIcon, module: LightningIcon, tone: "amber", tilt: -3 },
};

/* A cliente de exemplo é a mesma das outras telas do site, em qualquer idioma. */
const CLIENT = { person: "Marina Duarte", company: "Duarte Arquitetura" };

/**
 * "No lugar de dez ferramentas": o antes e o depois de quem toca a operação com ferramentas soltas. À esquerda os
 * dez cartões tracejados e tortos, um por tipo de ferramenta, sem marca nenhuma; à direita o cartão do Specular com
 * os dez módulos que as trocam, na mesma ordem. As duas listas são conteúdo, e não enfeite: saem do servidor
 * completas e legíveis. No computador o `CompareMotion` leva cada cartão solto até o módulo dele conforme a página
 * rola; no celular e com movimento reduzido ficam as duas listas, uma embaixo da outra. Depois vem a tabela curta,
 * tarefa por tarefa, que no celular vira uma ficha por linha.
 */
export function CompareSection({ locale }: { locale: SiteLocale }) {
  const { title, text, before, after, table } = compareCopy[locale];

  return (
    <section id="comparar" className={styles.root} aria-labelledby="site-comparar" data-compare="">
      <CompareMotion />
      <div className={styles.head}>
        <h2 id="site-comparar" className={styles.title} data-reveal="">
          {title}
        </h2>
        <p className={styles.lead} data-reveal="">
          {text}
        </p>
      </div>

      <div className={styles.stage} data-compare-stage="" data-reveal="">
        <div className={styles.before}>
          <h3 className={styles.sideTitle}>{before.title}</h3>
          <p className={styles.sideNote}>{before.note}</p>
          <ul className={styles.loose}>
            {compareItems.map((id) => {
              const { tool: ToolIcon, tilt } = looks[id];
              return (
                <li key={id} className={styles.tool} data-tilt={tilt} data-compare-tool="">
                  <span className={styles.chip} data-compare-chip="">
                    <ToolIcon aria-hidden="true" />
                    {before.tools[id]}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className={styles.after}>
          <h3 className={styles.sideTitle}>{after.title}</h3>
          <p className={styles.sideNote}>{after.note}</p>
          <div className={styles.product}>
            <span className={styles.glow} aria-hidden="true" data-compare-glow="" />
            <p className={styles.productHead}>
              <Logo variant="logotipo" height={18} />
              <span className={styles.count}>{after.count}</span>
            </p>
            <span className={styles.meter} aria-hidden="true">
              <i data-compare-meter="" />
            </span>
            <ul className={styles.slots}>
              {compareItems.map((id) => {
                const { module: ModuleIcon, tone } = looks[id];
                return (
                  <li key={id} className={styles.slot} data-tone={tone} data-compare-slot="">
                    <span className={styles.slotIcon} aria-hidden="true">
                      <ModuleIcon weight="fill" />
                    </span>
                    {after.modules[id]}
                  </li>
                );
              })}
            </ul>
            <p className={styles.record}>
              <span aria-hidden="true">
                <Avatar name={CLIENT.person} size="xs" className={styles.face} />
              </span>
              <span className={styles.recordCopy}>
                <strong>{CLIENT.company}</strong>
                <span>{after.record}</span>
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className={styles.versus} data-reveal="">
        <h3 id="site-comparar-tabela" className={styles.versusTitle}>
          {table.title}
        </h3>
        <table className={styles.table} aria-labelledby="site-comparar-tabela">
          <thead>
            <tr>
              <th scope="col">{table.task}</th>
              <th scope="col">{table.loose}</th>
              <th scope="col">{table.specular}</th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.task}>
                <th scope="row">{row.task}</th>
                <td data-label={table.loose} data-side="loose">
                  <span className={styles.cell}>
                    <XIcon weight="bold" aria-hidden="true" />
                    {row.loose}
                  </span>
                </td>
                <td data-label={table.specular} data-side="specular">
                  <span className={styles.cell}>
                    <CheckIcon weight="bold" aria-hidden="true" />
                    {row.specular}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
