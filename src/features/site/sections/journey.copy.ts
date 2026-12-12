import type { SiteLocale } from "../locales";

/** Os seis passos do caminho de uma venda, na ordem em que acontecem. A cor e a tela de cada um moram em `journey.tsx`. */
export const journeySteps = ["contact", "funnel", "quote", "contract", "charge", "project"] as const;

export type JourneyStep = (typeof journeySteps)[number];

type StepText = { label: string; title: string; text: string };

type JourneyText = {
  title: string;
  text: string;
  steps: Record<JourneyStep, StepText>;
  /* O que as telas desenhadas trazem escrito. Nome de pessoa, de empresa e os códigos são os mesmos em todo idioma. */
  mocks: {
    contact: { stage: string; messages: [string, string]; other: string };
    funnel: { columns: [string, string, string]; deal: string; value: string; others: [string, string, string, string] };
    quote: { label: string; name: string; items: [string, string][]; total: string; value: string; viewed: string; pdf: string; approve: string; approved: string };
    contract: { name: string; origin: string; client: string; issuer: string; signed: string };
    charge: { label: string; step: string; value: string; boleto: string; card: string; paid: string; detail: string; finance: string; entry: string };
    project: { name: string; status: string; progress: string; due: string; date: string; stages: [string, string][] };
  };
};

/**
 * O texto da seção "Do primeiro contato ao pagamento". Cada passo só afirma o que o sistema faz hoje: a conversa
 * do WhatsApp e do Instagram na caixa de entrada com a ficha ao lado, a oportunidade no funil com valor e
 * responsável, o orçamento por link que o cliente aprova sem conta e que marca quando foi visto, o contrato que
 * nasce do orçamento aprovado e que cada parte assina pelo próprio link, a cobrança por link com Pix, boleto ou
 * cartão cuja baixa cria a entrada no financeiro, e o projeto que o cliente acompanha pelo link. A baixa é da
 * equipe (o cliente só avisa que pagou), então o texto não promete confirmação automática de pagamento. Os valores
 * e os nomes das telas são de exemplo, os mesmos das outras telas do site.
 */
