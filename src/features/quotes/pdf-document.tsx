/* A imagem do react-pdf entra como `Picture`: com o nome `Image` a regra de acessibilidade a confunde com a
   imagem do Next e pede texto alternativo, que não existe no desenho de PDF. */
import { Document, Image as Picture, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { ComponentProps, ReactNode } from "react";
import type { BadgeTone } from "@/components/ui/badge";
import type { CatalogUnit } from "@/features/catalog/summary";
import { cornerRadius } from "@/lib/corners";
import { applyPattern } from "@/lib/masks";
import { siteConfig } from "@/lib/metadata";
import { sysHues, withAlpha } from "@/lib/palette";
import { formatMoney } from "@/lib/utils/format";
import { paymentBrandLogos, paymentMethods, placeOf, siteOf } from "./labels";
import { pdfBrands, pdfIcons, type PdfStroke } from "./pdf-glyphs";
import { VERIFIED_CHECK, VERIFIED_ROSETTE } from "@/components/ui/verified-seal/paths";
import { QUOTE_NOTCH } from "@/lib/cover-notch";
import { BANNER_SIZE, LOGO_RING, SIGNATURE_SEAL, type QuotePdfImages } from "./pdf-images";
import { signatureStamp } from "./signature";
import { badgeTone, brandOpacity, CONTENT_WIDTH, glyphInk, glyphOpacity, hairline, ink, leading, oneLine, pt, space, text, tracking, type, weight } from "./pdf-theme";
import type { Quote } from "./summary";
import { isCourtesy, lineTotal, quoteTotals, type QuoteTotals } from "./totals";

/**
 * O documento do orçamento em PDF: a mesma folha de `quote-document.tsx`, desenhada onde não há CSS.
 *
 * Existe porque o cliente clica uma vez e o arquivo desce, sem a janela de impressão do navegador no meio.
 * É a escolha registrada em `docs/libs.md` para exportar PDF, e o desenho é o mesmo por construção: as
 * medidas saem dos tokens da casa reduzidas pela razão entre a folha da tela e o A4 (`pdf-theme.ts`), os
 * rostos e as artes são os mesmos que a tela desenha, rasterizados em `pdf-images.ts`, e os glifos e as
 * marcas são os mesmos arquivos, traçados em `pdf-glyphs.ts`.
 *
 * O que o papel não tem: a animação de contagem dos totais, que aqui é o número parado, e o canto macio da
 * folha, que a impressão do navegador também descarta. O resto é a folha.
 */

export type QuotePdfDocumentProps = { quote: Quote; images: QuotePdfImages };

/** O estilo como o react-pdf o aceita, tirado do próprio componente para não depender do pacote de tipos dele. */
type PdfStyle = ComponentProps<typeof View>["style"];

const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMMM 'de' yyyy", { locale: ptBR });

/* A unidade encurtada ao lado do valor, como na tela: "R$ 2.500,00 /prj". */
const unitShort: Record<CatalogUnit, string> = { project: "/prj", hour: "/h", month: "/mês", unit: "/un", box: "/cx", pack: "/pct", kit: "/kit", roll: "/rolo", meter: "/m", square_meter: "/m²", kilogram: "/kg" };

const countFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/* As colunas de número, em pixels, as mesmas que `quote-document.module.css` declara na tabela da tela.
   Declaradas, e não medidas pelo conteúdo (acerto de 2026-09-10): na tela a tabela dá a cada coluna a
   largura do que há dentro dela, o que muda de orçamento para orçamento e nunca bate com uma largura fixa
   no PDF, e num valor mais largo a unidade caía para a linha de baixo. Com o mesmo número dos dois lados,
   as colunas ficam no mesmo lugar em qualquer orçamento. A folga cabe "R$ 120.000,00 /mês" sem quebrar; a
   primeira coluna fica com o que sobrar, que é o que o nome do item pede. */
const COLUMN = { count: pt(56), unit: pt(136), total: pt(104) };

/* As larguras dos blocos, todas tiradas da largura útil da folha, como o CSS faz: a coluna do nome é o que
   sobra das de número; a caixa do nome e da descrição é a coluna menos o azulejo, o vão e o recuo da célula;
   os cartões das partes dividem a folha ao meio com o vão entre eles; o pagamento é o que sobra da coluna de
   totais; e o número do orçamento tem a sua, para o nome da equipe ficar com o resto. */
const NAME_COLUMN = pt(CONTENT_WIDTH - 56 - 136 - 104);
const LINE_COPY = pt(CONTENT_WIDTH - 56 - 136 - 104 - 32 - 8 - 12);
const PARTY = pt((CONTENT_WIDTH - 16) / 2);
const TOTALS = pt(288);
const PAYMENT = pt(CONTENT_WIDTH - 24 - 288);
const KICKER = pt(176);
const BRAND = pt(CONTENT_WIDTH - 20 - 176);

/* Quanto o glifo sobe ao lado de um rótulo, em fração do tamanho da letra: é o que faz o meio do desenho
   cair no meio das maiúsculas em vez de no meio da linha. Medido com as duas folhas lado a lado. */
const GLYPH_RISE = 0.075;

/** A entrelinha da etiqueta compacta, a mesma do CSS da linha do item. */
const BADGE_LEADING = 1.4;

export const styles = StyleSheet.create({
  page: { backgroundColor: ink.sheet, color: ink.label, fontFamily: "Inter", ...text(type.footnote) },
  /* O recuo soma o fio da moldura da tela: na prévia a folha tem borda, e o conteúdo dela começa um fio
     depois do recuo. Somando aqui, o PDF sai sem moldura (como na impressão) e com o conteúdo no mesmo
     lugar, então a caixa de texto é a mesma nos dois e nada desloca de um para o outro. */
  sheet: { flexGrow: 1, padding: space.s8 + hairline, gap: space.s5 },

  masthead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s5 },
  brand: { width: BRAND, flexDirection: "row", alignItems: "center", gap: space.s4, minWidth: 0 },
  /* A logo tem o anel do fundo da folha desenhado no próprio arquivo, então a margem negativa devolve o
     espaço dele: na tela o anel é sombra e não ocupa lugar. */
  logo: { width: pt(52 + LOGO_RING * 2), height: pt(52 + LOGO_RING * 2), margin: pt(-LOGO_RING) },
  /* O banner de ponta a ponta, já com o recorte da logo na própria imagem: a margem negativa desfaz o recuo da
     folha, como na tela (2026-12-07). Com ele o cabeçalho encosta na borda do banner, a logo sobe 19px para dentro
     do recorte (mais o anel de 3px), e o nome, os contatos e o número ficam abaixo da borda. */
  banner: { width: pt(BANNER_SIZE.width), height: pt(BANNER_SIZE.height), marginTop: -(space.s8 + hairline), marginLeft: -(space.s8 + hairline) },
  mastheadBanner: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: space.s5, marginTop: -space.s5 },
  brandBanner: { width: BRAND, flexDirection: "row", alignItems: "flex-start", gap: space.s4, minWidth: 0 },
  logoBanner: { width: pt(52 + LOGO_RING * 2), height: pt(52 + LOGO_RING * 2), marginTop: pt(-(QUOTE_NOTCH.lift + LOGO_RING)), marginLeft: pt(-LOGO_RING), marginRight: pt(-LOGO_RING), marginBottom: pt(-LOGO_RING) },
  belowBanner: { paddingTop: space.s3 },
  brandCopy: { flexShrink: 1, minWidth: 0, gap: space.s1 },
  issuerRow: { flexDirection: "row", alignItems: "center", gap: space.s1, minWidth: 0 },
  issuerName: { flexShrink: 1, ...text(type.title3, leading.tight), fontWeight: weight.semibold, letterSpacing: type.title3 * tracking.tighter, ...oneLine },
  nameSeal: { width: pt(18), height: pt(18), flexShrink: 0 },
  contacts: { flexDirection: "row", columnGap: space.s3, minWidth: 0 },
  kicker: { width: KICKER, alignItems: "flex-end", gap: space.s1 },
  eyebrow: { ...text(type.caption1), fontWeight: weight.semibold, color: ink.secondary, letterSpacing: type.caption1 * tracking.wide, textTransform: "uppercase" },
  number: { ...text(type.title2, leading.tight), fontWeight: weight.semibold, letterSpacing: type.title2 * tracking.tight },

  intro: { gap: space.s4 },
  title: { maxWidth: pt(576), ...text(type.title1, leading.tight), fontWeight: weight.semibold, letterSpacing: type.title1 * (tracking.tightest - 0.01) },
  facts: { flexDirection: "row", flexWrap: "wrap", rowGap: space.s3, columnGap: space.s8 },
  fact: { gap: space.half },
  factValue: { ...text(type.subheadline), fontWeight: weight.medium },

  parties: { flexDirection: "row", gap: space.s4 },
  party: { width: PARTY, gap: space.s3, padding: space.s4, backgroundColor: ink.card, borderRadius: pt(cornerRadius.lg) },
  person: { flexDirection: "row", alignItems: "center", gap: space.s3 },
  personAvatar: { width: pt(36), height: pt(36) },
  personCopy: { flexShrink: 1, minWidth: 0 },
  personName: { ...text(type.headline), fontWeight: weight.semibold, letterSpacing: type.headline * tracking.tighter, ...oneLine },
  personMeta: { ...text(type.footnote), color: ink.secondary, letterSpacing: type.footnote * tracking.tight, ...oneLine },
  details: { flexDirection: "row", flexWrap: "wrap", rowGap: space.s1, columnGap: space.s3 },
  detail: { flexDirection: "row", alignItems: "center", gap: space.s1, minWidth: 0 },

  items: { gap: space.s2 },
  head: { flexDirection: "row", alignItems: "flex-end", borderBottomWidth: hairline, borderBottomColor: ink.border },
  headCell: { paddingVertical: space.s1, paddingHorizontal: space.s3, ...text(type.caption1), fontWeight: weight.medium, color: ink.secondary },
  row: { flexDirection: "row", alignItems: "flex-start", borderBottomWidth: hairline, borderBottomColor: ink.border },
  cell: { paddingVertical: space.s1 + space.half, paddingHorizontal: space.s3, ...text(type.footnote) },
  first: { width: NAME_COLUMN, paddingLeft: 0 },
  last: { paddingRight: 0 },
  end: { textAlign: "right" },
  line: { flexDirection: "row", alignItems: "center", gap: space.s2, minWidth: 0 },
  lineArt: { width: pt(32), height: pt(32), alignItems: "center", justifyContent: "center", borderRadius: pt(16), overflow: "hidden" },
  lineArtImage: { width: pt(32), height: pt(32), borderRadius: pt(16) },
  lineCopy: { width: LINE_COPY },
  lineName: { flexDirection: "row", alignItems: "center", gap: space.s2, minWidth: 0 },
  lineTitle: { flexShrink: 1, minWidth: 0, ...text(type.footnote), fontWeight: weight.medium, ...oneLine },
  lineDescription: { ...text(type.caption1), color: ink.secondary, ...oneLine },
  per: { fontSize: type.caption2, color: ink.tertiary },
  strong: { fontWeight: weight.semibold },
  struck: { textDecoration: "line-through", textDecorationColor: ink.tertiary },

  summary: { flexDirection: "row", gap: space.s6, alignItems: "flex-start" },
  payment: { width: PAYMENT, gap: space.s2 },
  paymentFacts: { gap: space.s1 },
  paymentFact: { flexDirection: "row", alignItems: "center", gap: space.s3 },
  /* Rótulo e valor no mesmo trilho, o que na tela é a grade compartilhada por subgrid, com a largura que a
     tela resolve para o rótulo mais largo. */
  paymentLabel: { width: pt(48.56), ...text(type.caption1), color: ink.secondary },
  paymentValue: { flexShrink: 1, minWidth: 0, ...text(type.subheadline), fontWeight: weight.medium },
  totals: { width: TOTALS, gap: space.s2 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", gap: space.s4 },
  totalLabel: { ...text(type.subheadline), color: ink.secondary },
  totalValue: { ...text(type.subheadline), fontWeight: weight.medium },
  negative: { color: ink.secondary },
  grand: { paddingTop: space.s2, borderTopWidth: hairline, borderTopColor: ink.border },
  grandLabel: { ...text(type.subheadline), fontWeight: weight.semibold, color: ink.label },
  /* O total é um texto só, com o número de vezes miúdo dentro dele: em texto encaixado o react-pdf assenta
     os dois na mesma linha de base, que é o que a tela faz com alinhamento pela base. Em caixas lado a lado
     o miúdo subia para o topo do valor (relato de 2026-09-09). */
  grandValue: { ...text(type.title3), fontWeight: weight.semibold, letterSpacing: type.title3 * tracking.tight, textAlign: "right" },
  times: { ...text(type.footnote), fontWeight: weight.medium, color: ink.secondary, letterSpacing: type.footnote * tracking.tight },
  terms: { ...text(type.caption1), color: ink.secondary, textAlign: "right" },

  notes: { gap: space.s1, paddingTop: space.s4, borderTopWidth: hairline, borderTopColor: ink.border },
  notesBody: { ...text(type.footnote), color: ink.secondary, letterSpacing: type.footnote * tracking.tight },

  /* A assinatura de quem responde (2026-09-10): o selo em círculo e o registro ao lado, centrados na folha,
     com 4px até o fio que vem depois. A linha em branco para assinar à mão saiu com ela, e a versão escrita
     na Sacramento durou uma rodada e saiu no mesmo dia. */
  signature: { alignItems: "center", gap: space.s2, paddingTop: space.s5, paddingBottom: space.s1, marginTop: "auto" },
  /* A linha de assinar, abaixo do registro e numa largura própria: ela é do bloco, e não da folha. */
  signatureRule: { width: pt(256), height: hairline, backgroundColor: ink.tertiary },
  signatureCredit: { flexDirection: "row", alignItems: "center", gap: space.s3 },
  signatureRegistry: { gap: 0, flexShrink: 1 },
  /* O selo é quadrado na altura do bloco de texto ao lado. Aqui a medida é escrita, e não esticada como na
     tela: o react-pdf não tem `align-self: stretch` nem `aspect-ratio`, então a altura sai da conta das
     quatro linhas do registro, que é o que a constante compartilhada guarda. */
  signatureSeal: { width: pt(SIGNATURE_SEAL), height: pt(SIGNATURE_SEAL) },
  signatureNote: { ...text(type.caption2, leading.tight), color: ink.secondary, letterSpacing: type.caption2 * tracking.tight },
  /* A emissora se separa das três linhas de cima: elas dizem quem assinou, ela diz de onde o documento saiu. */
  signatureHost: { marginTop: space.s1, color: ink.tertiary },
  /* O nome do registro em caixa alta: o react-pdf não tem `text-transform`, então quem escreve o texto o
     entrega já maiúsculo. */
  signatureName: { ...text(type.footnote, leading.tight), fontWeight: weight.semibold, letterSpacing: type.footnote * 0.02 },

  seal: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.s1, paddingTop: space.s4 },
  sealText: { ...text(type.caption2), color: ink.tertiary, letterSpacing: type.caption2 * tracking.tight },
  brands: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.s3, paddingTop: space.s3 },
});

