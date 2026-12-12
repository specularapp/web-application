import type { SiteLocale } from "../locales";

type CompareText = {
  title: string;
  text: string;
  /** A frase que fica no lugar da contagem quando não há movimento. */
  count: string;
  /** A palavra ao lado do número: as ferramentas que vão sumindo e, no fim, o sistema que fica. */
  units: { many: string; one: string };
};

/**
 * O texto da seção "No lugar de dez ferramentas". A cena mostra os logos das ferramentas que a pessoa junta hoje
 * entrando na marca da Specular; o texto só afirma o que o sistema faz: o cadastro único do cliente, de onde
 * partem o orçamento, o contrato e a cobrança. Nada de hora economizada: não há medida.
 */
export const compareCopy: Record<SiteLocale, CompareText> = {
  pt: {
    title: "No lugar de dez ferramentas",
    text: "Quem toca a operação com ferramentas soltas digita o mesmo cliente em cada uma delas. No Specular o cadastro é um só, e o orçamento, o contrato e a cobrança partem dele.",
    count: "Dez em um",
    units: { many: "ferramentas", one: "sistema" },
  },
  en: {
    title: "In place of ten tools",
    text: "Running the business on separate tools means typing the same client into each of them. In Specular the client is entered once, and the quote, the contract and the invoice all start from it.",
    count: "Ten in one",
    units: { many: "tools", one: "system" },
  },
  es: {
    title: "En lugar de diez herramientas",
    text: "Quien lleva la operación con herramientas sueltas escribe el mismo cliente en cada una. En Specular el registro es uno solo, y el presupuesto, el contrato y el cobro parten de él.",
    count: "Diez en uno",
    units: { many: "herramientas", one: "sistema" },
  },
};
