import type { SiteLocale } from "../locales";

/**
 * O texto da seção "O que o seu cliente vê", nos três idiomas e com as mesmas chaves. Tudo o que está escrito foi
 * conferido nas rotas de `src/app/(public)` e nas features por trás delas: as cinco páginas das telas (orçamento,
 * contrato, cobrança, acompanhar e pesquisa), as quatro da linha de baixo (aprovação, formulário, avaliação e
 * portfólio), a marca da equipe no topo, a visualização registrada e o link por documento. Nomes de pessoa, de
 * empresa e os números dos documentos são os mesmos em todo idioma, como nas outras telas do site.
 */
type ClientCopy = {
  title: string;
  lead: string;
  /** O nome do trilho das telas para quem navega por leitor de tela ou teclado. */
  rail: string;
  /** A legenda de cada telefone: o nome da página e o que o cliente faz nela. */
  pages: Record<"quote" | "contract" | "charge" | "tracking" | "survey", { name: string; text: string }>;
  points: Record<"account" | "brand" | "viewed" | "link", { title: string; text: string }>;
  also: { label: string; items: string[] };
  /** O que aparece escrito dentro das telas desenhadas. */
  mock: {
    quote: { client: string; items: [string, string][]; facts: [string, string][]; total: string; approve: string; approved: string };
    contract: { title: string; party: string; field: string; download: string; sign: string; signed: string };
    charge: { head: string; total: string; first: string; second: string; due: string; later: string; paid: string; reported: string; how: string };
    tracking: { status: string; project: string; client: string; forecast: string; date: string; stages: [string, string, string, string]; done: string; current: string; next: string; progress: string };
    survey: { question: string; low: string; high: string; more: string; send: string; thanks: string; thanksText: string };
  };
};

