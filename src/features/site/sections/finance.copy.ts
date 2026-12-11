import type { SiteLocale } from "../locales";

/** Os cinco cartões da composição, na ordem em que o dinheiro anda: o caixa, a cobrança, as parcelas, a nota e as despesas. */
export const financeCards = ["cash", "charge", "plan", "invoice", "bills"] as const;

export type FinanceCard = (typeof financeCards)[number];

/** Os quatro fatos curtos do pé da seção. */
export const financeFacts = ["receipt", "reminder", "history", "recurring"] as const;

export type FinanceFact = (typeof financeFacts)[number];

type Entry = { title: string; text: string };

type FinanceText = {
  title: string;
  text: string;
  cards: Record<FinanceCard, Entry>;
  facts: Record<FinanceFact, Entry>;
  /* O que as telas desenhadas trazem escrito. Os valores em dinheiro e os códigos não mudam com o idioma e moram no componente. */
  mocks: {
    cash: {
      balance: string;
      period: string;
      delta: string;
      legend: { income: string; expense: string; forecast: string };
      /* Sete rótulos do eixo: cinco datas, o dia de hoje e o fim da projeção. */
      axis: [string, string, string, string, string, string, string];
      entry: { title: string; detail: string };
      figures: { income: string; expense: string; due: string };
      moves: { title: string; rows: [Entry, Entry, Entry] };
    };
    charge: {
      link: string;
      access: string;
      issuer: string;
      title: string;
      step: string;
      method: string;
      key: string;
      statuses: { open: string; reported: string; paid: string };
      action: string;
      waiting: string;
      confirmed: string;
    };
    plan: {
      count: string;
      /* O que vai entre os dois valores e depois deles: "R$ 4.800,00 de R$ 7.200,00 recebidos". */
      received: [string, string];
      labels: [string, string, string];
      first: string;
      second: { open: string; paid: string };
      third: string;
      statuses: { open: string; paid: string };
    };
    invoice: {
      client: string;
      statuses: { pending: string; authorized: string };
      rows: { number: string; code: string; date: string; dateValue: string };
      total: string;
      receivable: string;
    };
    bills: {
      window: string;
      receivable: string;
      payable: string;
      rows: [BillRow, BillRow, BillRow];
    };
  };
};

type BillRow = { name: string; party: string; due: string };

/**
 * O texto da seção de cobrança e financeiro. Só afirma o que o sistema faz hoje, conferido em `features/finance` e
 * `features/sales`: o link público mostra o valor, as parcelas e como pagar, e o cliente avisa que pagou; quem
 * confirma o recebimento é a equipe, porque não há intermediador de pagamento ligado. O lembrete é o reenvio por
 * e-mail, feito à mão (o relógio das automações de vencimento ainda não dispara). A nota fiscal é registro e
 * conciliação: a emissão no órgão fiscal acontece fora do sistema. Divisão de comissões não entra, porque não há
 * tela nem regra para ela. Os valores das telas são de exemplo.
 */
