import type { SiteLocale } from "../locales";

/**
 * O texto da seção "O que o seu cliente vê", nos três idiomas e com as mesmas chaves. Tudo o que está escrito foi
 * conferido nas rotas de `src/app/(public)` e nas features por trás delas: as cinco páginas das molduras
 * (orçamento, contrato, cobrança, acompanhar e pesquisa), a marca da equipe no topo, a visualização registrada
 * e o link por documento. O que está
 * escrito **dentro** das molduras não mora aqui: é a página real do sistema, com a venda de `client.sample.ts`.
 */
type ClientCopy = {
  title: string;
  lead: string;
  /** O nome do trilho das telas para quem navega por leitor de tela ou teclado. */
  rail: string;
  /** A legenda de cada moldura: o nome da página, o nome curto da aba e o que o cliente faz nela. */
  pages: Record<"quote" | "contract" | "charge" | "tracking" | "survey", { name: string; tab: string; text: string }>;
  points: Record<"account" | "brand" | "viewed" | "link", { title: string; text: string }>;
};

export const clientCopy: Record<SiteLocale, ClientCopy> = {
  pt: {
    title: "O que o seu cliente vê",
    lead: "Orçamento, contrato, cobrança, andamento e pesquisa chegam por link. O cliente aprova, assina e avisa o pagamento ali, sem criar conta.",
    rail: "As páginas que o cliente abre pelo link",
    pages: {
      quote: { name: "Orçamento", tab: "Orçamento", text: "O documento inteiro, com aprovar, recusar e baixar em PDF." },
      contract: { name: "Contrato", tab: "Contrato", text: "Cada parte abre o seu convite e assina desenhando na tela." },
      charge: { name: "Cobrança", tab: "Cobrança", text: "As parcelas, como pagar e o aviso de que já pagou." },
      tracking: { name: "Andamento do projeto", tab: "Andamento", text: "As etapas, a previsão de entrega e quanto já andou." },
      survey: { name: "Pesquisa de satisfação", tab: "Pesquisa", text: "A nota de 0 a 10 e as perguntas que você montar." },
    },
    points: {
      account: { title: "Sem conta e sem aplicativo", text: "O cliente toca no link e a página abre no navegador. Não há cadastro nem senha para ele criar." },
      brand: { title: "Com a marca da sua equipe", text: "A logo e o nome da equipe abrem o orçamento, o acompanhamento do projeto e a pesquisa." },
      viewed: { title: "Você sabe quando ele abriu", text: "Orçamento, contrato e cobrança registram a visualização. O orçamento passa para Visualizado na sua lista." },
      link: { title: "Um link para cada documento", text: "O endereço é longo e aleatório e abre só aquele documento. No contrato, cada parte recebe o seu." },
    },
  },
  en: {
    title: "What your client sees",
    lead: "Quote, contract, invoice, progress and survey arrive as a link. The client approves, signs and reports the payment right there, with no account.",
    rail: "The pages the client opens from the link",
    pages: {
      quote: { name: "Quote", tab: "Quote", text: "The full document, with approve, decline and PDF download." },
      contract: { name: "Contract", tab: "Contract", text: "Each party opens their own invite and signs by drawing on the screen." },
      charge: { name: "Invoice", tab: "Invoice", text: "The payments, how to pay and the notice that it has been paid." },
      tracking: { name: "Project progress", tab: "Progress", text: "The stages, the delivery forecast and how far it has come." },
      survey: { name: "Satisfaction survey", tab: "Survey", text: "The 0 to 10 score and the questions you put together." },
    },
    points: {
      account: { title: "No account and no app", text: "The client taps the link and the page opens in the browser. There is no sign up and no password for them to create." },
      brand: { title: "With your team's brand", text: "Your team's logo and name open the quote, the project tracking page and the survey." },
      viewed: { title: "You know when they opened it", text: "Quote, contract and invoice record the view. The quote moves to Viewed in your list." },
      link: { title: "One link for each document", text: "The address is long and random and opens only that document. In a contract, each party gets their own." },
    },
  },
  es: {
    title: "Lo que ve tu cliente",
    lead: "Presupuesto, contrato, cobro, avance y encuesta llegan por enlace. El cliente aprueba, firma y avisa del pago ahí mismo, sin crear cuenta.",
    rail: "Las páginas que el cliente abre desde el enlace",
    pages: {
      quote: { name: "Presupuesto", tab: "Presupuesto", text: "El documento completo, con aprobar, rechazar y descargar en PDF." },
      contract: { name: "Contrato", tab: "Contrato", text: "Cada parte abre su invitación y firma dibujando en la pantalla." },
      charge: { name: "Cobro", tab: "Cobro", text: "Las cuotas, cómo pagar y el aviso de que ya pagó." },
      tracking: { name: "Avance del proyecto", tab: "Avance", text: "Las etapas, la previsión de entrega y cuánto ha avanzado." },
      survey: { name: "Encuesta de satisfacción", tab: "Encuesta", text: "La nota de 0 a 10 y las preguntas que tú armes." },
    },
    points: {
      account: { title: "Sin cuenta y sin aplicación", text: "El cliente toca el enlace y la página se abre en el navegador. No hay registro ni contraseña que crear." },
      brand: { title: "Con la marca de tu equipo", text: "El logo y el nombre del equipo abren el presupuesto, el seguimiento del proyecto y la encuesta." },
      viewed: { title: "Sabes cuándo lo abrió", text: "Presupuesto, contrato y cobro registran la visualización. El presupuesto pasa a Visualizado en tu lista." },
      link: { title: "Un enlace para cada documento", text: "La dirección es larga y aleatoria y abre solo ese documento. En el contrato, cada parte recibe el suyo." },
    },
  },
};
