import { CalendarBlankIcon, EnvelopeSimpleIcon, GlobeSimpleIcon, MapPinIcon, PhoneIcon, SealCheckIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { AnimatedMoney } from "@/components/ui/animated-number";
import { Avatar } from "@/components/ui/avatar";
import { BrandIcon } from "@/components/ui/brand-icon";
import { StoredImage } from "@/components/ui/stored-image";
import { Text } from "@/components/ui/text";
import { VerifiedSeal } from "@/components/ui/verified-seal";
import { applyPattern } from "@/lib/masks";
import { siteConfig } from "@/lib/metadata";
import { formatMoney } from "@/lib/utils/format";
import { paymentBrandLogos, paymentMethods, placeOf, siteOf } from "../labels";
import type { Quote } from "../summary";
import type { QuoteTotals as QuoteTotalsValue } from "../totals";
import styles from "./quote-document.module.css";

// As peças do documento padrão que os outros modelos também desenham (2026-12-10, a pedido: "faça todos os outros
// com aquele como base"): o topo com o banner e a marca, os cartões de cliente e vendedor e o pé com o selo e as
// marcas de pagamento. O desenho é um só, então mexer aqui mexe nos quatro modelos.

/** O topo da folha. `banner` diz se o modelo leva o banner da equipe; sem ele a logo fica no canto de cartão. */
export function QuoteMasthead({ quote, banner }: { quote: Quote; banner: boolean }) {
  const bannerUrl = banner ? quote.issuer.bannerUrl : null;
  const horizontalLogo = quote.issuer.horizontalLogoUrl;

  return (
    <>
      {/* O banner da equipe no topo da folha, de ponta a ponta (2026-12-07, a pedido: "o topo do orçamento com o
          banner e a logo da equipe"), com a logo redonda subindo sobre a borda dele, como no perfil da casa. */}
      {bannerUrl && (
        <div className={styles.banner} aria-hidden="true">
          <StoredImage src={bannerUrl} alt="" fill sizes="52rem" className={styles.bannerImage} />
        </div>
      )}

      <header className={styles.masthead}>
        <div className={styles.brand}>
          {/* Com a logo horizontal o ícone sai, porque ela já traz o símbolo; com banner ele fica, redondo no recorte,
              como a marca secundária. */}
          {(!horizontalLogo || bannerUrl) && (
            <span className={styles.logo}>
              <Avatar name={quote.issuer.name} src={quote.issuer.logoUrl ?? undefined} size="lg" shape={bannerUrl ? "circle" : "rounded"} />
            </span>
          )}
          <div className={styles.brandCopy}>
            {/* O nome da equipe com o selo de verificado ao lado (2026-12-07, a pedido); a logo horizontal, quando há,
                fica no lugar do nome escrito. */}
            <div className={styles.issuerName}>
              {horizontalLogo ? (
                <StoredImage src={horizontalLogo} alt={quote.issuer.name} width={0} height={0} sizes="16rem" className={styles.horizontalLogo} />
              ) : (
                <Text as="p" variant="title3" weight="semibold" truncate>
                  {quote.issuer.name}
                </Text>
              )}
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
    </>
  );
}

export function QuoteParties({ quote }: { quote: Quote }) {
  return (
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
  );
}

export function QuoteFooter() {
  /* O endereço de conferência sai curto, sem o token: a frase do selo fica numa linha só, e quem está com o
     documento na mão já tem o link inteiro na barra do navegador. */
  const verifyUrl = `${siteConfig.url.replace(/^https?:\/\//i, "")}/orcamento`;

  return (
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
  );
}

const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMMM 'de' yyyy", { locale: ptBR });

/** O título com a emissão e a validade. */
export function QuoteIntro({ quote }: { quote: Quote }) {
  return (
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
  );
}

/** Como o cliente paga: as formas, as parcelas e a oferta de à vista. */
export function QuotePayment({ quote, totals }: { quote: Quote; totals: QuoteTotalsValue }) {
  const methods = quote.paymentMethods.length > 0 ? quote.paymentMethods : (["pix"] as const);

  return (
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
  );
}

export function QuoteTotals({ quote, totals }: { quote: Quote; totals: QuoteTotalsValue }) {
  /* A oferta de quem paga de uma vez, na linha miúda embaixo do total. */
  const cashLine = quote.cashDiscount > 0 ? `À vista com ${quote.cashDiscount}% de desconto, por ${formatMoney(totals.cash)}` : null;

  return (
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
  );
}

export function QuoteNotes({ quote }: { quote: Quote }) {
  if (!quote.notes) return null;
  return (
    <section className={styles.notes} aria-label="Observações">
      <Text as="h2" variant="caption1" weight="semibold" tone="secondary" className={styles.eyebrow}>
        Observações
      </Text>
      <Text as="p" variant="footnote" tone="secondary">
        {quote.notes}
      </Text>
    </section>
  );
}
