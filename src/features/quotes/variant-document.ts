import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { CatalogUnit } from "@/features/catalog/summary";
import { unitKind } from "@/features/catalog/units";
import { applyPattern } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { paymentMethods } from "./labels";
import type { Quote, QuoteLine } from "./summary";
import { lineTotal, type QuoteTotals } from "./totals";

/**
 * O que os três modelos que nasceram do padrão (essencial, compacto e resumo no topo) escrevem, num lugar só: a tela
 * e o PDF montam as mesmas frases e os mesmos grupos daqui, então a folha e o arquivo não divergem.
 */

export const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMMM 'de' yyyy", { locale: ptBR });
export const numericDate = (iso: string) => format(parseISO(iso), "dd/MM/yyyy");

/* A unidade ao lado do valor, como a pessoa fala: "R$ 2.500,00 /prj". Sem a barra, ela vai depois da quantidade. */
export const unitShort: Record<CatalogUnit, string> = {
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

export const countOf = (line: QuoteLine) => countFormat.format(line.quantity);
export const countWithUnit = (line: QuoteLine) => `${countOf(line)} ${unitShort[line.unit].slice(1)}`;

export type LineGroup = { label: string | null; lines: QuoteLine[]; subtotal: number };

/**
 * Os itens separados em serviços e produtos, cada grupo com a soma dele. O tipo sai da unidade, que é a fronteira
 * que o catálogo guarda. Com um tipo só não há grupo: o rótulo repetiria o que a lista já diz.
 */
export function lineGroups(lines: QuoteLine[]): LineGroup[] {
  const sum = (group: QuoteLine[]) => group.reduce((total, line) => total + lineTotal(line), 0);
  const services = lines.filter((line) => unitKind(line.unit) === "service");
  const products = lines.filter((line) => unitKind(line.unit) === "product");
  if (services.length === 0 || products.length === 0) return [{ label: null, lines, subtotal: sum(lines) }];
  return [
    { label: "Serviços", lines: services, subtotal: sum(services) },
    { label: "Produtos", lines: products, subtotal: sum(products) },
  ];
}

export const courtesyLabel = (line: QuoteLine) => (line.courtesy === "today" ? "Cortesia hoje" : "Cortesia");

export const methodsOf = (quote: Quote) =>
  (quote.paymentMethods.length > 0 ? quote.paymentMethods : (["pix"] as const)).map((value) => paymentMethods[value].label).join(", ");

export const installmentsOf = (quote: Quote, totals: QuoteTotals) =>
  quote.installments > 1 ? `${quote.installments}x de ${formatMoney(totals.installment)}` : "À vista, em uma parcela";

export const cashOfferOf = (quote: Quote, totals: QuoteTotals) => (quote.cashDiscount > 0 ? `${quote.cashDiscount}% de desconto, ${formatMoney(totals.cash)}` : null);

export const discountLabelOf = (quote: Quote) => `Desconto${quote.discount?.kind === "percent" ? ` de ${quote.discount.value}%` : ""}`;

/** O pagamento em uma frase, o do compacto: as formas e as parcelas. A oferta de à vista já vai embaixo do total. */
export const paymentSentenceOf = (quote: Quote, totals: QuoteTotals) =>
  `${methodsOf(quote)}${quote.installments > 1 ? `, em ${quote.installments}x de ${formatMoney(totals.installment)}` : ", à vista"}.`;

/** Quem recebe: a empresa quando há, senão a pessoa; e embaixo, a pessoa com os contatos. */
export const clientNameOf = (quote: Quote) => quote.client.company ?? quote.client.name;

export const clientContactsOf = (quote: Quote) => [quote.client.email, quote.client.phone && applyPattern("phone", quote.client.phone)].filter(Boolean) as string[];

export const sellerRoleOf = (quote: Quote) => (quote.owner.role ? `${quote.owner.role}, ${quote.issuer.name}` : quote.issuer.name);

export const sellerContactsOf = (quote: Quote) =>
  [quote.owner.email || quote.issuer.email, quote.issuer.phone && applyPattern("phone", quote.issuer.phone)].filter(Boolean) as string[];

export const verifyUrlOf = (siteUrl: string) => `${siteUrl.replace(/^https?:\/\//i, "")}/orcamento`;
