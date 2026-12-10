/* A imagem do react-pdf entra como `Picture`, pela mesma razão de `pdf-document.tsx`. */
import { Document, Image as Picture, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { VERIFIED_CHECK, VERIFIED_ROSETTE } from "@/components/ui/verified-seal/paths";
import { cornerRadius } from "@/lib/corners";
import { sysHues, withAlpha } from "@/lib/palette";
import { formatMoney } from "@/lib/utils/format";
import { Badge, PdfFooter, PdfIntro, PdfMasthead, PdfNotes, PdfParties, PdfPayment, PdfSignature, PdfTotals, styles as base } from "./pdf-document";
import { LOGO_RING, type QuotePdfImages } from "./pdf-images";
import { CONTENT_WIDTH, hairline, ink, leading, oneLine, pt, space, text, tracking, type, weight } from "./pdf-theme";
import type { Quote, QuoteLine } from "./summary";
import { isCourtesy, lineTotal, quoteTotals, type QuoteTotals } from "./totals";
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
} from "./variant-document";

/**
 * Os três modelos que nasceram do padrão, em PDF: a mesma folha de `quote-variant-document.tsx`, com as peças de
 * `pdf-document.tsx` (o topo, os cartões, o pagamento, os totais, a assinatura e o pé) e as frases de
 * `variant-document.ts`. Aqui mora só o que cada arrumação acrescenta. Toda caixa que corta texto tem largura
 * declarada, porque no react-pdf a reticência só vale assim.
 */

type VariantLayout = Exclude<Quote["layout"], "standard">;
type BodyProps = { quote: Quote; totals: QuoteTotals; images: QuotePdfImages };

/* As colunas de número, as mesmas da tela: no essencial a quantidade vai sozinha, nos outros com a unidade. */
const COLUMN = { count: 56, countWithUnit: 80, unit: 136, total: 104, gutter: 12 };
/* A arte do item em uma linha: a bolinha pequena, menor ainda no compacto. */
const ART = { essential: 0, compact: 18, summary: 24 };
const STRIP = (CONTENT_WIDTH - 32 - 20) / 2;
const OVERVIEW_INNER = CONTENT_WIDTH - 48 - 48;
const OVERVIEW = { first: pt((OVERVIEW_INNER * 1.3) / 3.3), other: pt(OVERVIEW_INNER / 3.3) };
/* A logo no topo do compacto: a horizontal em 28px de altura, ou a quadrada em 36px, com o anel dela descontado. */
const COMPACT_LOGO = { height: 28, maxWidth: 224, tile: 36 };
const TILE_SCALE = COMPACT_LOGO.tile / 52;