/** Um glifo da tela traçado no tamanho e na cor pedidos: é o que substitui o componente de ícone. */
export function Glyph({ strokes, size, color = glyphInk, opacity = glyphOpacity.tertiary, style }: { strokes: readonly PdfStroke[]; size: number; color?: string; opacity?: number; style?: PdfStyle }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      {strokes.map(({ d, linecap, linejoin }) => (
        <Path key={d} d={d} fill="none" stroke={color} strokeOpacity={opacity} strokeWidth={1.5} strokeLinecap={linecap} strokeLinejoin={linejoin} />
      ))}
    </Svg>
  );
}

/**
 * A etiqueta da casa na variante suave, na medida compacta que a linha do item usa: a caixa é a altura de
 * linha da legenda mais o fio de um pixel de cada lado, que na tela vem da moldura transparente da etiqueta.
 * É a única etiqueta do documento, e essa medida é o que a mantém do mesmo tamanho na tela e no papel, sem
 * esticar a altura da linha do item (relato de 2026-09-10, sobre a de altura fixa, que era três pixels mais
 * alta que a da prévia).
 */
export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  const { ink: color, tint } = badgeTone(tone);
  return (
    <View
      style={{
        alignItems: "center",
        justifyContent: "center",
        height: type.caption2 * BADGE_LEADING + pt(2),
        paddingHorizontal: space.s1,
        backgroundColor: tint,
        borderRadius: pt(cornerRadius.sm),
      }}
    >
      <Text style={{ ...text(type.caption2, BADGE_LEADING), fontWeight: weight.semibold, letterSpacing: type.caption2 * tracking.tight, color }}>{children}</Text>
    </View>
  );
}