export const financeCopy: Record<SiteLocale, FinanceText> = {
  pt: {
    title: "Da cobrança por link ao dinheiro no caixa",
    text: "Envie a cobrança por e-mail ou copie o link. O cliente abre sem criar conta, vê as parcelas e como pagar, e avisa quando pagou. Você confirma o recebimento e a entrada cai no fluxo de caixa na mesma hora.",
    cards: {
      cash: { title: "O caixa inteiro em uma tela", text: "Entradas, saídas, resultado e saldo, por período e por conta bancária. A projeção mostra como o caixa fica nos próximos 30 dias com o que vence a receber e a pagar." },
      charge: { title: "O cliente abre o link e resolve", text: "Sem conta e sem senha. A página mostra o valor, as parcelas e como pagar por Pix, boleto, transferência, cartão ou dinheiro. Um toque em Já paguei avisa a sua equipe por e-mail." },
      plan: { title: "Parcelas com vencimento próprio", text: "Divida a cobrança em até 24 parcelas. A que passa do vencimento aparece como vencida sozinha, e cada baixa vira uma entrada no caixa." },
      invoice: { title: "Nota fiscal ligada ao recebimento", text: "Registre a NFS-e ou a NF-e a partir do pedido ou avulsa. Ela nasce com o título a receber e as parcelas, e você concilia o número e a chave quando a nota é autorizada." },
      bills: { title: "Despesas e contas a pagar", text: "Lance as despesas por fornecedor, com parcelas e vencimento, ao lado do que há a receber. Transfira entre contas bancárias e exporte as movimentações em CSV." },
    },
    facts: {
      receipt: { title: "Recebimento por cliente", text: "Um pagamento quita várias parcelas, com baixa parcial, desconto e juros. O que sobra vira crédito do cliente." },
      reminder: { title: "Lembrete em um clique", text: "Reenvie a cobrança por e-mail e o cliente recebe o lembrete com o valor e o link." },
      history: { title: "Histórico de cada cobrança", text: "Envio, abertura do link, aviso de pagamento e baixa ficam registrados na linha do tempo." },
      recurring: { title: "Cobrança recorrente", text: "Mensal, trimestral ou anual. A próxima nasce quando a atual é paga." },
    },
    mocks: {
      cash: {
        balance: "Saldo",
        period: "Últimos 30 dias",
        delta: "12% acima do período anterior",
        legend: { income: "Entrou", expense: "Saiu", forecast: "Previsto" },
        axis: ["10/11", "16/11", "22/11", "28/11", "04/12", "Hoje", "30 dias"],
        entry: { title: "Entrada confirmada", detail: "Pix, COB-2026-0031" },
        figures: { income: "Entradas", expense: "Saídas", due: "A receber em 30 dias" },
        moves: {
          title: "Movimentações",
          rows: [
            { title: "Duarte Arquitetura", text: "Identidade visual, parcela 1 de 3" },
            { title: "Ateliê Tipos", text: "Licenças de design" },
            { title: "Clínica Vértice", text: "Site institucional, parcela única" },
          ],
        },
      },
      charge: {
        link: "Link do cliente",
        access: "Sem conta",
        issuer: "Estúdio Norte, cobrança",
        title: "Identidade visual",
        step: "Parcela 2 de 3",
        method: "Como pagar por Pix",
        key: "Chave",
        statuses: { open: "Em aberto", reported: "Aviso enviado", paid: "Paga" },
        action: "Já paguei",
        waiting: "A equipe confere e confirma",
        confirmed: "Pagamento confirmado",
      },
      plan: {
        count: "3 parcelas",
        received: ["de", "recebidos"],
        labels: ["Parcela 1 de 3", "Parcela 2 de 3", "Parcela 3 de 3"],
        first: "Paga em 10 de novembro",
        second: { open: "Vence em 5 dias", paid: "Paga hoje, por Pix" },
        third: "Vence em 15 de janeiro",
        statuses: { open: "Em aberto", paid: "Paga" },
      },
      invoice: {
        client: "Duarte Arquitetura",
        statuses: { pending: "Aguardando", authorized: "Autorizada" },
        rows: { number: "Número", code: "Código de verificação", date: "Autorizada em", dateValue: "10 de dezembro" },
        total: "Total",
        receivable: "Título a receber em 3 parcelas",
      },
      bills: {
        window: "Próximos 30 dias",
        receivable: "A receber",
        payable: "A pagar",
        rows: [
          { name: "Hospedagem do site", party: "Nuvem Sul", due: "Vence hoje" },
          { name: "Contabilidade", party: "Escritório Prado", due: "Vence em 3 dias" },
          { name: "Licenças de design", party: "Ateliê Tipos", due: "Paga" },
        ],
      },
    },
  },
  en: {
    title: "From the invoice link to money in your cash flow",
    text: "Send the invoice by email or copy the link. The client opens it without creating an account, sees the installments and how to pay, and lets you know once it is paid. You confirm the payment and the entry lands in your cash flow right away.",
    cards: {
      cash: { title: "Your whole cash flow on one screen", text: "Money in, money out, result and balance, by period and by bank account. The forecast shows where your cash will be in the next 30 days with what is due to come in and go out." },
      charge: { title: "The client opens the link and gets it done", text: "No account and no password. The page shows the amount, the installments and how to pay by Pix, boleto, bank transfer, card or cash. One tap on I have paid notifies your team by email." },
      plan: { title: "Installments with their own due dates", text: "Split an invoice into up to 24 installments. One that passes its due date shows up as overdue on its own, and each confirmed payment becomes an entry in your cash flow." },
      invoice: { title: "Tax invoices tied to what you receive", text: "Record the NFS-e or NF-e from a sales order or on its own. It is created with its receivable and installments, and you reconcile the number and the access key once the invoice is authorized." },
      bills: { title: "Expenses and bills to pay", text: "Record expenses by supplier, with installments and due dates, next to what you have to receive. Transfer between bank accounts and export the transactions as CSV." },
    },
    facts: {
      receipt: { title: "Payments by client", text: "One payment settles several installments, with partial settlement, discount and interest. What is left over becomes client credit." },
      reminder: { title: "A reminder in one click", text: "Resend the invoice by email and the client gets a reminder with the amount and the link." },
      history: { title: "A history for every invoice", text: "Sending, link opening, payment notice and settlement are all recorded on the timeline." },
      recurring: { title: "Recurring invoices", text: "Monthly, quarterly or yearly. The next one is created when the current one is paid." },
    },
    mocks: {
      cash: {
        balance: "Balance",
        period: "Last 30 days",
        delta: "12% above the previous period",
        legend: { income: "Money in", expense: "Money out", forecast: "Forecast" },
        axis: ["10/11", "16/11", "22/11", "28/11", "04/12", "Today", "30 days"],
        entry: { title: "Payment confirmed", detail: "Pix, COB-2026-0031" },
        figures: { income: "Money in", expense: "Money out", due: "Due in 30 days" },
        moves: {
          title: "Transactions",
          rows: [
            { title: "Duarte Arquitetura", text: "Visual identity, installment 1 of 3" },
            { title: "Ateliê Tipos", text: "Design licenses" },
            { title: "Clínica Vértice", text: "Institutional website, single installment" },
          ],
        },
      },
      charge: {
        link: "Client link",
        access: "No account",
        issuer: "Estúdio Norte, invoice",
        title: "Visual identity",
        step: "Installment 2 of 3",
        method: "How to pay by Pix",
        key: "Key",
        statuses: { open: "Open", reported: "Notice sent", paid: "Paid" },
        action: "I have paid",
        waiting: "The team checks and confirms",
        confirmed: "Payment confirmed",
      },
      plan: {
        count: "3 installments",
        received: ["of", "received"],
        labels: ["Installment 1 of 3", "Installment 2 of 3", "Installment 3 of 3"],
        first: "Paid on November 10",
        second: { open: "Due in 5 days", paid: "Paid today, by Pix" },
        third: "Due on January 15",
        statuses: { open: "Open", paid: "Paid" },
      },
      invoice: {
        client: "Duarte Arquitetura",
        statuses: { pending: "Pending", authorized: "Authorized" },
        rows: { number: "Number", code: "Verification code", date: "Authorized on", dateValue: "December 10" },
        total: "Total",
        receivable: "Receivable in 3 installments",
      },
      bills: {
        window: "Next 30 days",
        receivable: "To receive",
        payable: "To pay",
        rows: [
          { name: "Website hosting", party: "Nuvem Sul", due: "Due today" },
          { name: "Accounting", party: "Escritório Prado", due: "Due in 3 days" },
          { name: "Design licenses", party: "Ateliê Tipos", due: "Paid" },
        ],
      },
    },
  },
  es: {
    title: "Del enlace de cobro al dinero en caja",
    text: "Envía el cobro por correo o copia el enlace. El cliente lo abre sin crear una cuenta, ve las cuotas y cómo pagar, y avisa cuando pagó. Tú confirmas el pago y la entrada llega al flujo de caja en el mismo momento.",
    cards: {
      cash: { title: "Toda la caja en una pantalla", text: "Entradas, salidas, resultado y saldo, por período y por cuenta bancaria. La proyección muestra cómo queda la caja en los próximos 30 días con lo que vence por cobrar y por pagar." },
      charge: { title: "El cliente abre el enlace y lo resuelve", text: "Sin cuenta y sin contraseña. La página muestra el valor, las cuotas y cómo pagar por Pix, boleto, transferencia, tarjeta o efectivo. Un toque en Ya pagué avisa a tu equipo por correo." },
      plan: { title: "Cuotas con su propio vencimiento", text: "Divide el cobro en hasta 24 cuotas. La que pasa del vencimiento aparece como vencida sola, y cada pago confirmado se convierte en una entrada en la caja." },
      invoice: { title: "Nota fiscal ligada al cobro", text: "Registra la NFS-e o la NF-e desde el pedido o suelta. Nace con su cuenta por cobrar y las cuotas, y concilias el número y la clave cuando la nota es autorizada." },
      bills: { title: "Gastos y cuentas por pagar", text: "Registra los gastos por proveedor, con cuotas y vencimiento, al lado de lo que hay por cobrar. Transfiere entre cuentas bancarias y exporta los movimientos en CSV." },
    },
    facts: {
      receipt: { title: "Cobro por cliente", text: "Un pago liquida varias cuotas, con pago parcial, descuento e intereses. Lo que sobra queda como crédito del cliente." },
      reminder: { title: "Recordatorio en un clic", text: "Reenvía el cobro por correo y el cliente recibe el recordatorio con el valor y el enlace." },
      history: { title: "Historial de cada cobro", text: "El envío, la apertura del enlace, el aviso de pago y la confirmación quedan registrados en la línea de tiempo." },
      recurring: { title: "Cobro recurrente", text: "Mensual, trimestral o anual. El siguiente nace cuando el actual se paga." },
    },
    mocks: {
      cash: {
        balance: "Saldo",
        period: "Últimos 30 días",
        delta: "12% por encima del período anterior",
        legend: { income: "Entró", expense: "Salió", forecast: "Previsto" },
        axis: ["10/11", "16/11", "22/11", "28/11", "04/12", "Hoy", "30 días"],
        entry: { title: "Entrada confirmada", detail: "Pix, COB-2026-0031" },
        figures: { income: "Entradas", expense: "Salidas", due: "Por cobrar en 30 días" },
        moves: {
          title: "Movimientos",
          rows: [
            { title: "Duarte Arquitetura", text: "Identidad visual, cuota 1 de 3" },
            { title: "Ateliê Tipos", text: "Licencias de diseño" },
            { title: "Clínica Vértice", text: "Sitio institucional, cuota única" },
          ],
        },
      },
      charge: {
        link: "Enlace del cliente",
        access: "Sin cuenta",
        issuer: "Estúdio Norte, cobro",
        title: "Identidad visual",
        step: "Cuota 2 de 3",
        method: "Cómo pagar por Pix",
        key: "Clave",
        statuses: { open: "Abierto", reported: "Aviso enviado", paid: "Pagada" },
        action: "Ya pagué",
        waiting: "El equipo revisa y confirma",
        confirmed: "Pago confirmado",
      },
      plan: {
        count: "3 cuotas",
        received: ["de", "recibidos"],
        labels: ["Cuota 1 de 3", "Cuota 2 de 3", "Cuota 3 de 3"],
        first: "Pagada el 10 de noviembre",
        second: { open: "Vence en 5 días", paid: "Pagada hoy, por Pix" },
        third: "Vence el 15 de enero",
        statuses: { open: "Abierta", paid: "Pagada" },
      },
      invoice: {
        client: "Duarte Arquitetura",
        statuses: { pending: "En espera", authorized: "Autorizada" },
        rows: { number: "Número", code: "Código de verificación", date: "Autorizada el", dateValue: "10 de diciembre" },
        total: "Total",
        receivable: "Cuenta por cobrar en 3 cuotas",
      },
      bills: {
        window: "Próximos 30 días",
        receivable: "Por cobrar",
        payable: "Por pagar",
        rows: [
          { name: "Hospedaje del sitio", party: "Nuvem Sul", due: "Vence hoy" },
          { name: "Contabilidad", party: "Escritório Prado", due: "Vence en 3 días" },
          { name: "Licencias de diseño", party: "Ateliê Tipos", due: "Pagada" },
        ],
      },
    },
  },
};