const styles = StyleSheet.create({
  compactHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s5, paddingBottom: space.s3, borderBottomWidth: hairline, borderBottomColor: ink.border },
  compactBrand: { flexDirection: "row", alignItems: "center", gap: space.s2, flexShrink: 1 },
  compactTile: { width: pt((52 + LOGO_RING * 2) * TILE_SCALE), height: pt((52 + LOGO_RING * 2) * TILE_SCALE), margin: pt(-LOGO_RING * TILE_SCALE) },
  compactName: { ...text(type.headline), fontWeight: weight.semibold, letterSpacing: type.headline * tracking.tighter, ...oneLine },
  compactKicker: { alignItems: "flex-end", gap: space.half, flexShrink: 0 },
  compactNumber: { ...text(type.headline), fontWeight: weight.semibold, letterSpacing: type.headline * tracking.tight },
  caption: { ...text(type.caption1), color: ink.secondary, letterSpacing: type.caption1 * tracking.tight },
  compactTitle: { ...text(type.title2, leading.tight), fontWeight: weight.semibold, letterSpacing: type.title2 * tracking.tight },

  card: { backgroundColor: ink.card, borderRadius: pt(cornerRadius.lg) },
  strip: { flexDirection: "row", gap: space.s5, paddingVertical: space.s3, paddingHorizontal: space.s4 },
  stripColumn: { width: pt(STRIP), gap: space.s2 },
  stripCopy: { width: pt(STRIP - 36 - 12) },
  strongFootnote: { ...text(type.footnote), fontWeight: weight.semibold, letterSpacing: type.footnote * tracking.tight, ...oneLine },
  captionLine: { ...text(type.caption1), color: ink.secondary, letterSpacing: type.caption1 * tracking.tight, ...oneLine },

  addressee: { ...text(type.subheadline), color: ink.secondary, letterSpacing: type.subheadline * tracking.tight },
  addresseeName: { fontWeight: weight.medium, color: ink.label },
  overview: { flexDirection: "row", gap: space.s6, paddingVertical: space.s5, paddingHorizontal: space.s6 },
  overviewColumn: { gap: space.half },
  overviewTotal: { marginTop: space.s1, ...text(type.title1, leading.tight), fontWeight: weight.semibold, letterSpacing: type.title1 * tracking.tight },
  overviewValue: { marginTop: space.s1, ...text(type.subheadline), fontWeight: weight.semibold, letterSpacing: type.subheadline * tracking.tight },

  row: { flexDirection: "row", borderBottomWidth: hairline, borderBottomColor: ink.border },
  head: { paddingVertical: space.s1, ...text(type.caption1), fontWeight: weight.medium, color: ink.secondary },
  end: { textAlign: "right" },
  gutter: { paddingLeft: pt(COLUMN.gutter) },
  group: { paddingTop: space.s2, paddingBottom: space.s1, ...text(type.caption2), fontWeight: weight.semibold, color: ink.secondary, letterSpacing: type.caption2 * tracking.wide, textTransform: "uppercase" },
  groupSum: { paddingTop: space.s2, paddingBottom: space.s1, ...text(type.caption1), fontWeight: weight.medium, color: ink.secondary, textAlign: "right" },
  stackedName: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  inline: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  inlineCopy: { flexDirection: "row", alignItems: "baseline", gap: space.s2 },
  lineTitle: { fontWeight: weight.medium, ...oneLine },
  lineDescription: { ...text(type.caption1), color: ink.secondary, ...oneLine },
  inlineDescription: { flexShrink: 1, ...text(type.caption2), color: ink.secondary, ...oneLine },
  muted: { color: ink.secondary },
  strong: { fontWeight: weight.semibold },
  per: { fontSize: type.caption2, color: ink.tertiary },
  struck: { textDecoration: "line-through", textDecorationColor: ink.tertiary },

  sentence: { ...text(type.footnote), letterSpacing: type.footnote * tracking.tight },
  block: { gap: space.s3 },
  blockTotals: { alignItems: "flex-end" },
  closing: { gap: space.s5, marginTop: "auto" },
});

function Eyebrow({ children }: { children: ReactNode }) {
  return <Text style={base.eyebrow}>{children}</Text>;
}

function VerifiedMark() {
  return (
    <Svg viewBox="0 0 24 24" style={base.nameSeal}>
      <Path d={VERIFIED_ROSETTE} fill="#0095f6" />
      <Path d={VERIFIED_CHECK} stroke="#ffffff" strokeWidth={2.2} fill="none" />
    </Svg>
  );
}

/** A bolinha da arte do item, em cinza sobre o véu cinza como no padrão, no tamanho da linha de cada modelo. */
function Art({ image, side }: { image: QuotePdfImages["lines"][string] | undefined; side: number }) {
  const box = { width: pt(side), height: pt(side), borderRadius: pt(side / 2) };
  return <View style={[box, { overflow: "hidden", backgroundColor: withAlpha(sysHues.gray, 0.12) }]}>{image && <Picture src={image} style={box} />}</View>;
}