export const journeyCopy: Record<SiteLocale, JourneyText> = {
  pt: {
    title: "Do primeiro contato ao pagamento",
    text: "O caminho de uma venda dentro do Specular, em seis passos. O cliente, o orçamento e os valores seguem de uma tela para a outra, sem redigitar.",
    steps: {
      contact: { label: "Atendimento", title: "O contato chega", text: "A mensagem do WhatsApp ou do Instagram cai na caixa de entrada da equipe, com a ficha do contato ao lado da conversa." },
      funnel: { label: "Funil de vendas", title: "Vira oportunidade", text: "O contato vira oportunidade no funil de vendas, com valor e responsável, e muda de etapa conforme a negociação anda." },
      quote: { label: "Orçamento", title: "Recebe o orçamento por link", text: "O cliente abre o orçamento no navegador, sem criar conta, e aprova ali mesmo. Você vê quando ele visualizou." },
      contract: { label: "Contrato", title: "Assina o contrato", text: "O orçamento aprovado vira contrato e segue para assinatura. Cada parte assina pelo próprio link." },
      charge: { label: "Cobrança", title: "Paga por Pix, boleto ou cartão", text: "A cobrança vai por link, à vista ou em parcelas. Com a baixa do pagamento, a entrada aparece no financeiro." },
      project: { label: "Projeto", title: "O projeto abre", text: "A equipe toca o projeto por etapas e tarefas, e o cliente acompanha o andamento e a previsão da entrega pelo link." },
    },
    mocks: {
      contact: { stage: "Novo contato", messages: ["Oi! Preciso de um site novo para o escritório.", "Oi, Marina! Me conta o que você precisa."], other: "Vocês fazem cardápio digital?" },
      funnel: { columns: ["Novo lead", "Em contato", "Proposta enviada"], deal: "Site institucional", value: "R$ 12.800", others: ["Identidade visual", "Cardápio digital", "Loja virtual", "Site com agenda"] },
      quote: { label: "Orçamento", name: "Site institucional", items: [["Identidade digital", "R$ 2.800"], ["Site com portfólio", "R$ 7.800"], ["Blog e SEO", "R$ 2.200"]], total: "Total", value: "R$ 12.800,00", viewed: "Visualizado", pdf: "Baixar PDF", approve: "Aprovar", approved: "Orçamento aprovado" },
      contract: { name: "Contrato de prestação de serviços", origin: "Do orçamento", client: "Contratante", issuer: "Contratada", signed: "Assinado pelas duas partes" },
      charge: { label: "Cobrança", step: "Parcela 1 de 2", value: "R$ 6.400,00", boleto: "Boleto", card: "Cartão", paid: "Pagamento recebido", detail: "Pix, hoje às 10:42", finance: "Financeiro", entry: "Entrada da parcela 1" },
      project: { name: "Site institucional", status: "Ativo", progress: "Andamento", due: "Previsão da entrega", date: "20 dez.", stages: [["Briefing", "Concluída"], ["Layout", "Em andamento"], ["Desenvolvimento", "Próxima etapa"]] },
    },
  },
  en: {
    title: "From first contact to payment",
    text: "The path of a sale inside Specular, in six steps. The client, the quote and the amounts carry over from one screen to the next, with nothing retyped.",
    steps: {
      contact: { label: "Inbox", title: "The contact comes in", text: "The WhatsApp or Instagram message lands in the team inbox, with the contact record right beside the conversation." },
      funnel: { label: "Sales pipeline", title: "It becomes a deal", text: "The contact becomes a deal in the sales pipeline, with a value and an owner, and moves from stage to stage as the negotiation goes on." },
      quote: { label: "Quote", title: "The quote arrives as a link", text: "The client opens the quote in the browser, with no account, and approves it right there. You see when it was viewed." },
      contract: { label: "Contract", title: "The contract gets signed", text: "The approved quote becomes a contract and goes out for signature. Each party signs through its own link." },
      charge: { label: "Billing", title: "Paid by Pix, boleto or card", text: "The invoice goes out as a link, in full or in installments. Once the payment is recorded, the income shows up in finance." },
      project: { label: "Project", title: "The project opens", text: "The team runs the project through stages and tasks, and the client follows the progress and the expected delivery through the link." },
    },
    mocks: {
      contact: { stage: "New contact", messages: ["Hi! I need a new website for the office.", "Hi, Marina! Tell me what you need."], other: "Do you make digital menus?" },
      funnel: { columns: ["New lead", "In contact", "Proposal sent"], deal: "Company website", value: "R$ 12.800", others: ["Brand identity", "Digital menu", "Online store", "Booking website"] },
      quote: { label: "Quote", name: "Company website", items: [["Digital identity", "R$ 2.800"], ["Website with portfolio", "R$ 7.800"], ["Blog and SEO", "R$ 2.200"]], total: "Total", value: "R$ 12.800,00", viewed: "Viewed", pdf: "Download PDF", approve: "Approve", approved: "Quote approved" },
      contract: { name: "Service agreement", origin: "From quote", client: "Client", issuer: "Provider", signed: "Signed by both parties" },
      charge: { label: "Invoice", step: "Installment 1 of 2", value: "R$ 6.400,00", boleto: "Boleto", card: "Card", paid: "Payment received", detail: "Pix, today at 10:42", finance: "Finance", entry: "Income from installment 1" },
      project: { name: "Company website", status: "Active", progress: "Progress", due: "Expected delivery", date: "Dec 20", stages: [["Briefing", "Done"], ["Layout", "In progress"], ["Development", "Next stage"]] },
    },
  },
  es: {
    title: "Del primer contacto al pago",
    text: "El camino de una venta dentro de Specular, en seis pasos. El cliente, el presupuesto y los valores pasan de una pantalla a la otra, sin volver a escribir nada.",
    steps: {
      contact: { label: "Atención", title: "Llega el contacto", text: "El mensaje de WhatsApp o de Instagram cae en la bandeja de entrada del equipo, con la ficha del contacto al lado de la conversación." },
      funnel: { label: "Embudo de ventas", title: "Se vuelve oportunidad", text: "El contacto se vuelve oportunidad en el embudo de ventas, con valor y responsable, y cambia de etapa a medida que avanza la negociación." },
      quote: { label: "Presupuesto", title: "Recibe el presupuesto por enlace", text: "El cliente abre el presupuesto en el navegador, sin crear cuenta, y lo aprueba ahí mismo. Tú ves cuándo lo visualizó." },
      contract: { label: "Contrato", title: "Firma el contrato", text: "El presupuesto aprobado se vuelve contrato y sale para la firma. Cada parte firma desde su propio enlace." },
      charge: { label: "Cobro", title: "Paga por Pix, boleto o tarjeta", text: "El cobro va por enlace, al contado o en cuotas. Al registrar el pago, el ingreso aparece en finanzas." },
      project: { label: "Proyecto", title: "Se abre el proyecto", text: "El equipo lleva el proyecto por etapas y tareas, y el cliente sigue el avance y la fecha prevista de entrega desde el enlace." },
    },
    mocks: {
      contact: { stage: "Contacto nuevo", messages: ["¡Hola! Necesito un sitio nuevo para el estudio.", "¡Hola, Marina! Cuéntame qué necesitas."], other: "¿Hacen menús digitales?" },
      funnel: { columns: ["Lead nuevo", "En contacto", "Propuesta enviada"], deal: "Sitio institucional", value: "R$ 12.800", others: ["Identidad visual", "Menú digital", "Tienda en línea", "Sitio con agenda"] },
      quote: { label: "Presupuesto", name: "Sitio institucional", items: [["Identidad digital", "R$ 2.800"], ["Sitio con portafolio", "R$ 7.800"], ["Blog y SEO", "R$ 2.200"]], total: "Total", value: "R$ 12.800,00", viewed: "Visualizado", pdf: "Descargar PDF", approve: "Aprobar", approved: "Presupuesto aprobado" },
      contract: { name: "Contrato de prestación de servicios", origin: "Del presupuesto", client: "Contratante", issuer: "Contratada", signed: "Firmado por las dos partes" },
      charge: { label: "Cobro", step: "Cuota 1 de 2", value: "R$ 6.400,00", boleto: "Boleto", card: "Tarjeta", paid: "Pago recibido", detail: "Pix, hoy a las 10:42", finance: "Finanzas", entry: "Ingreso de la cuota 1" },
      project: { name: "Sitio institucional", status: "Activo", progress: "Avance", due: "Entrega prevista", date: "20 dic.", stages: [["Briefing", "Concluida"], ["Diseño", "En curso"], ["Desarrollo", "Próxima etapa"]] },
    },
  },
};
