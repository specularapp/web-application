import type { SiteLocale } from "../locales";

type SalesBlock = { tag: string; title: string; text: string; points: string[] };

export type SalesCopy = {
  title: string;
  lead: string;
  funnel: SalesBlock & {
    stages: { lead: string; contact: string; proposal: string; won: string };
    heat: { cold: string; warm: string; hot: string };
  };
  quote: SalesBlock & {
    models: Record<"standard" | "essential" | "compact" | "summary", { name: string; note: string }>;
    statuses: { sent: string; viewed: string; approved: string };
    sheet: {
      label: string;
      name: string;
      groups: { services: string; products: string };
      items: { identity: string; site: string; kit: string };
      total: string;
      payment: string;
      paymentValue: string;
      validity: string;
      validityValue: string;
    };
  };
  contract: SalesBlock & {
    statuses: { waiting: string; partial: string; signed: string };
    paper: { name: string; origin: string; client: string; issuer: string; stamps: [string, string] };
  };
  orders: SalesBlock & {
    origin: string;
    stages: { open: string; production: string; progress: string; invoiced: string; done: string };
    meters: { delivered: string; invoiced: string };
  };
};

/**
 * O texto da seção de vendas do site, nos três idiomas e com as mesmas chaves em todos (o tipo cobra). Tudo o que
 * está escrito é o que o sistema faz hoje, conferido no código: as etapas e a temperatura vêm de `features/crm`,
 * os quatro modelos e as situações de `features/quotes/labels.ts`, as situações do contrato de
 * `features/contracts/labels.ts` e as do pedido de `features/sales/kinds.ts`. Nomes de pessoa, de empresa e os
 * valores em reais são os mesmos em todo idioma, como nas outras telas de demonstração do site.
 */