/**
 * Rótulo com glifo à frente, o par que a tela repete nos contatos e nos fatos da emissão.
 *
 * O glifo sobe um tico: alinhado pelo centro da linha ele fica com o desenho inteiro abaixo da altura das
 * maiúsculas, o que se lê como desalinhado (relato de 2026-09-10). `GLYPH_RISE` é o quanto ele volta, em
 * fração do tamanho da letra, para o meio do desenho cair no meio das maiúsculas do rótulo. Vai em posição
 * relativa, e não em margem: margem entra na conta de quem centraliza e o empurrão sairia pela metade.
 */
export function WithGlyph({ glyph, size = type.footnote, style, children }: { glyph: readonly PdfStroke[]; size?: number; style?: PdfStyle; children: ReactNode }) {
  return (
    <View style={[styles.detail, style]}>
      <Glyph strokes={glyph} size={pt(14)} style={{ position: "relative", top: -size * GLYPH_RISE }} />
      <Text style={{ flexShrink: 1, ...text(size), color: ink.secondary }}>{children}</Text>
    </View>
  );
}

/** A bolinha da linha do item: a arte em cinza sobre o véu cinza, como a folha da tela (2026-10-26). */
export function LineArt({ image }: { image: QuotePdfImages["lines"][string] }) {
  return <View style={[styles.lineArt, { backgroundColor: withAlpha(sysHues.gray, 0.12) }]}>{image && <Picture src={image} style={styles.lineArtImage} />}</View>;
}