/* A tabela do padrão com os itens separados em serviços e produtos, cada grupo com a soma dele. */
function Items({ quote, images, layout, titled }: { quote: Quote; images: QuotePdfImages; layout: VariantLayout; titled: boolean }) {
  const stacked = layout === "essential";
  const count = stacked ? COLUMN.count : COLUMN.countWithUnit;
  const nameWidth = CONTENT_WIDTH - count - COLUMN.unit - COLUMN.total;
  const size = layout === "compact" ? type.caption1 : type.footnote;
  const padding = { paddingVertical: stacked ? space.s1 + space.half : layout === "compact" ? pt(2) : space.s1 };
  const cell = [padding, text(size)];
  const widths = { name: { width: pt(nameWidth) }, count: { width: pt(count) }, unit: { width: pt(COLUMN.unit) }, total: { width: pt(COLUMN.total) } };
  const copyWidth = pt(nameWidth - ART[layout] - 8);
  const groupPadding = layout === "compact" ? { paddingTop: space.s1 } : {};

  const row = (line: QuoteLine) => (
    <View key={line.id} style={[styles.row, { alignItems: stacked ? "flex-start" : "center" }]} wrap={false}>
      {stacked ? (
        <View style={[padding, widths.name]}>
          <View style={styles.stackedName}>
            <Text style={[styles.lineTitle, text(size), { flexShrink: 1 }]}>{line.name}</Text>
            {isCourtesy(line) && <Badge tone="neutral">{courtesyLabel(line)}</Badge>}
          </View>
          {line.description && <Text style={styles.lineDescription}>{line.description}</Text>}
        </View>
      ) : (
        <View style={[padding, styles.inline, widths.name]}>
          <Art image={images.lines[line.id]} side={ART[layout]} />
          <View style={[styles.inlineCopy, { width: copyWidth }]}>
            <Text style={[styles.lineTitle, text(size), { flexShrink: 0, maxWidth: copyWidth }]}>{line.name}</Text>
            {isCourtesy(line) && (
              <View style={{ alignSelf: "center" }}>
                <Badge tone="neutral">{courtesyLabel(line)}</Badge>
              </View>
            )}
            {line.description && <Text style={styles.inlineDescription}>{line.description}</Text>}
          </View>
        </View>
      )}
      <Text style={[...cell, styles.end, styles.gutter, widths.count, stacked ? {} : styles.muted]}>{stacked ? countOf(line) : countWithUnit(line)}</Text>
      <Text style={[...cell, styles.end, styles.gutter, widths.unit, stacked ? {} : styles.muted]}>
        <Text style={isCourtesy(line) ? styles.struck : {}}>{formatMoney(line.unitPrice)}</Text>
        {stacked && <Text style={styles.per}>&nbsp;{unitShort[line.unit]}</Text>}
      </Text>
      <Text style={[...cell, styles.end, styles.gutter, styles.strong, widths.total]}>{isCourtesy(line) ? "Grátis" : formatMoney(lineTotal(line))}</Text>
    </View>
  );

  return (
    <View style={base.items}>
      {titled && <Eyebrow>Itens do orçamento</Eyebrow>}
      <View>
        <View style={[styles.row, { alignItems: "flex-end" }]}>
          <Text style={[styles.head, widths.name]}>Item</Text>
          <Text style={[styles.head, styles.end, styles.gutter, widths.count]}>Qtd.</Text>
          <Text style={[styles.head, styles.end, styles.gutter, widths.unit]}>Unitário</Text>
          <Text style={[styles.head, styles.end, styles.gutter, widths.total]}>Total</Text>
        </View>
        {lineGroups(quote.lines).map((group) => (
          <View key={group.label ?? "itens"}>
            {group.label && (
              <View style={styles.row} wrap={false}>
                <Text style={[styles.group, groupPadding, { width: pt(CONTENT_WIDTH - COLUMN.total) }]}>{group.label}</Text>
                <Text style={[styles.groupSum, groupPadding, widths.total]}>{formatMoney(group.subtotal)}</Text>
              </View>
            )}
            {group.lines.map(row)}
          </View>
        ))}
      </View>
    </View>
  );
}

