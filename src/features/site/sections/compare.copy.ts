import type { SiteLocale } from "../locales";

/** As dez peças da comparação, na ordem do caminho de uma venda: cada ferramenta solta tem o módulo que a troca. */
export const compareItems = ["clients", "quote", "contract", "charge", "tasks", "inbox", "finance", "forms", "portfolio", "flows"] as const;

export type CompareItem = (typeof compareItems)[number];

type CompareRow = { task: string; loose: string; specular: string };

type CompareText = {
  title: string;
  text: string;
  before: { title: string; note: string; tools: Record<CompareItem, string> };
  after: { title: string; note: string; count: string; record: string; modules: Record<CompareItem, string> };
  table: { title: string; task: string; loose: string; specular: string; rows: CompareRow[] };
};

/**
 * O texto da seção "No lugar de dez ferramentas". As ferramentas de hoje são ditas pelo tipo, nunca pela marca, e
 * a coluna do Specular só afirma o que o sistema faz: o cadastro único do cliente, o orçamento por link com a
 * marca de visualizado, o contrato que nasce do orçamento aprovado, a cobrança que parte dele, a situação da
 * parcela derivada do vencimento e os avisos da automação (e-mail e sino). Nada de hora economizada: não há medida.
 */
export const compareCopy: Record<SiteLocale, CompareText> = {
  pt: {
    title: "No lugar de dez ferramentas",
    text: "Quem toca a operação com ferramentas soltas digita o mesmo cliente em cada uma delas. No Specular o cadastro é um só, e o orçamento, o contrato e a cobrança partem dele.",
    before: {
      title: "Hoje",
      note: "Uma ferramenta para cada coisa, e nenhuma sabe da outra.",
      tools: {
        clients: "Planilha de clientes",
        quote: "Editor de texto para o orçamento",
        contract: "Assinatura de contrato",
        charge: "Gerador de cobrança",
        tasks: "Quadro de tarefas",
        inbox: "Caixa de mensagens",
        finance: "Planilha do financeiro",
        forms: "Formulários",
        portfolio: "Pasta de portfólio",
        flows: "Automação",
      },
    },
    after: {
      title: "Com o Specular",
      note: "Tudo no mesmo lugar, com os mesmos dados.",
      count: "Dez em um",
      record: "O mesmo cadastro em todos os módulos",
      modules: {
        clients: "Clientes",
        quote: "Orçamentos",
        contract: "Contratos",
        charge: "Cobrança",
        tasks: "Tarefas",
        inbox: "Mensagens",
        finance: "Financeiro",
        forms: "Formulários",
        portfolio: "Portfólio",
        flows: "Automações",
      },
    },
    table: {
      title: "O mesmo trabalho, dos dois jeitos",
      task: "O que você faz",
      loose: "Com ferramentas soltas",
      specular: "Com o Specular",
      rows: [
        { task: "Digitar o cliente", loose: "Uma vez em cada ferramenta: na planilha, no orçamento, no contrato e na cobrança.", specular: "Uma vez só. O mesmo cadastro serve ao orçamento, ao contrato e à cobrança." },
        { task: "Mandar o orçamento", loose: "Montar no editor de texto, exportar o arquivo e anexar na mensagem.", specular: "Um link que o cliente abre no navegador e aprova ali mesmo. Você vê quando ele visualizou." },
        { task: "Fechar o contrato", loose: "Copiar os dados do orçamento para outro documento e levar para assinar em outro serviço.", specular: "O orçamento aprovado vira contrato e segue para a assinatura das duas partes." },
        { task: "Cobrar", loose: "Abrir outra ferramenta e digitar de novo o cliente, o valor e o vencimento.", specular: "A cobrança parte do orçamento aprovado e vai para o cliente por link, com as parcelas e a forma de pagamento." },
        { task: "Saber o que falta receber", loose: "Conferir o extrato e atualizar a planilha na mão.", specular: "O financeiro mostra o que está em aberto, e a parcela que passa do vencimento aparece como vencida sozinha." },
        { task: "Avisar a equipe", loose: "Lembrar de escrever para cada pessoa quando algo muda.", specular: "Uma automação avisa por e-mail ou no sino do sistema quando o orçamento é aprovado ou o pagamento chega." },
      ],
    },
  },
  en: {
    title: "In place of ten tools",
    text: "Running the business on separate tools means typing the same client into each of them. In Specular the client is entered once, and the quote, the contract and the invoice all start from it.",
    before: {
      title: "Today",
      note: "One tool for each job, and none of them knows about the others.",
      tools: {
        clients: "Client spreadsheet",
        quote: "Text editor for the quote",
        contract: "Contract signing",
        charge: "Invoice generator",
        tasks: "Task board",
        inbox: "Message inbox",
        finance: "Finance spreadsheet",
        forms: "Forms",
        portfolio: "Portfolio folder",
        flows: "Automation",
      },
    },
    after: {
      title: "With Specular",
      note: "Everything in one place, on the same data.",
      count: "Ten in one",
      record: "The same client record in every module",
      modules: {
        clients: "Clients",
        quote: "Quotes",
        contract: "Contracts",
        charge: "Billing",
        tasks: "Tasks",
        inbox: "Messages",
        finance: "Finance",
        forms: "Forms",
        portfolio: "Portfolio",
        flows: "Automations",
      },
    },
    table: {
      title: "The same work, both ways",
      task: "What you do",
      loose: "With separate tools",
      specular: "With Specular",
      rows: [
        { task: "Enter the client", loose: "Once in every tool: the spreadsheet, the quote, the contract and the invoice.", specular: "Just once. The same record serves the quote, the contract and the invoice." },
        { task: "Send the quote", loose: "Write it in a text editor, export the file and attach it to a message.", specular: "A link the client opens in the browser and approves right there. You see when they viewed it." },
        { task: "Close the contract", loose: "Copy the quote details into another document and take it to another service for signing.", specular: "The approved quote becomes a contract and goes out for both parties to sign." },
        { task: "Bill the client", loose: "Open another tool and type the client, the amount and the due date again.", specular: "The invoice starts from the approved quote and reaches the client by link, with the installments and the payment method." },
        { task: "Know what is still owed", loose: "Check the bank statement and update the spreadsheet by hand.", specular: "Finance shows what is open, and an installment past its due date shows up as overdue on its own." },
        { task: "Tell the team", loose: "Remember to write to each person whenever something changes.", specular: "An automation notifies by email or through the in-app bell when a quote is approved or a payment arrives." },
      ],
    },
  },
  es: {
    title: "En lugar de diez herramientas",
    text: "Quien lleva la operación con herramientas sueltas escribe el mismo cliente en cada una. En Specular el registro es uno solo, y el presupuesto, el contrato y el cobro parten de él.",
    before: {
      title: "Hoy",
      note: "Una herramienta para cada cosa, y ninguna sabe de la otra.",
      tools: {
        clients: "Hoja de cálculo de clientes",
        quote: "Editor de texto para el presupuesto",
        contract: "Firma de contratos",
        charge: "Generador de cobros",
        tasks: "Tablero de tareas",
        inbox: "Bandeja de mensajes",
        finance: "Hoja de cálculo de finanzas",
        forms: "Formularios",
        portfolio: "Carpeta de portafolio",
        flows: "Automatización",
      },
    },
    after: {
      title: "Con Specular",
      note: "Todo en el mismo lugar, con los mismos datos.",
      count: "Diez en uno",
      record: "El mismo registro en todos los módulos",
      modules: {
        clients: "Clientes",
        quote: "Presupuestos",
        contract: "Contratos",
        charge: "Cobros",
        tasks: "Tareas",
        inbox: "Mensajes",
        finance: "Finanzas",
        forms: "Formularios",
        portfolio: "Portafolio",
        flows: "Automatizaciones",
      },
    },
    table: {
      title: "El mismo trabajo, de las dos formas",
      task: "Lo que haces",
      loose: "Con herramientas sueltas",
      specular: "Con Specular",
      rows: [
        { task: "Escribir el cliente", loose: "Una vez en cada herramienta: en la hoja de cálculo, en el presupuesto, en el contrato y en el cobro.", specular: "Una sola vez. El mismo registro sirve al presupuesto, al contrato y al cobro." },
        { task: "Enviar el presupuesto", loose: "Armarlo en el editor de texto, exportar el archivo y adjuntarlo al mensaje.", specular: "Un enlace que el cliente abre en el navegador y aprueba ahí mismo. Tú ves cuándo lo abrió." },
        { task: "Cerrar el contrato", loose: "Copiar los datos del presupuesto a otro documento y llevarlo a firmar a otro servicio.", specular: "El presupuesto aprobado se convierte en contrato y sale a la firma de las dos partes." },
        { task: "Cobrar", loose: "Abrir otra herramienta y volver a escribir el cliente, el importe y el vencimiento.", specular: "El cobro parte del presupuesto aprobado y llega al cliente por enlace, con las cuotas y la forma de pago." },
        { task: "Saber lo que falta cobrar", loose: "Revisar el extracto y actualizar la hoja de cálculo a mano.", specular: "Finanzas muestra lo que está abierto, y la cuota que pasa del vencimiento aparece como vencida sola." },
        { task: "Avisar al equipo", loose: "Acordarse de escribir a cada persona cuando algo cambia.", specular: "Una automatización avisa por correo o en la campana del sistema cuando se aprueba el presupuesto o llega el pago." },
      ],
    },
  },
};
