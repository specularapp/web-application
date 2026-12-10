import { AnimatedMoney } from "@/components/ui/animated-number";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { StoredImage } from "@/components/ui/stored-image";
import { Text } from "@/components/ui/text";
import { VerifiedSeal } from "@/components/ui/verified-seal";
import { CatalogArtwork } from "@/features/catalog/components/catalog-artwork";
import { rounded } from "@/lib/corners";
import { siteConfig } from "@/lib/metadata";
import { cx } from "@/lib/utils/cx";
import { formatMoney } from "@/lib/utils/format";
import type { Quote, QuoteLine } from "../summary";
import { isCourtesy, lineTotal, quoteTotals, type QuoteTotals as QuoteTotalsValue } from "../totals";
import {
  clientContactsOf,
  clientNameOf,
  countOf,
  countWithUnit,
  courtesyLabel,
  installmentsOf,
  lineGroups,
  longDate,
  methodsOf,
  numericDate,
  paymentSentenceOf,
  sellerContactsOf,
  unitShort,
} from "../variant-document";
import type { QuoteDocumentProps } from "./quote-document";
import { QuoteFooter, QuoteIntro, QuoteMasthead, QuoteNotes, QuoteParties, QuotePayment, QuoteTotals } from "./quote-document-parts";
import { QuoteSignature } from "./quote-signature";
import sheet from "./quote-document.module.css";
import styles from "./quote-variant-document.module.css";

type VariantLayout = Exclude<Quote["layout"], "standard">;
type BodyProps = { quote: Quote; totals: QuoteTotalsValue };

function Eyebrow({ children, id }: { children: string; id?: string }) {
  return (
    <Text as="h2" id={id} variant="caption1" weight="semibold" tone="secondary" className={sheet.eyebrow}>
      {children}
    </Text>
  );
}

/* A linha do item. No essencial é a do padrão sem a arte: o nome com a descrição embaixo e a unidade junto do
   unitário. No compacto e no resumo cabe numa linha: a arte pequena, o nome, a descrição ao lado e a unidade junto
   da quantidade. */
function ItemRow({ line, stacked }: { line: QuoteLine; stacked: boolean }) {
  const courtesy = isCourtesy(line) && (
    <Badge tone="neutral" size="sm" className={sheet.courtesy}>
      {courtesyLabel(line)}
    </Badge>
  );
  return (
    <tr>
      <td>
        {stacked ? (
          <span className={sheet.lineCopy}>
            <span className={sheet.lineName}>
              {line.name}
              {courtesy}
            </span>
            {line.description && <span className={sheet.lineDescription}>{line.description}</span>}
          </span>
        ) : (
          <span className={styles.inline}>
            <CatalogArtwork
              item={{ id: line.catalogItemId ?? line.id, name: line.name, imageUrl: line.imageUrl, hue: "gray" }}
              size="xs"
              className={cx(sheet.lineArt, styles.inlineArt)}
            />
            <span className={styles.inlineName}>{line.name}</span>
            {courtesy}
            {line.description && <span className={styles.inlineDescription}>{line.description}</span>}
          </span>
        )}
      </td>
      <td className={cx(sheet.end, !stacked && styles.muted)}>{stacked ? countOf(line) : countWithUnit(line)}</td>
      <td className={cx(sheet.end, !stacked && styles.muted)}>
        <span className={isCourtesy(line) ? sheet.struck : undefined}>{formatMoney(line.unitPrice)}</span>
        {stacked && <span className={sheet.per}>{unitShort[line.unit]}</span>}
      </td>
      <td className={cx(sheet.end, sheet.strong)}>{isCourtesy(line) ? "Grátis" : <AnimatedMoney cents={lineTotal(line)} />}</td>
    </tr>
  );
}