type PartProps = { quote: Quote; images: QuotePdfImages };
type MoneyProps = { quote: Quote; totals: QuoteTotals };

/* As peças do padrão que os outros modelos também desenham (2026-12-10): o topo, o título, os cartões das partes,
   o pagamento, os totais, as observações, a assinatura e o pé. Mexer aqui mexe nos quatro modelos. */

export function PdfMasthead({ quote, images }: PartProps) {
  return (
    <>
      {/* O banner da equipe de ponta a ponta no topo da folha, e a logo redonda subindo sobre ele (2026-12-07). */}
      {images.banner && <Picture src={images.banner} style={styles.banner} />}
      <View style={images.banner ? styles.mastheadBanner : styles.masthead}>
        <View style={images.banner ? styles.brandBanner : styles.brand}>
          {/* Com a logo horizontal o ícone sai, como na tela; com banner ele fica redondo no recorte. */}
          {(!images.horizontalLogo || images.banner) && <Picture src={images.issuer} style={images.banner ? styles.logoBanner : styles.logo} />}
          <View style={images.banner ? [styles.brandCopy, styles.belowBanner] : styles.brandCopy}>
            {/* O nome da equipe com o selo de verificado ao lado, o mesmo desenho da tela (2026-12-07); a logo
                horizontal, quando há, fica no lugar do nome escrito. */}
            <View style={styles.issuerRow}>
              {images.horizontalLogo ? (
                <Picture src={images.horizontalLogo.image} style={{ width: pt(images.horizontalLogo.width), height: pt(images.horizontalLogo.height) }} />
              ) : (
                <Text style={styles.issuerName}>{quote.issuer.name}</Text>
              )}
              <Svg viewBox="0 0 24 24" style={styles.nameSeal}>
                <Path d={VERIFIED_ROSETTE} fill="#0095f6" />
                <Path d={VERIFIED_CHECK} stroke="#ffffff" strokeWidth={2.2} fill="none" />
              </Svg>
            </View>
            <View style={styles.contacts}>
              {quote.issuer.email && <WithGlyph glyph={pdfIcons.envelope}>{quote.issuer.email}</WithGlyph>}
              {quote.issuer.phone && <WithGlyph glyph={pdfIcons.phone}>{applyPattern("phone", quote.issuer.phone)}</WithGlyph>}
            </View>
          </View>
        </View>
        <View style={images.banner ? [styles.kicker, styles.belowBanner] : styles.kicker}>
          <Text style={styles.eyebrow}>Orçamento</Text>
          <Text style={styles.number}>{quote.number}</Text>
        </View>
      </View>
    </>
  );
}