export const salesCopy: Record<SiteLocale, SalesCopy> = {
  pt: {
    title: "Da oportunidade ao pedido",
    lead: "O funil mostra em que etapa cada venda está. O orçamento sai por link, o cliente aprova ali mesmo, o contrato recebe as duas assinaturas e o pedido segue para a entrega.",
    funnel: {
      tag: "Funil de vendas",
      title: "Cada oportunidade na sua etapa",
      text: "Uma coluna por etapa e um cartão por oportunidade, com valor, temperatura e responsável. Quando a venda anda, é só arrastar o cartão.",
      points: ["Mais de um funil, cada um com as suas etapas", "Etapas com o nome e a cor que você escolher", "A mesma lista em quadro ou em tabela"],
      stages: { lead: "Novo lead", contact: "Em contato", proposal: "Proposta enviada", won: "Ganho" },
      heat: { cold: "Fria", warm: "Morna", hot: "Quente" },
    },
    quote: {
      tag: "Orçamentos",
      title: "Um orçamento, quatro modelos de documento",
      text: "Monte os itens uma vez e escolha como o documento se apresenta. O cliente abre pelo link, sem criar conta, e aprova ou recusa ali mesmo.",
      points: ["Link público e PDF do mesmo documento", "A situação muda para Visualizado quando o cliente abre", "Envio pelo WhatsApp com a mensagem pronta"],
      models: {
        standard: { name: "Padrão", note: "O completo, com o banner da equipe" },
        essential: { name: "Essencial", note: "Sem banner, com os itens por tipo" },
        compact: { name: "Compacto", note: "Um item por linha, para listas longas" },
        summary: { name: "Resumo no topo", note: "Total, pagamento e validade primeiro" },
      },
      statuses: { sent: "Enviado", viewed: "Visualizado", approved: "Aprovado" },
      sheet: {
        label: "Orçamento",
        name: "Site institucional",
        groups: { services: "Serviços", products: "Produtos" },
        items: { identity: "Identidade digital", site: "Site com portfólio", kit: "Kit de papelaria" },
        total: "Total",
        payment: "Pagamento",
        paymentValue: "Pix, em 2x de R$ 6.400,00",
        validity: "Validade",
        validityValue: "15 dias",
      },
    },
    contract: {
      tag: "Contratos",
      title: "As duas partes assinam, cada uma no seu link",
      text: "Ligue o contrato ao orçamento aprovado e o valor já vem dele. Cada parte recebe o próprio link, desenha a assinatura, e o sistema registra a data e a hora.",
      points: ["Comece de um modelo pronto, de um PDF ou do zero", "Linha do tempo com envio, visualização e assinatura", "O contrato em PDF, com o registro de cada assinatura"],
      statuses: { waiting: "Aguardando", partial: "Parcial", signed: "Assinado" },
      paper: {
        name: "Contrato de prestação de serviços",
        origin: "Orçamento de origem",
        client: "Contratante",
        issuer: "Contratada",
        stamps: ["Assinado às 10:38", "Assinado às 10:41"],
      },
    },
    orders: {
      tag: "Pedidos",
      title: "O orçamento aprovado vira pedido",
      text: "O pedido nasce do orçamento aprovado, com os mesmos itens e o mesmo desconto, ou direto na tela. Dali segue pela entrega e pela nota até o recebimento.",
      points: ["Entregue e fature aos poucos, item por item", "A situação sai do que já foi entregue e faturado", "A mesma lista em tabela ou em funil"],
      origin: "Orçamento",
      stages: { open: "Aberto", production: "Em produção", progress: "Em andamento", invoiced: "Faturado", done: "Concluído" },
      meters: { delivered: "Entregue", invoiced: "Faturado" },
    },
  },
  en: {
    title: "From the first lead to the order",
    lead: "The pipeline shows which stage every sale is in. The quote goes out as a link, the client approves it right there, the contract gets both signatures and the order moves on to delivery.",
    funnel: {
      tag: "Sales pipeline",
      title: "Every deal in its stage",
      text: "One column per stage and one card per deal, with value, temperature and owner. When the sale moves forward, just drag the card.",
      points: ["More than one pipeline, each with its own stages", "Stages with the name and color you choose", "The same list as a board or a table"],
      stages: { lead: "New lead", contact: "In contact", proposal: "Proposal sent", won: "Won" },
      heat: { cold: "Cold", warm: "Warm", hot: "Hot" },
    },
    quote: {
      tag: "Quotes",
      title: "One quote, four document layouts",
      text: "Add the items once and choose how the document looks. The client opens the link, with no account to create, and approves or declines right there.",
      points: ["Public link and PDF of the same document", "The status changes to Viewed when the client opens it", "Send it on WhatsApp with the message ready"],
      models: {
        standard: { name: "Standard", note: "The full one, with the team banner" },
        essential: { name: "Essential", note: "No banner, with items by type" },
        compact: { name: "Compact", note: "One item per line, for long lists" },
        summary: { name: "Summary on top", note: "Total, payment and validity first" },
      },
      statuses: { sent: "Sent", viewed: "Viewed", approved: "Approved" },
      sheet: {
        label: "Quote",
        name: "Company website",
        groups: { services: "Services", products: "Products" },
        items: { identity: "Digital identity", site: "Website with portfolio", kit: "Stationery kit" },
        total: "Total",
        payment: "Payment",
        paymentValue: "Pix, 2 installments of R$ 6.400,00",
        validity: "Valid for",
        validityValue: "15 days",
      },
    },
    contract: {
      tag: "Contracts",
      title: "Both parties sign, each on their own link",
      text: "Link the contract to the approved quote and the amount comes with it. Each party gets their own link, draws the signature, and the system records the date and time.",
      points: ["Start from a ready template, a PDF or a blank page", "Timeline with sending, viewing and signing", "The contract as a PDF, with the record of each signature"],
      statuses: { waiting: "Waiting", partial: "Partial", signed: "Signed" },
      paper: {
        name: "Service agreement",
        origin: "Source quote",
        client: "Client",
        issuer: "Contractor",
        stamps: ["Signed at 10:38", "Signed at 10:41"],
      },
    },
    orders: {
      tag: "Orders",
      title: "The approved quote becomes an order",
      text: "The order comes from the approved quote, with the same items and the same discount, or is created right on the screen. From there it goes through delivery and invoicing until the payment comes in.",
      points: ["Deliver and invoice in parts, item by item", "The status comes from what was delivered and invoiced", "The same list as a table or a pipeline"],
      origin: "Quote",
      stages: { open: "Open", production: "In production", progress: "In progress", invoiced: "Invoiced", done: "Completed" },
      meters: { delivered: "Delivered", invoiced: "Invoiced" },
    },
  },
  es: {
    title: "De la oportunidad al pedido",
    lead: "El embudo muestra en qué etapa está cada venta. El presupuesto sale por enlace, el cliente lo aprueba ahí mismo, el contrato recibe las dos firmas y el pedido sigue hacia la entrega.",
    funnel: {
      tag: "Embudo de ventas",
      title: "Cada oportunidad en su etapa",
      text: "Una columna por etapa y una tarjeta por oportunidad, con valor, temperatura y responsable. Cuando la venta avanza, basta con arrastrar la tarjeta.",
      points: ["Más de un embudo, cada uno con sus etapas", "Etapas con el nombre y el color que elijas", "La misma lista en tablero o en tabla"],
      stages: { lead: "Nuevo lead", contact: "En contacto", proposal: "Propuesta enviada", won: "Ganado" },
      heat: { cold: "Fría", warm: "Tibia", hot: "Caliente" },
    },
    quote: {
      tag: "Presupuestos",
      title: "Un presupuesto, cuatro modelos de documento",
      text: "Arma los ítems una vez y elige cómo se presenta el documento. El cliente lo abre por el enlace, sin crear cuenta, y lo aprueba o lo rechaza ahí mismo.",
      points: ["Enlace público y PDF del mismo documento", "El estado cambia a Visto cuando el cliente lo abre", "Envío por WhatsApp con el mensaje listo"],
      models: {
        standard: { name: "Estándar", note: "El completo, con el banner del equipo" },
        essential: { name: "Esencial", note: "Sin banner, con los ítems por tipo" },
        compact: { name: "Compacto", note: "Un ítem por línea, para listas largas" },
        summary: { name: "Resumen arriba", note: "Total, pago y validez primero" },
      },
      statuses: { sent: "Enviado", viewed: "Visto", approved: "Aprobado" },
      sheet: {
        label: "Presupuesto",
        name: "Sitio institucional",
        groups: { services: "Servicios", products: "Productos" },
        items: { identity: "Identidad digital", site: "Sitio con portafolio", kit: "Kit de papelería" },
        total: "Total",
        payment: "Pago",
        paymentValue: "Pix, en 2 cuotas de R$ 6.400,00",
        validity: "Validez",
        validityValue: "15 días",
      },
    },
    contract: {
      tag: "Contratos",
      title: "Las dos partes firman, cada una en su enlace",
      text: "Vincula el contrato al presupuesto aprobado y el valor ya viene de él. Cada parte recibe su propio enlace, dibuja la firma, y el sistema registra la fecha y la hora.",
      points: ["Empieza con un modelo listo, un PDF o desde cero", "Línea de tiempo con envío, visualización y firma", "El contrato en PDF, con el registro de cada firma"],
      statuses: { waiting: "En espera", partial: "Parcial", signed: "Firmado" },
      paper: {
        name: "Contrato de prestación de servicios",
        origin: "Presupuesto de origen",
        client: "Contratante",
        issuer: "Contratada",
        stamps: ["Firmado a las 10:38", "Firmado a las 10:41"],
      },
    },
    orders: {
      tag: "Pedidos",
      title: "El presupuesto aprobado se convierte en pedido",
      text: "El pedido nace del presupuesto aprobado, con los mismos ítems y el mismo descuento, o directo en la pantalla. De ahí sigue por la entrega y la factura hasta el cobro.",
      points: ["Entrega y factura por partes, ítem por ítem", "El estado sale de lo ya entregado y facturado", "La misma lista en tabla o en embudo"],
      origin: "Presupuesto",
      stages: { open: "Abierto", production: "En producción", progress: "En curso", invoiced: "Facturado", done: "Completado" },
      meters: { delivered: "Entregado", invoiced: "Facturado" },
    },
  },
};
