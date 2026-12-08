import { CalendarBlankIcon, EnvelopeSimpleIcon, GlobeSimpleIcon, MapPinIcon, PhoneIcon, SealCheckIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { ReactNode } from "react";
import { AnimatedMoney } from "@/components/ui/animated-number";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BrandIcon } from "@/components/ui/brand-icon";
import { StoredImage } from "@/components/ui/stored-image";
import { Text } from "@/components/ui/text";
import { VerifiedSeal } from "@/components/ui/verified-seal";
import { CatalogArtwork } from "@/features/catalog/components/catalog-artwork";
import { catalogHueFor } from "@/features/catalog/list-options";
import type { CatalogUnit } from "@/features/catalog/summary";
import { rounded } from "@/lib/corners";
import { applyPattern } from "@/lib/masks";
import { siteConfig } from "@/lib/metadata";
import { cx } from "@/lib/utils/cx";
import { formatMoney } from "@/lib/utils/format";
import { paymentBrandLogos, paymentMethods, placeOf, siteOf } from "../labels";
import type { Quote, QuoteLine } from "../summary";
import { isCourtesy, lineTotal, quoteTotals } from "../totals";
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

const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMMM 'de' yyyy", { locale: ptBR });

/* A unidade encurtada para caber ao lado do valor, como a pessoa fala: "R$ 2.500,00 /prj". */
const unitShort: Record<CatalogUnit, string> = {
  project: "/prj",
  hour: "/h",
  month: "/mês",
  unit: "/un",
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
  const totals = quoteTotals(quote);
  const methods = quote.paymentMethods.length > 0 ? quote.paymentMethods : (["pix"] as const);
  /* O endereço de conferência sai curto, sem o token: a frase do selo fica numa linha só, e quem está com o
     documento na mão já tem o link inteiro na barra do navegador. */
  const verifyUrl = `${siteConfig.url.replace(/^https?:\/\//i, "")}/orcamento`;

  /* A oferta de quem paga de uma vez, na linha miúda embaixo do total. */
  const cashLine = quote.cashDiscount > 0 ? `À vista com ${quote.cashDiscount}% de desconto, por ${formatMoney(totals.cash)}` : null;

  return (
    <article
      className={cx(styles.sheet, className)}
      data-scheme="light"
      data-variant={variant}
      data-banner={quote.issuer.bannerUrl ? "" : undefined}
      {...rounded("lg", { clip: true })}
    >
      {/* O banner da equipe no topo da folha, de ponta a ponta (2026-12-07, a pedido: "o topo do orçamento com o
          banner e a logo da equipe"), com a logo redonda subindo sobre a borda dele, como no perfil da casa. */}
      {quote.issuer.bannerUrl && (
        <div className={styles.banner} aria-hidden="true">
          <StoredImage src={quote.issuer.bannerUrl} alt="" fill sizes="52rem" className={styles.bannerImage} />
        </div>
      )}

      <header className={styles.masthead}>
        <div className={styles.brand}>
          <span className={styles.logo}>
            <Avatar name={quote.issuer.name} src={quote.issuer.logoUrl ?? undefined} size="lg" shape={quote.issuer.bannerUrl ? "circle" : "rounded"} />
          </span>
          <div className={styles.brandCopy}>
            {/* O nome da equipe com o selo de verificado ao lado (2026-12-07, a pedido). */}
            <div className={styles.issuerName}>
              <Text as="p" variant="title3" weight="semibold" truncate>
                {quote.issuer.name}
              </Text>
              <VerifiedSeal label="Equipe verificada" className={styles.nameSeal} />
            </div>
            {/* Só e-mail e telefone (a pedido, 2026-09-09): é por onde o cliente responde, e o site já está
                no rodapé do documento. */}
            <ul className={styles.contacts} aria-label="Contatos da equipe">
              {quote.issuer.email && (
                <li>
                  <EnvelopeSimpleIcon aria-hidden="true" />
                  <span>{quote.issuer.email}</span>
                </li>
              )}
              {quote.issuer.phone && (
                <li>
                  <PhoneIcon aria-hidden="true" />
                  <span>{applyPattern("phone", quote.issuer.phone)}</span>
                </li>
              )}
            </ul>
          </div>
        </div>
        <div className={styles.kicker}>
          <Text as="span" variant="caption1" weight="semibold" tone="secondary" className={styles.eyebrow}>
            Orçamento
          </Text>
          {/* A situação do orçamento não entra no documento (a pedido, 2026-09-10): rascunho, enviado ou
              visto é régua de dentro da casa, e para quem recebe não quer dizer nada. Ela vive na tabela e
              na ficha, que são telas de quem vende. */}
          <Text as="p" variant="title2" weight="semibold" className={styles.number}>
            {quote.number}
          </Text>
        </div>
      </header>

      <section className={styles.intro} aria-labelledby={`${quote.id}-title`}>
        <Text as="h1" id={`${quote.id}-title`} variant="title1" weight="semibold" className={styles.title}>
          {quote.title}
        </Text>
        {/* Emissão e validade; quem vende fica só no cartão de vendedor, para não repetir (2026-09-09). */}
        <dl className={styles.facts}>
          <div>
            <dt>
              <CalendarBlankIcon aria-hidden="true" />
              Emitido em
            </dt>
            <dd>{longDate(quote.issuedAt)}</dd>
          </div>
          <div>
            <dt>
              <CalendarBlankIcon aria-hidden="true" />
              Válido até
            </dt>
            <dd>{quote.validUntil ? longDate(quote.validUntil) : "Sem prazo"}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.parties} aria-label="Partes">
        <div className={styles.party}>
          <Text as="h2" variant="caption1" weight="semibold" tone="secondary" className={styles.eyebrow}>
            Cliente
          </Text>
          <div className={styles.person}>
            <Avatar name={quote.client.name} src={quote.client.avatarUrl ?? undefined} size="sm" shape="rounded" />
            <div className={styles.personCopy}>
              <Text as="p" variant="headline" weight="semibold" truncate>
                {quote.client.company ?? quote.client.name}
              </Text>
              {quote.client.company && (
                <Text as="p" variant="footnote" tone="secondary" truncate>
                  {quote.client.name}
                </Text>
              )}
            </div>
          </div>
          <ul className={styles.details}>
            {quote.client.email && (
              <li>
                <EnvelopeSimpleIcon aria-hidden="true" />
                {quote.client.email}
              </li>
            )}
            {quote.client.phone && (
              <li>
                <PhoneIcon aria-hidden="true" />
                {applyPattern("phone", quote.client.phone)}
              </li>
            )}
            {(quote.client.city || quote.client.state) && (
              <li>
                <MapPinIcon aria-hidden="true" />
                {placeOf(quote.client)}
              </li>
            )}
          </ul>
        </div>
        <div className={styles.party}>
          <Text as="h2" variant="caption1" weight="semibold" tone="secondary" className={styles.eyebrow}>
            Vendedor
          </Text>
          <div className={styles.person}>
            <Avatar name={quote.owner.name} src={quote.owner.avatarUrl ?? undefined} size="sm" shape="rounded" />
            <div className={styles.personCopy}>
              <Text as="p" variant="headline" weight="semibold" truncate>
                {quote.owner.name}
              </Text>
              <Text as="p" variant="footnote" tone="secondary" truncate>
                {quote.owner.role ? `${quote.owner.role}, ${quote.issuer.name}` : quote.issuer.name}
              </Text>
            </div>
          </div>
          {/* O vendedor por inteiro (2026-10-26, a pedido): o e-mail dele, e na falta o da equipe, o telefone, o
              site e a cidade da equipe, que é por onde o cliente chega em quem vendeu. */}
          <ul className={styles.details}>
            {(quote.owner.email || quote.issuer.email) && (
              <li>
                <EnvelopeSimpleIcon aria-hidden="true" />
                {quote.owner.email || quote.issuer.email}
              </li>
            )}
            {quote.issuer.phone && (
              <li>
                <PhoneIcon aria-hidden="true" />
                {applyPattern("phone", quote.issuer.phone)}
              </li>
            )}
            {quote.issuer.website && (
              <li>
                <GlobeSimpleIcon aria-hidden="true" />
                {siteOf(quote.issuer.website)}
              </li>
            )}
            {(quote.issuer.city || quote.issuer.state) && (
              <li>
                <MapPinIcon aria-hidden="true" />
                {placeOf(quote.issuer)}
              </li>
            )}
          </ul>
        </div>
      </section>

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
        <div className={styles.payment}>
          <Text as="h2" variant="caption1" weight="semibold" tone="secondary" className={styles.eyebrow}>
            Pagamento
          </Text>
          <dl className={styles.paymentFacts}>
            <div>
              <dt>{methods.length > 1 ? "Formas" : "Forma"}</dt>
              <dd>
                <span className={styles.methods}>{methods.map((value) => paymentMethods[value].label).join(", ")}</span>
              </dd>
            </div>
            <div>
              <dt>Parcelas</dt>
              <dd>
                {quote.installments > 1 ? (
                  <>
                    {quote.installments}x de <AnimatedMoney cents={totals.installment} />
                  </>
                ) : (
                  "À vista, em uma parcela"
                )}
              </dd>
            </div>
            {/* A oferta de à vista não muda o total: ela diz quanto sai pagando de uma vez. */}
            {quote.cashDiscount > 0 && (
              <div>
                <dt>À vista</dt>
                <dd>
                  {quote.cashDiscount}% de desconto, <AnimatedMoney cents={totals.cash} />
                </dd>
              </div>
            )}
          </dl>
        </div>
        <dl className={styles.totals}>
          <div>
            <dt>Subtotal</dt>
            <dd>
              <AnimatedMoney cents={totals.subtotal} />
            </dd>
          </div>
          {totals.courtesy > 0 && (
            <div>
              <dt>Cortesia inclusa</dt>
              <dd className={styles.negative}>
                <AnimatedMoney cents={totals.courtesy} />
              </dd>
            </div>
          )}
          {totals.discount > 0 && (
            <div>
              <dt>Desconto{quote.discount?.kind === "percent" ? ` de ${quote.discount.value}%` : ""}</dt>
              <dd className={styles.negative}>
                -<AnimatedMoney cents={totals.discount} />
              </dd>
            </div>
          )}
          {/* O total em destaque (pedido de 2026-09-09): parcelando, o número de vezes vem miúdo antes do
              valor da parcela, que é o número grande; à vista, o grande é o total. */}
          <div className={styles.grand}>
            <dt>Total</dt>
            <dd>
              {quote.installments > 1 && <span className={styles.times}>{quote.installments}x</span>}
              <AnimatedMoney cents={quote.installments > 1 ? totals.installment : totals.total} />
            </dd>
          </div>
          {cashLine && <span className={styles.terms}>{cashLine}</span>}
        </dl>
      </section>

      {quote.notes && (
        <section className={styles.notes} aria-label="Observações">
          <Text as="h2" variant="caption1" weight="semibold" tone="secondary" className={styles.eyebrow}>
            Observações
          </Text>
          <Text as="p" variant="footnote" tone="secondary">
            {quote.notes}
          </Text>
        </section>
      )}

      {/* A assinatura de quem responde pelo orçamento fecha o documento (2026-09-10, a pedido, no lugar da
          linha em branco que existia para assinar à mão): o rosto de quem vendeu com o registro ao lado. A
          data é a do envio, que é quando o documento saiu assinado; num rascunho ainda não há envio, então o
          registro não aparece. */}
      <QuoteSignature owner={quote.owner} signedAt={quote.sentAt} host={siteConfig.hosts.app} />

      {actions && <div className={styles.actions}>{actions}</div>}

      {/* O selo do rodapé (pedido de 2026-09-09): diz quem gerou o documento e onde conferir se ele é o
          original, discreto, no fim de tudo. O endereço é o do próprio link do cliente; num orçamento que
          ainda não tem link, fica o endereço da casa. */}
      <footer>
        <div className={styles.seal}>
          <SealCheckIcon aria-hidden="true" />
          <Text as="p" variant="caption2" tone="tertiary">
            Documento gerado pela Specular. Confira a autenticidade em {verifyUrl}
          </Text>
        </div>
        {/* As marcas dos meios de pagamento, em máscara monocromática e apagadas: nome sem arquivo em
            `public/brands` simplesmente não desenha, então a fila cresce conforme as marcas entram. */}
        <div className={styles.brands} aria-hidden="true">
          {paymentBrandLogos.map((brand) => (
            <BrandIcon key={brand} name={brand} className={styles.paymentBrand} />
          ))}
        </div>
      </footer>
    </article>
  );
}
