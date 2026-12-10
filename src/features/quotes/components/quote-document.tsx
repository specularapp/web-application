import type { ReactNode } from "react";
import { AnimatedMoney } from "@/components/ui/animated-number";
import { Badge } from "@/components/ui/badge";
import { Text } from "@/components/ui/text";
import { CatalogArtwork } from "@/features/catalog/components/catalog-artwork";
import { catalogHueFor } from "@/features/catalog/list-options";
import type { CatalogUnit } from "@/features/catalog/summary";
import { rounded } from "@/lib/corners";
import { siteConfig } from "@/lib/metadata";
import { cx } from "@/lib/utils/cx";
import { formatMoney } from "@/lib/utils/format";
import type { Quote, QuoteLine } from "../summary";
import { isCourtesy, lineTotal, quoteTotals } from "../totals";
import { QuoteFooter, QuoteIntro, QuoteMasthead, QuoteNotes, QuoteParties, QuotePayment, QuoteTotals } from "./quote-document-parts";
import { QuoteVariantDocument } from "./quote-variant-document";
import { QuoteSignature } from "./quote-signature";
import styles from "./quote-document.module.css";

export type QuoteDocumentProps = {
  quote: Quote;
  /** `page` é o documento público, no tamanho de folha; `preview` é a folha reduzida do editor. */
  variant?: "page" | "preview";
  /** O que fecha o documento no público: os botões de aprovar e recusar. No editor não há. */
  actions?: ReactNode;
  className?: string;
};

/* A unidade encurtada para caber ao lado do valor, como a pessoa fala: "R$ 2.500,00 /prj". */
const unitShort: Record<CatalogUnit, string> = {
  project: "/prj",
  hour: "/h",
  month: "/mês",
  unit: "/un",
  box: "/cx",
  pack: "/pct",
  kit: "/kit",
  roll: "/rolo",
  meter: "/m",
  square_meter: "/m²",
  kilogram: "/kg",
};

const countFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/* A arte do item na linha: a mesma do catálogo, porque o matiz nasce do nome em `catalogHueFor`, então o
   mesmo item desenha igual nas duas telas. **A foto do item entra aqui** (2026-09-17, a pedido): ela vem do
   catálogo pelo vínculo da linha, e só quando não há foto é que vale a arte gerada, que é o que a folha
   mostrava em todo item. Exportada porque a coluna de itens da tabela mostra as mesmas artes, em bolinha
   (2026-09-10). */
export const lineArtwork = (line: QuoteLine) => ({
  id: line.catalogItemId ?? line.id,
  name: line.name,
  imageUrl: line.imageUrl,
  hue: catalogHueFor(line.name),
});

/* Na folha a arte sai em cinza (2026-10-26, a pedido: "tire essas cores do documento"): o papel é neutro, e a
   cor do item fica para as telas de quem vende. */
const sheetArtwork = (line: QuoteLine) => ({ ...lineArtwork(line), hue: "gray" as const });

// O documento do orçamento, o que o cliente recebe pelo link e o que o editor mostra em prévia (2026-09-09,
// sobre uma referência de fatura do usuário). É um só componente nas duas telas, para o que a pessoa vê ao
// montar ser exatamente o que o cliente recebe. Uma folha neutra, em preto e branco como papel (2026-10-26,
// a pedido, sem a aura de cor que vinha do matiz da equipe), com a logo dela, e tudo o que um orçamento diz: número, emissão e validade; para
// quem e quem vende; as linhas em tabela compacta, com a arte do item, quantidade, unitário com a unidade e
// total, e a etiqueta de cortesia no que é brinde; formas de pagamento, parcelas e a oferta de à vista, ao
// lado dos totais; observações; o espaço centralizado para o vendedor assinar; e o selo discreto de que a
// Specular gerou o documento, com o endereço onde conferir e as marcas dos meios de pagamento. Sem `use client`: o público monta no servidor e o
// editor o embute pronto. A folha é uma ilha de tema claro (`data-scheme="light"`), porque papel é branco em
// qualquer tema, e a impressão vira uma folha A4 de verdade.
export function QuoteDocument({ quote, variant = "page", actions, className }: QuoteDocumentProps) {
  /* Os outros modelos (2026-12-10) são a mesma folha com as mesmas peças, arrumadas de outro jeito em `QuoteVariantDocument`. */
  if (quote.layout !== "standard") return <QuoteVariantDocument quote={quote} variant={variant} actions={actions} className={className} />;

  const totals = quoteTotals(quote);

  return (
    <article
      className={cx(styles.sheet, className)}
      data-scheme="light"
      data-variant={variant}
      data-banner={quote.issuer.bannerUrl ? "" : undefined}
      {...rounded("lg", { clip: true })}
    >
      <QuoteMasthead quote={quote} banner={Boolean(quote.issuer.bannerUrl)} />

      <QuoteIntro quote={quote} />

      <QuoteParties quote={quote} />

      {/* A tabela é a parte mais compacta do documento (pedido de 2026-09-09): a arte do item, o nome em
          medium com a descrição embaixo em legenda, a quantidade só no número e o unitário com a unidade. */}
      <section className={styles.items} aria-labelledby={`${quote.id}-items`}>
        <Text as="h2" id={`${quote.id}-items`} variant="caption1" weight="semibold" tone="secondary" className={styles.eyebrow}>
          Itens do orçamento
        </Text>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col" className={styles.end}>
                Qtd.
              </th>
              <th scope="col" className={styles.end}>
                Unitário
              </th>
              <th scope="col" className={styles.end}>
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {quote.lines.map((line) => (
              <tr key={line.id}>
                <td>
                  <span className={styles.line}>
                    <CatalogArtwork item={sheetArtwork(line)} size="sm" className={styles.lineArt} />
                    <span className={styles.lineCopy}>
                      <span className={styles.lineName}>
                        {line.name}
                        {/* A cortesia em cinza, como o resto da folha (2026-10-26): o texto já diz se ela vale
                            só hoje. */}
                        {isCourtesy(line) && (
                          <Badge tone="neutral" size="sm" className={styles.courtesy}>
                            {line.courtesy === "today" ? "Cortesia hoje" : "Cortesia"}
                          </Badge>
                        )}
                      </span>
                      {line.description && <span className={styles.lineDescription}>{line.description}</span>}
                    </span>
                  </span>
                </td>
                <td className={styles.end}>{countFormat.format(line.quantity)}</td>
                <td className={styles.end}>
                  <span className={isCourtesy(line) ? styles.struck : undefined}>{formatMoney(line.unitPrice)}</span>
                  <span className={styles.per}>{unitShort[line.unit]}</span>
                </td>
                <td className={cx(styles.end, styles.strong)}>{isCourtesy(line) ? "Grátis" : <AnimatedMoney cents={lineTotal(line)} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className={styles.summary} aria-label="Pagamento e totais">
        <QuotePayment quote={quote} totals={totals} />
        <QuoteTotals quote={quote} totals={totals} />
      </section>

      <QuoteNotes quote={quote} />

      {/* A assinatura de quem responde pelo orçamento fecha o documento (2026-09-10, a pedido, no lugar da
          linha em branco que existia para assinar à mão): o rosto de quem vendeu com o registro ao lado. A
          data é a do envio, que é quando o documento saiu assinado; num rascunho ainda não há envio, então o
          registro não aparece. */}
      <QuoteSignature owner={quote.owner} signedAt={quote.sentAt} host={siteConfig.hosts.app} />

      {actions && <div className={styles.actions}>{actions}</div>}

      <QuoteFooter />
    </article>
  );
}