export const clientCopy: Record<SiteLocale, ClientCopy> = {
  pt: {
    title: "O que o seu cliente vê",
    lead: "Orçamento, contrato, cobrança, andamento do projeto e pesquisa de satisfação chegam por link e abrem no navegador do celular. O cliente aprova, assina e avisa o pagamento ali mesmo, sem criar conta nem instalar nada.",
    rail: "As páginas que o cliente abre pelo link",
    pages: {
      quote: { name: "Orçamento", text: "O documento inteiro, com aprovar, recusar e baixar em PDF." },
      contract: { name: "Contrato", text: "Cada parte abre o seu convite e assina desenhando na tela." },
      charge: { name: "Cobrança", text: "As parcelas, como pagar e o aviso de que já pagou." },
      tracking: { name: "Andamento do projeto", text: "As etapas, a previsão de entrega e quanto já andou." },
      survey: { name: "Pesquisa de satisfação", text: "A nota de 0 a 10 e as perguntas que você montar." },
    },
    points: {
      account: { title: "Sem conta e sem aplicativo", text: "O cliente toca no link e a página abre no navegador. Não há cadastro nem senha para ele criar." },
      brand: { title: "Com a marca da sua equipe", text: "A logo e o nome da equipe abrem o orçamento, o acompanhamento do projeto e a pesquisa." },
      viewed: { title: "Você sabe quando ele abriu", text: "Orçamento, contrato e cobrança registram a visualização. O orçamento passa para Visualizado na sua lista." },
      link: { title: "Um link para cada documento", text: "O endereço é longo e aleatório e abre só aquele documento. No contrato, cada parte recebe o seu." },
    },
    also: { label: "Também por link", items: ["Aprovação de entregas", "Formulário do projeto", "Avaliação do projeto", "Portfólio público"] },
    mock: {
      quote: { client: "Para Duarte Arquitetura", items: [["Identidade digital", "R$ 2.800"], ["Site com portfólio", "R$ 7.800"], ["Blog e SEO", "R$ 2.200"]], facts: [["Validade", "20 de dezembro"], ["Pagamento", "2x de R$ 6.400,00"]], total: "Total", approve: "Aprovar", approved: "Você aprovou" },
      contract: { title: "Contrato de prestação de serviços", party: "Para Marina Duarte, como contratante", field: "Marina Duarte, contratante", download: "Baixar PDF", sign: "Assinar", signed: "Assinatura registrada" },
      charge: { head: "cobrança", total: "Valor total", first: "Parcela 1 de 2", second: "Parcela 2 de 2", due: "Vence em 5 dias", later: "Vence em 36 dias", paid: "Já paguei", reported: "Aviso enviado", how: "Como pagar por Pix" },
      tracking: { status: "Ativo", project: "Projeto", client: "Entrega para Duarte Arquitetura", forecast: "Previsão da entrega", date: "sexta-feira, 18 de dezembro", stages: ["Briefing", "Design", "Desenvolvimento", "Entrega"], done: "Concluída", current: "Em andamento", next: "Próxima etapa", progress: "Andamento" },
      survey: { question: "De 0 a 10, quanto você indicaria a nossa equipe para um amigo?", low: "Nada provável", high: "Muito provável", more: "Quer contar mais alguma coisa?", send: "Enviar resposta", thanks: "Obrigado, Marina!", thanksText: "Sua resposta já chegou à equipe." },
    },
  },
  en: {
    title: "What your client sees",
    lead: "Quote, contract, invoice, project progress and satisfaction survey arrive as a link and open in the phone browser. The client approves, signs and reports the payment right there, with no account to create and nothing to install.",
    rail: "The pages the client opens from the link",
    pages: {
      quote: { name: "Quote", text: "The full document, with approve, decline and PDF download." },
      contract: { name: "Contract", text: "Each party opens their own invite and signs by drawing on the screen." },
      charge: { name: "Invoice", text: "The payments, how to pay and the notice that it has been paid." },
      tracking: { name: "Project progress", text: "The stages, the delivery forecast and how far it has come." },
      survey: { name: "Satisfaction survey", text: "The 0 to 10 score and the questions you put together." },
    },
    points: {
      account: { title: "No account and no app", text: "The client taps the link and the page opens in the browser. There is no sign up and no password for them to create." },
      brand: { title: "With your team's brand", text: "Your team's logo and name open the quote, the project tracking page and the survey." },
      viewed: { title: "You know when they opened it", text: "Quote, contract and invoice record the view. The quote moves to Viewed in your list." },
      link: { title: "One link for each document", text: "The address is long and random and opens only that document. In a contract, each party gets their own." },
    },
    also: { label: "Also by link", items: ["Delivery approval", "Project form", "Project review", "Public portfolio"] },
    mock: {
      quote: { client: "For Duarte Arquitetura", items: [["Digital identity", "R$ 2.800"], ["Portfolio website", "R$ 7.800"], ["Blog and SEO", "R$ 2.200"]], facts: [["Valid until", "December 20"], ["Payment", "2 x R$ 6.400,00"]], total: "Total", approve: "Approve", approved: "You approved" },
      contract: { title: "Service agreement", party: "For Marina Duarte, as the client", field: "Marina Duarte, client", download: "Download PDF", sign: "Sign", signed: "Signature recorded" },
      charge: { head: "invoice", total: "Total amount", first: "Payment 1 of 2", second: "Payment 2 of 2", due: "Due in 5 days", later: "Due in 36 days", paid: "I have paid", reported: "Notice sent", how: "How to pay with Pix" },
      tracking: { status: "Active", project: "Project", client: "Delivery for Duarte Arquitetura", forecast: "Delivery forecast", date: "Friday, December 18", stages: ["Briefing", "Design", "Development", "Delivery"], done: "Done", current: "In progress", next: "Next stage", progress: "Progress" },
      survey: { question: "From 0 to 10, how likely are you to recommend our team to a friend?", low: "Not likely", high: "Very likely", more: "Anything else you would like to tell us?", send: "Send answer", thanks: "Thank you, Marina!", thanksText: "Your answer has reached the team." },
    },
  },
  es: {
    title: "Lo que ve tu cliente",
    lead: "Presupuesto, contrato, cobro, avance del proyecto y encuesta de satisfacción llegan por enlace y se abren en el navegador del móvil. El cliente aprueba, firma y avisa del pago ahí mismo, sin crear cuenta ni instalar nada.",
    rail: "Las páginas que el cliente abre desde el enlace",
    pages: {
      quote: { name: "Presupuesto", text: "El documento completo, con aprobar, rechazar y descargar en PDF." },
      contract: { name: "Contrato", text: "Cada parte abre su invitación y firma dibujando en la pantalla." },
      charge: { name: "Cobro", text: "Las cuotas, cómo pagar y el aviso de que ya pagó." },
      tracking: { name: "Avance del proyecto", text: "Las etapas, la previsión de entrega y cuánto ha avanzado." },
      survey: { name: "Encuesta de satisfacción", text: "La nota de 0 a 10 y las preguntas que tú armes." },
    },
    points: {
      account: { title: "Sin cuenta y sin aplicación", text: "El cliente toca el enlace y la página se abre en el navegador. No hay registro ni contraseña que crear." },
      brand: { title: "Con la marca de tu equipo", text: "El logo y el nombre del equipo abren el presupuesto, el seguimiento del proyecto y la encuesta." },
      viewed: { title: "Sabes cuándo lo abrió", text: "Presupuesto, contrato y cobro registran la visualización. El presupuesto pasa a Visualizado en tu lista." },
      link: { title: "Un enlace para cada documento", text: "La dirección es larga y aleatoria y abre solo ese documento. En el contrato, cada parte recibe el suyo." },
    },
    also: { label: "También por enlace", items: ["Aprobación de entregas", "Formulario del proyecto", "Evaluación del proyecto", "Portafolio público"] },
    mock: {
      quote: { client: "Para Duarte Arquitetura", items: [["Identidad digital", "R$ 2.800"], ["Sitio con portafolio", "R$ 7.800"], ["Blog y SEO", "R$ 2.200"]], facts: [["Validez", "20 de diciembre"], ["Pago", "2 x R$ 6.400,00"]], total: "Total", approve: "Aprobar", approved: "Lo aprobaste" },
      contract: { title: "Contrato de prestación de servicios", party: "Para Marina Duarte, como contratante", field: "Marina Duarte, contratante", download: "Descargar PDF", sign: "Firmar", signed: "Firma registrada" },
      charge: { head: "cobro", total: "Valor total", first: "Cuota 1 de 2", second: "Cuota 2 de 2", due: "Vence en 5 días", later: "Vence en 36 días", paid: "Ya pagué", reported: "Aviso enviado", how: "Cómo pagar por Pix" },
      tracking: { status: "Activo", project: "Proyecto", client: "Entrega para Duarte Arquitetura", forecast: "Previsión de entrega", date: "viernes, 18 de diciembre", stages: ["Briefing", "Diseño", "Desarrollo", "Entrega"], done: "Concluida", current: "En curso", next: "Próxima etapa", progress: "Avance" },
      survey: { question: "De 0 a 10, ¿cuánto recomendarías nuestro equipo a un amigo?", low: "Nada probable", high: "Muy probable", more: "¿Quieres contarnos algo más?", send: "Enviar respuesta", thanks: "¡Gracias, Marina!", thanksText: "Tu respuesta ya llegó al equipo." },
    },
  },
};