/* A tabela do padrão com os itens separados em serviços e produtos, cada grupo com a soma dele. */
function Items({ quote, layout, titled }: { quote: Quote; layout: VariantLayout; titled: boolean }) {
  const stacked = layout === "essential";
  return (
    <section className={sheet.items} aria-labelledby={titled ? `${quote.id}-items` : undefined} aria-label={titled ? undefined : "Itens do orçamento"}>
      {titled && <Eyebrow id={`${quote.id}-items`}>Itens do orçamento</Eyebrow>}
      <table className={cx(sheet.table, styles.table)}>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" className={sheet.end}>
              Qtd.
            </th>
            <th scope="col" className={sheet.end}>
              Unitário
            </th>
            <th scope="col" className={sheet.end}>
              Total
            </th>
          </tr>
        </thead>
        {lineGroups(quote.lines).map((group) => (
          <tbody key={group.label ?? "itens"}>
            {group.label && (
              <tr className={styles.group}>
                <th scope="rowgroup" colSpan={3}>
                  {group.label}
                </th>
                <td className={sheet.end}>{formatMoney(group.subtotal)}</td>
              </tr>
            )}
            {group.lines.map((line) => (
              <ItemRow key={line.id} line={line} stacked={stacked} />
            ))}
          </tbody>
        ))}
      </table>
    </section>
  );
}

/* Cliente e vendedor numa faixa só, com o rosto de cada um: os cartões do padrão em uma linha. */
function Strip({ quote }: { quote: Quote }) {
  const client = [quote.client.company && quote.client.name, ...clientContactsOf(quote).slice(-1)].filter(Boolean).join(", ");
  return (
    <section className={styles.strip} aria-label="Partes">
      <div>
        <Eyebrow>Cliente</Eyebrow>
        <div className={sheet.person}>
          <Avatar name={quote.client.name} src={quote.client.avatarUrl ?? undefined} size="sm" shape="rounded" />
          <div className={sheet.personCopy}>
            <Text as="p" variant="footnote" weight="semibold" truncate>
              {clientNameOf(quote)}
            </Text>
            {client && (
              <Text as="p" variant="caption1" tone="secondary" truncate>
                {client}
              </Text>
            )}
          </div>
        </div>
      </div>
      <div>
        <Eyebrow>Vendedor</Eyebrow>
        <div className={sheet.person}>
          <Avatar name={quote.owner.name} src={quote.owner.avatarUrl ?? undefined} size="sm" shape="rounded" />
          <div className={sheet.personCopy}>
            <Text as="p" variant="footnote" weight="semibold" truncate>
              {quote.owner.name}
            </Text>
            <Text as="p" variant="caption1" tone="secondary" truncate>
              {sellerContactsOf(quote).join(", ") || quote.issuer.name}
            </Text>
          </div>
        </div>
      </div>
    </section>
  );
}

/* O padrão sem o banner e sem a arte dos itens: a logo no canto, os mesmos cartões e os itens por tipo. */
function Essential({ quote, totals }: BodyProps) {
  return (
    <>
      <QuoteMasthead quote={quote} banner={false} />
      <QuoteIntro quote={quote} />
      <QuoteParties quote={quote} />
      <Items quote={quote} layout="essential" titled />
      <section className={sheet.summary} aria-label="Pagamento e totais">
        <QuotePayment quote={quote} totals={totals} />
        <QuoteTotals quote={quote} totals={totals} />
      </section>
      <QuoteNotes quote={quote} />
    </>
  );
}

/* Para lista longa: o topo numa linha, cliente e vendedor numa faixa só e um item por linha. */
function Compact({ quote, totals }: BodyProps) {
  const horizontalLogo = quote.issuer.horizontalLogoUrl;
  return (
    <>
      <header className={styles.compactHead}>
        <div className={styles.compactBrand}>
          {horizontalLogo ? (
            <StoredImage src={horizontalLogo} alt={quote.issuer.name} width={0} height={0} sizes="16rem" className={styles.compactLogo} />
          ) : (
            <>
              <Avatar name={quote.issuer.name} src={quote.issuer.logoUrl ?? undefined} size="sm" shape="rounded" />
              <Text as="p" variant="headline" weight="semibold" truncate>
                {quote.issuer.name}
              </Text>
            </>
          )}
          <VerifiedSeal label="Equipe verificada" className={sheet.nameSeal} />
        </div>
        <div className={styles.compactKicker}>
          <Text as="p" variant="headline" weight="semibold" className={sheet.number}>
            Orçamento {quote.number}
          </Text>
          <Text as="p" variant="caption1" tone="secondary">
            Emitido em {numericDate(quote.issuedAt)}
            {quote.validUntil ? `, válido até ${numericDate(quote.validUntil)}` : ", sem prazo"}
          </Text>
        </div>
      </header>

      <section className={styles.compactIntro} aria-labelledby={`${quote.id}-title`}>
        <Text as="h1" id={`${quote.id}-title`} variant="title2" weight="semibold" className={sheet.number}>
          {quote.title}
        </Text>
        <Strip quote={quote} />
      </section>

      <Items quote={quote} layout="compact" titled={false} />

      <section className={sheet.summary} aria-label="Pagamento e totais">
        <div className={sheet.payment}>
          <Eyebrow>Pagamento</Eyebrow>
          <Text as="p" variant="footnote">
            {paymentSentenceOf(quote, totals)}
          </Text>
        </div>
        <QuoteTotals quote={quote} totals={totals} />
      </section>

      <QuoteNotes quote={quote} />
    </>
  );
}