export function PdfIntro({ quote }: { quote: Quote }) {
  return (
    <View style={styles.intro}>
      <Text style={styles.title}>{quote.title}</Text>
      <View style={styles.facts}>
        <View style={styles.fact}>
          <WithGlyph glyph={pdfIcons.calendar} size={type.caption1}>
            Emitido em
          </WithGlyph>
          <Text style={styles.factValue}>{longDate(quote.issuedAt)}</Text>
        </View>
        <View style={styles.fact}>
          <WithGlyph glyph={pdfIcons.calendar} size={type.caption1}>
            Válido até
          </WithGlyph>
          <Text style={styles.factValue}>{quote.validUntil ? longDate(quote.validUntil) : "Sem prazo"}</Text>
        </View>
      </View>
    </View>
  );
}

export function PdfParties({ quote, images }: PartProps) {
  return (
    <View style={styles.parties}>
      <View style={styles.party}>
        <Text style={styles.eyebrow}>Cliente</Text>
        <View style={styles.person}>
          <Picture src={images.client} style={styles.personAvatar} />
          <View style={styles.personCopy}>
            <Text style={styles.personName}>
              {quote.client.company ?? quote.client.name}
            </Text>
            {quote.client.company && (
              <Text style={styles.personMeta}>
                {quote.client.name}
              </Text>
            )}
          </View>
        </View>
        <View style={styles.details}>
          {quote.client.email && <WithGlyph glyph={pdfIcons.envelope}>{quote.client.email}</WithGlyph>}
          {quote.client.phone && <WithGlyph glyph={pdfIcons.phone}>{applyPattern("phone", quote.client.phone)}</WithGlyph>}
          {(quote.client.city || quote.client.state) && <WithGlyph glyph={pdfIcons.pin}>{placeOf(quote.client)}</WithGlyph>}
        </View>
      </View>
      <View style={styles.party}>
        <Text style={styles.eyebrow}>Vendedor</Text>
        <View style={styles.person}>
          <Picture src={images.owner} style={styles.personAvatar} />
          <View style={styles.personCopy}>
            <Text style={styles.personName}>
              {quote.owner.name}
            </Text>
            <Text style={styles.personMeta}>
              {quote.owner.role ? `${quote.owner.role}, ${quote.issuer.name}` : quote.issuer.name}
            </Text>
          </View>
        </View>
        <View style={styles.details}>
          {(quote.owner.email || quote.issuer.email) && <WithGlyph glyph={pdfIcons.envelope}>{quote.owner.email || quote.issuer.email}</WithGlyph>}
          {quote.issuer.phone && <WithGlyph glyph={pdfIcons.phone}>{applyPattern("phone", quote.issuer.phone)}</WithGlyph>}
          {quote.issuer.website && <WithGlyph glyph={pdfIcons.globe}>{siteOf(quote.issuer.website)}</WithGlyph>}
          {(quote.issuer.city || quote.issuer.state) && <WithGlyph glyph={pdfIcons.pin}>{placeOf(quote.issuer)}</WithGlyph>}
        </View>
      </View>
    </View>
  );
}