/* Cliente e vendedor numa faixa só, com o rosto de cada um: os cartões do padrão em uma linha. */
function Strip({ quote, images }: { quote: Quote; images: QuotePdfImages }) {
  const client = [quote.client.company && quote.client.name, ...clientContactsOf(quote).slice(-1)].filter(Boolean).join(", ");
  return (
    <View style={[styles.card, styles.strip]} wrap={false}>
      <View style={styles.stripColumn}>
        <Eyebrow>Cliente</Eyebrow>
        <View style={base.person}>
          <Picture src={images.client} style={base.personAvatar} />
          <View style={styles.stripCopy}>
            <Text style={styles.strongFootnote}>{clientNameOf(quote)}</Text>
            {client !== "" && <Text style={styles.captionLine}>{client}</Text>}
          </View>
        </View>
      </View>
      <View style={styles.stripColumn}>
        <Eyebrow>Vendedor</Eyebrow>
        <View style={base.person}>
          <Picture src={images.owner} style={base.personAvatar} />
          <View style={styles.stripCopy}>
            <Text style={styles.strongFootnote}>{quote.owner.name}</Text>
            <Text style={styles.captionLine}>{sellerContactsOf(quote).join(", ") || quote.issuer.name}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

/* O padrão sem o banner e sem a arte dos itens. Quem tira o banner é `pdf-images.ts`, que não o entrega aqui. */
function Essential({ quote, totals, images }: BodyProps) {
  return (
    <>
      <PdfMasthead quote={quote} images={images} />
      <PdfIntro quote={quote} />
      <PdfParties quote={quote} images={images} />
      <Items quote={quote} images={images} layout="essential" titled />
      <View style={base.summary}>
        <PdfPayment quote={quote} totals={totals} />
        <PdfTotals quote={quote} totals={totals} />
      </View>
      <PdfNotes quote={quote} />
    </>
  );
}

function Compact({ quote, totals, images }: BodyProps) {
  const logo = images.horizontalLogo;
  const aspect = logo ? logo.width / logo.height : 1;
  const logoWidth = Math.min(COMPACT_LOGO.maxWidth, COMPACT_LOGO.height * aspect);
  return (
    <>
      <View style={styles.compactHead}>
        <View style={styles.compactBrand}>
          {logo ? (
            <Picture src={logo.image} style={{ width: pt(logoWidth), height: pt(logoWidth / aspect) }} />
          ) : (
            <>
              <Picture src={images.issuer} style={styles.compactTile} />
              <Text style={styles.compactName}>{quote.issuer.name}</Text>
            </>
          )}
          <VerifiedMark />
        </View>
        <View style={styles.compactKicker}>
          <Text style={styles.compactNumber}>Orçamento {quote.number}</Text>
          <Text style={styles.caption}>
            Emitido em {numericDate(quote.issuedAt)}
            {quote.validUntil ? `, válido até ${numericDate(quote.validUntil)}` : ", sem prazo"}
          </Text>
        </View>
      </View>

      <View style={{ gap: space.s2 }}>
        <Text style={styles.compactTitle}>{quote.title}</Text>
        <Strip quote={quote} images={images} />
      </View>

      <Items quote={quote} images={images} layout="compact" titled={false} />

      <View style={base.summary}>
        <View style={base.payment}>
          <Eyebrow>Pagamento</Eyebrow>
          <Text style={styles.sentence}>{paymentSentenceOf(quote, totals)}</Text>
        </View>
        <PdfTotals quote={quote} totals={totals} />
      </View>

      <PdfNotes quote={quote} />
    </>
  );
}

function Summary({ quote, totals, images }: BodyProps) {
  return (
    <>
      <PdfMasthead quote={quote} images={images} />

      <View style={{ gap: space.s2 }}>
        <Text style={base.title}>{quote.title}</Text>
        <Text style={styles.addressee}>
          Para <Text style={styles.addresseeName}>{clientNameOf(quote)}</Text>
          {quote.client.company ? `, aos cuidados de ${quote.client.name}` : ""}
        </Text>
      </View>

      <View style={[styles.card, styles.overview]}>
        <View style={[styles.overviewColumn, { width: OVERVIEW.first }]}>
          <Eyebrow>Total</Eyebrow>
          <Text style={styles.overviewTotal}>{formatMoney(totals.total)}</Text>
          {quote.cashDiscount > 0 && <Text style={styles.captionLine}>ou {formatMoney(totals.cash)} à vista</Text>}
        </View>
        <View style={[styles.overviewColumn, { width: OVERVIEW.other }]}>
          <Eyebrow>Pagamento</Eyebrow>
          <Text style={styles.overviewValue}>{methodsOf(quote)}</Text>
          <Text style={styles.captionLine}>{installmentsOf(quote, totals)}</Text>
        </View>
        <View style={[styles.overviewColumn, { width: OVERVIEW.other }]}>
          <Eyebrow>Validade</Eyebrow>
          <Text style={styles.overviewValue}>{quote.validUntil ? longDate(quote.validUntil) : "Sem prazo"}</Text>
          <Text style={styles.captionLine}>Emitido em {longDate(quote.issuedAt)}</Text>
        </View>
      </View>

      <View style={styles.block}>
        <Items quote={quote} images={images} layout="summary" titled />
        <View style={styles.blockTotals}>
          <PdfTotals quote={quote} totals={totals} />
        </View>
      </View>

      <PdfNotes quote={quote} />
      <Strip quote={quote} images={images} />
    </>
  );
}

const BODY: Record<VariantLayout, (props: BodyProps) => ReactNode> = { essential: Essential, compact: Compact, summary: Summary };

export function QuoteVariantPdfDocument({ quote, images }: { quote: Quote; images: QuotePdfImages }) {
  const totals = quoteTotals(quote);
  const Body = BODY[quote.layout === "standard" ? "essential" : quote.layout];

  return (
    <Document title={`Orçamento ${quote.number}`} author={quote.issuer.name} subject={quote.title} creator="Specular" producer="Specular">
      <Page size="A4" style={base.page}>
        <View style={quote.layout === "compact" ? [base.sheet, { gap: space.s4 }] : base.sheet}>
          <Body quote={quote} totals={totals} images={images} />
          {/* A assinatura e o pé nunca se partem entre duas folhas. */}
          <View style={quote.layout === "compact" ? [styles.closing, { gap: space.s2 }] : styles.closing} wrap={false}>
            <PdfSignature quote={quote} images={images} />
            <PdfFooter />
          </View>
        </View>
      </Page>
    </Document>
  );
}