/* Para quem decide: depois do topo do padrão vem o cartão com o total, o pagamento e a validade; os itens e os
   a faixa de cliente e vendedor ficam para depois. */
function Summary({ quote, totals }: BodyProps) {
  return (
    <>
      <QuoteMasthead quote={quote} banner={Boolean(quote.issuer.bannerUrl)} />

      <section className={styles.summaryIntro} aria-labelledby={`${quote.id}-title`}>
        <Text as="h1" id={`${quote.id}-title`} variant="title1" weight="semibold" className={sheet.title}>
          {quote.title}
        </Text>
        <Text as="p" variant="subheadline" tone="secondary">
          Para <strong className={styles.addressee}>{clientNameOf(quote)}</strong>
          {quote.client.company && `, aos cuidados de ${quote.client.name}`}
        </Text>
      </section>

      <section className={styles.overview} aria-label="Resumo">
        <div>
          <Eyebrow>Total</Eyebrow>
          <Text as="p" variant="title1" weight="semibold" className={sheet.number}>
            <AnimatedMoney cents={totals.total} />
          </Text>
          {quote.cashDiscount > 0 && (
            <Text as="p" variant="caption1" tone="secondary">
              ou {formatMoney(totals.cash)} à vista
            </Text>
          )}
        </div>
        <div>
          <Eyebrow>Pagamento</Eyebrow>
          <Text as="p" variant="subheadline" weight="semibold">
            {methodsOf(quote)}
          </Text>
          <Text as="p" variant="caption1" tone="secondary">
            {installmentsOf(quote, totals)}
          </Text>
        </div>
        <div>
          <Eyebrow>Validade</Eyebrow>
          <Text as="p" variant="subheadline" weight="semibold">
            {quote.validUntil ? longDate(quote.validUntil) : "Sem prazo"}
          </Text>
          <Text as="p" variant="caption1" tone="secondary">
            Emitido em {longDate(quote.issuedAt)}
          </Text>
        </div>
      </section>

      <div className={styles.block}>
        <Items quote={quote} layout="summary" titled />
        <QuoteTotals quote={quote} totals={totals} />
      </div>

      <QuoteNotes quote={quote} />
      <Strip quote={quote} />
    </>
  );
}

// Os três modelos que nasceram do padrão (2026-12-10, a pedido: "quero que tenha aquele ainda, e faça todos os
// outros com aquele como base melhorando e diversificando"). São a mesma folha com as mesmas peças de
// `quote-document-parts.tsx`: a marca com o selo, os rostos, os ícones dos contatos, a assinatura com a foto e as
// marcas de pagamento. O que muda é a arrumação: essencial tira o banner e a arte dos itens; compacto cabe uma
// lista longa; resumo abre com o total, o pagamento e a validade. Nos três os itens saem por tipo, com a soma.
export function QuoteVariantDocument({ quote, variant = "page", actions, className }: QuoteDocumentProps) {
  const totals = quoteTotals(quote);
  const layout: VariantLayout = quote.layout === "standard" ? "essential" : quote.layout;
  const Body = { essential: Essential, compact: Compact, summary: Summary }[layout];

  return (
    <article
      className={cx(sheet.sheet, styles.variant, className)}
      data-scheme="light"
      data-variant={variant}
      data-layout={layout}
      data-banner={layout === "summary" && quote.issuer.bannerUrl ? "" : undefined}
      {...rounded("lg", { clip: true })}
    >
      <Body quote={quote} totals={totals} />
      <QuoteSignature owner={quote.owner} signedAt={quote.sentAt} host={siteConfig.hosts.app} />
      {actions && <div className={sheet.actions}>{actions}</div>}
      <QuoteFooter />
    </article>
  );
}