export function PdfPayment({ quote, totals }: MoneyProps) {
  const methods = quote.paymentMethods.length > 0 ? quote.paymentMethods : (["pix"] as const);
  return (
    <View style={styles.payment}>
      <Text style={styles.eyebrow}>Pagamento</Text>
      <View style={styles.paymentFacts}>
        <View style={styles.paymentFact}>
          <Text style={styles.paymentLabel}>{methods.length > 1 ? "Formas" : "Forma"}</Text>
          <Text style={styles.paymentValue}>{methods.map((value) => paymentMethods[value].label).join(", ")}</Text>
        </View>
        <View style={styles.paymentFact}>
          <Text style={styles.paymentLabel}>Parcelas</Text>
          <Text style={styles.paymentValue}>{quote.installments > 1 ? `${quote.installments}x de ${formatMoney(totals.installment)}` : "À vista, em uma parcela"}</Text>
        </View>
        {quote.cashDiscount > 0 && (
          <View style={styles.paymentFact}>
            <Text style={styles.paymentLabel}>À vista</Text>
            <Text style={styles.paymentValue}>
              {quote.cashDiscount}% de desconto, {formatMoney(totals.cash)}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

export function PdfTotals({ quote, totals }: MoneyProps) {
  const cashLine = quote.cashDiscount > 0 ? `À vista com ${quote.cashDiscount}% de desconto, por ${formatMoney(totals.cash)}` : null;
  return (
    <View style={styles.totals}>
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Subtotal</Text>
        <Text style={styles.totalValue}>{formatMoney(totals.subtotal)}</Text>
      </View>
      {totals.courtesy > 0 && (
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Cortesia inclusa</Text>
          <Text style={[styles.totalValue, styles.negative]}>{formatMoney(totals.courtesy)}</Text>
        </View>
      )}
      {totals.discount > 0 && (
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Desconto{quote.discount?.kind === "percent" ? ` de ${quote.discount.value}%` : ""}</Text>
          <Text style={[styles.totalValue, styles.negative]}>-{formatMoney(totals.discount)}</Text>
        </View>
      )}
      <View style={[styles.totalRow, styles.grand]}>
        <Text style={styles.grandLabel}>Total</Text>
        <Text style={styles.grandValue}>
          {quote.installments > 1 && <Text style={styles.times}>{quote.installments}x&nbsp;</Text>}
          {formatMoney(quote.installments > 1 ? totals.installment : totals.total)}
        </Text>
      </View>
      {cashLine && <Text style={styles.terms}>{cashLine}</Text>}
    </View>
  );
}

export function PdfNotes({ quote }: { quote: Quote }) {
  if (!quote.notes) return null;
  return (
    <View style={styles.notes}>
      <Text style={styles.eyebrow}>Observações</Text>
      <Text style={styles.notesBody}>{quote.notes}</Text>
    </View>
  );
}

export function PdfSignature({ quote, images }: PartProps) {
  /* O registro da assinatura é a data do envio: num rascunho ainda não houve envio, então ele não aparece. */
  const signedAt = quote.sentAt ? signatureStamp(quote.sentAt) : null;
  return (
    <>
      {/* A assinatura, a mesma peça da tela: o selo de quem vendeu em círculo, o registro ao lado e a
          linha de assinar embaixo. */}
      <View style={styles.signature}>
        <View style={styles.signatureCredit}>
          <Picture src={images.signature} style={styles.signatureSeal} />
          <View style={styles.signatureRegistry}>
            <Text style={styles.signatureNote}>Documento assinado digitalmente</Text>
            <Text style={styles.signatureName}>{quote.owner.name.toLocaleUpperCase("pt-BR")}</Text>
            {signedAt && <Text style={styles.signatureNote}>Data: {signedAt}</Text>}
            <Text style={[styles.signatureNote, styles.signatureHost]}>Emitido pelo {siteConfig.hosts.app}</Text>
          </View>
        </View>
        {/* A linha de assinar fecha o bloco: num documento se assina sobre a linha. */}
        <View style={styles.signatureRule} />
      </View>
    </>
  );
}

export function PdfFooter() {
  const verifyUrl = `${siteConfig.url.replace(/^https?:\/\//i, "")}/orcamento`;
  return (
    <View>
      <View style={styles.seal}>
        <Glyph strokes={pdfIcons.seal} size={pt(14)} style={{ position: "relative", top: -type.caption2 * GLYPH_RISE }} />
        <Text style={styles.sealText}>Documento gerado pela Specular. Confira a autenticidade em {verifyUrl}</Text>
      </View>
      <View style={styles.brands}>
        {paymentBrandLogos.map((brand) => {
          const mark = pdfBrands[brand];
          return (
            <Svg key={brand} width={pt(24)} height={pt(24)} viewBox={mark.viewBox}>
              {mark.paths.map((d) => (
                <Path key={d} d={d} fill={glyphInk} fillOpacity={brandOpacity} />
              ))}
            </Svg>
          );
        })}
      </View>
    </View>
  );
}

export function QuotePdfDocument({ quote, images }: QuotePdfDocumentProps) {
  const totals = quoteTotals(quote);

  return (
    <Document title={`Orçamento ${quote.number}`} author={quote.issuer.name} subject={quote.title} creator="Specular" producer="Specular">
      <Page size="A4" style={styles.page}>
        <View style={styles.sheet}>
          <PdfMasthead quote={quote} images={images} />

          <PdfIntro quote={quote} />

          <PdfParties quote={quote} images={images} />

          <View style={styles.items}>
            <Text style={styles.eyebrow}>Itens do orçamento</Text>
            <View>
              <View style={styles.head}>
                <Text style={[styles.headCell, styles.first]}>Item</Text>
                <Text style={[styles.headCell, styles.end, { width: COLUMN.count }]}>Qtd.</Text>
                <Text style={[styles.headCell, styles.end, { width: COLUMN.unit }]}>Unitário</Text>
                <Text style={[styles.headCell, styles.end, styles.last, { width: COLUMN.total }]}>Total</Text>
              </View>
              {quote.lines.map((line) => (
                <View key={line.id} style={styles.row} wrap={false}>
                  <View style={[styles.cell, styles.first]}>
                    <View style={styles.line}>
                      <LineArt image={images.lines[line.id]} />
                      <View style={styles.lineCopy}>
                        <View style={styles.lineName}>
                          <Text style={styles.lineTitle}>
                            {line.name}
                          </Text>
                          {isCourtesy(line) && <Badge tone="neutral">{line.courtesy === "today" ? "Cortesia hoje" : "Cortesia"}</Badge>}
                        </View>
                        {line.description && (
                          <Text style={styles.lineDescription}>
                            {line.description}
                          </Text>
                        )}
                      </View>
                    </View>
                  </View>
                  <Text style={[styles.cell, styles.end, { width: COLUMN.count }]}>{countFormat.format(line.quantity)}</Text>
                  <Text style={[styles.cell, styles.end, { width: COLUMN.unit }]}>
                    <Text style={isCourtesy(line) ? styles.struck : undefined}>{formatMoney(line.unitPrice)}</Text>
                    <Text style={styles.per}>&nbsp;{unitShort[line.unit]}</Text>
                  </Text>
                  <Text style={[styles.cell, styles.end, styles.strong, styles.last, { width: COLUMN.total }]}>
                    {isCourtesy(line) ? "Grátis" : formatMoney(lineTotal(line))}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.summary}>
            <PdfPayment quote={quote} totals={totals} />
            <PdfTotals quote={quote} totals={totals} />
          </View>

          <PdfNotes quote={quote} />

          <PdfSignature quote={quote} images={images} />

          <PdfFooter />
        </View>
      </Page>
    </Document>
  );
}
