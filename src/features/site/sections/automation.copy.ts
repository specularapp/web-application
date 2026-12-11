import type { SiteLocale } from "../locales";

/**
 * O texto da seção de automação, IA e integrações, nos três idiomas do site. Tudo o que está escrito foi conferido
 * no código em 2026-12-10, e a seção fala só do que roda hoje:
 *
 * - **Gatilhos**: entram só os que alguém de fato dispara (`dispatchAutomationEvent` no envio e na assinatura do
 *   contrato e no pagamento recebido, o endereço de webhook da automação e o teste manual). Cliente cadastrado,
 *   orçamento aprovado, cobrança vencendo, agendamento e os eventos marcados `soon` existem no catálogo do editor,
 *   mas nada os dispara ainda, então ficaram de fora. "Esperar" ficou de fora pelo mesmo motivo: a retomada depende
 *   do relógio, que `structure.md` lista como não ligado.
 * - **IA**: o SpeculAI responde com os dados da conta nas sete fontes de `features/ai/scope.ts` e devolve as fontes
 *   lidas. Ele ainda não age na conta (`ai-action-cards.tsx` diz isso), então o texto não promete ação.
 * - **API e webhooks**: escopos, validade, limite por minuto e lista de IPs estão em `features/integrations`; os
 *   eventos são os de `webhookEvents`, e a resposta do exemplo tem a forma de `ClientsListPage` (`items` e `total`).
 *
 * Os nomes de evento, o caminho da API e a variável da chave são identificadores e não se traduzem.
 */
type FlowNodeText = { name: string; summary: string };

/** Um passo que roda na execução do exemplo: além do nome e do resumo, a linha que ele deixa no registro. */
type RunNodeText = FlowNodeText & { log: string };

export type AutomationText = {
  title: string;
  lead: string;
  editor: {
    crumb: string;
    name: string;
    tabs: [string, string];
    active: string;
    test: string;
    testing: string;
    item: string;
    yes: string;
    no: string;
    logs: string;
    /** "Feito em {time}", como o painel de registros escreve cada passo. */
    done: string;
    total: string;
    nodes: Record<"trigger" | "email" | "condition" | "task" | "whatsapp", RunNodeText> & { team: FlowNodeText };
  };
  steps: {
    title: string;
    text: string;
    triggers: { label: string; items: Record<"contractSent" | "contractSigned" | "paymentReceived" | "webhook" | "manual", string> };
    logic: { label: string; items: Record<"condition" | "filter" | "setFields" | "dateTime", string> };
    actions: { label: string; items: Record<"sendEmail" | "notifyTeam" | "createTask" | "appNotification" | "whatsapp" | "httpRequest" | "callWebhook", string> };
  };
  ai: {
    title: string;
    text: string;
    question: string;
    reading: string;
    answer: string;
    sources: [string, string];
    scope: string;
    placeholder: string;
  };
  api: {
    title: string;
    text: string;
    events: string;
    request: string;
    response: string;
  };
};

export const automationCopy: Record<SiteLocale, AutomationText> = {
  pt: {
    title: "Desenhe o fluxo e deixe o Specular executar",
    lead: "No editor de fluxos, um gatilho dá início, a lógica decide o caminho e as ações fazem o trabalho. Teste antes de ativar e acompanhe cada execução passo a passo.",
    editor: {
      crumb: "Automação",
      name: "Contrato assinado",
      tabs: ["Editor", "Execuções"],
      active: "Ativa",
      test: "Testar fluxo",
      testing: "Testando",
      item: "1 item",
      yes: "Sim",
      no: "Não",
      logs: "Registros",
      done: "Feito em {time}",
      total: "Sucesso em 1,2s",
      nodes: {
        trigger: { name: "Contrato assinado", summary: "Ao assinar um contrato", log: "Evento com cliente, contrato e orçamento" },
        email: { name: "Enviar e-mail", summary: "Para o cliente", log: "\"Contrato assinado, próximos passos\" enviado ao cliente" },
        condition: { name: "Condição", summary: "Orçamento maior que R$ 5.000", log: "Orçamento maior que R$ 5.000: sim" },
        task: { name: "Criar tarefa", summary: "Reunião de início, em 2 dias", log: "Tarefa criada: \"Reunião de início\"" },
        whatsapp: { name: "Enviar no WhatsApp", summary: "Para o cliente", log: "Mensagem enviada ao cliente" },
        team: { name: "Avisar a equipe", summary: "Contrato novo assinado" },
      },
    },
    steps: {
      title: "Gatilhos, lógica e ações",
      text: "Cada passo é um bloco pronto. Os textos aceitam variáveis do evento, como o nome do cliente e o link do contrato, e a condição separa o caminho do Sim do caminho do Não.",
      triggers: {
        label: "Gatilhos",
        items: { contractSent: "Contrato enviado", contractSigned: "Contrato assinado", paymentReceived: "Pagamento recebido", webhook: "Webhook recebido", manual: "Disparo manual" },
      },
      logic: {
        label: "Lógica e dados",
        items: { condition: "Condição", filter: "Filtro", setFields: "Editar campos", dateTime: "Data e hora" },
      },
      actions: {
        label: "Ações",
        items: { sendEmail: "Enviar e-mail", notifyTeam: "Avisar a equipe", createTask: "Criar tarefa", appNotification: "Aviso no sistema", whatsapp: "Enviar no WhatsApp", httpRequest: "Requisição HTTP", callWebhook: "Chamar webhook" },
      },
    },
    ai: {
      title: "SpeculAI, o assistente da sua conta",
      text: "Pergunte e ele responde com o que está no funil, nos orçamentos, nos contratos, nos clientes, nos projetos, nas tarefas e no financeiro. Você escolhe o que ele pode ler, e cada resposta mostra de onde saiu.",
      question: "Quais contratos ainda esperam assinatura?",
      reading: "Lendo contratos, clientes",
      answer: "Dois contratos aguardam assinatura: o da Duarte Arquitetura, enviado há três dias, e o da Padaria Aurora, enviado ontem.",
      sources: ["Contratos", "Clientes"],
      scope: "2 fontes",
      placeholder: "Pergunte ao SpeculAI",
    },
    api: {
      title: "API e webhooks",
      text: "Cada equipe cria as próprias chaves, com permissões por recurso, validade, limite de chamadas por minuto e lista de IPs. Os webhooks avisam os seus sistemas quando algo acontece, com assinatura para conferir a origem.",
      events: "Eventos que os webhooks entregam",
      request: "Requisição",
      response: "Resposta",
    },
  },
  en: {
    title: "Draw the flow and let Specular run it",
    lead: "In the flow editor, a trigger starts things, logic picks the path and actions do the work. Test before you turn it on and follow every run step by step.",
    editor: {
      crumb: "Automation",
      name: "Contract signed",
      tabs: ["Editor", "Runs"],
      active: "Active",
      test: "Test flow",
      testing: "Testing",
      item: "1 item",
      yes: "Yes",
      no: "No",
      logs: "Logs",
      done: "Done in {time}",
      total: "Success in 1.2s",
      nodes: {
        trigger: { name: "Contract signed", summary: "When a contract is signed", log: "Event with client, contract and quote" },
        email: { name: "Send email", summary: "To the client", log: "\"Contract signed, next steps\" sent to the client" },
        condition: { name: "Condition", summary: "Quote above R$ 5,000", log: "Quote above R$ 5,000: yes" },
        task: { name: "Create task", summary: "Kickoff meeting, in 2 days", log: "Task created: \"Kickoff meeting\"" },
        whatsapp: { name: "Send on WhatsApp", summary: "To the client", log: "Message sent to the client" },
        team: { name: "Notify the team", summary: "New contract signed" },
      },
    },
    steps: {
      title: "Triggers, logic and actions",
      text: "Every step is a ready-made block. Text fields take variables from the event, such as the client's name and the contract link, and the condition splits the Yes path from the No path.",
      triggers: {
        label: "Triggers",
        items: { contractSent: "Contract sent", contractSigned: "Contract signed", paymentReceived: "Payment received", webhook: "Webhook received", manual: "Manual run" },
      },
      logic: {
        label: "Logic and data",
        items: { condition: "Condition", filter: "Filter", setFields: "Edit fields", dateTime: "Date and time" },
      },
      actions: {
        label: "Actions",
        items: { sendEmail: "Send email", notifyTeam: "Notify the team", createTask: "Create task", appNotification: "In-app notice", whatsapp: "Send on WhatsApp", httpRequest: "HTTP request", callWebhook: "Call webhook" },
      },
    },
    ai: {
      title: "SpeculAI, the assistant for your account",
      text: "Ask and it answers with what is in your pipeline, quotes, contracts, clients, projects, tasks and finances. You choose what it can read, and every answer shows where it came from.",
      question: "Which contracts are still waiting for a signature?",
      reading: "Reading contracts, clients",
      answer: "Two contracts are waiting for a signature: Duarte Arquitetura, sent three days ago, and Padaria Aurora, sent yesterday.",
      sources: ["Contracts", "Clients"],
      scope: "2 sources",
      placeholder: "Ask SpeculAI",
    },
    api: {
      title: "API and webhooks",
      text: "Each team creates its own keys, with permissions per resource, an expiry date, a per-minute call limit and an IP allowlist. Webhooks tell your systems when something happens, signed so you can check where it came from.",
      events: "Events the webhooks deliver",
      request: "Request",
      response: "Response",
    },
  },
  es: {
    title: "Dibuja el flujo y deja que Specular lo ejecute",
    lead: "En el editor de flujos, un disparador da inicio, la lógica decide el camino y las acciones hacen el trabajo. Prueba antes de activar y sigue cada ejecución paso a paso.",
    editor: {
      crumb: "Automatización",
      name: "Contrato firmado",
      tabs: ["Editor", "Ejecuciones"],
      active: "Activa",
      test: "Probar flujo",
      testing: "Probando",
      item: "1 elemento",
      yes: "Sí",
      no: "No",
      logs: "Registros",
      done: "Hecho en {time}",
      total: "Éxito en 1,2s",
      nodes: {
        trigger: { name: "Contrato firmado", summary: "Al firmar un contrato", log: "Evento con cliente, contrato y presupuesto" },
        email: { name: "Enviar correo", summary: "Para el cliente", log: "\"Contrato firmado, próximos pasos\" enviado al cliente" },
        condition: { name: "Condición", summary: "Presupuesto mayor que R$ 5.000", log: "Presupuesto mayor que R$ 5.000: sí" },
        task: { name: "Crear tarea", summary: "Reunión de inicio, en 2 días", log: "Tarea creada: \"Reunión de inicio\"" },
        whatsapp: { name: "Enviar por WhatsApp", summary: "Para el cliente", log: "Mensaje enviado al cliente" },
        team: { name: "Avisar al equipo", summary: "Contrato nuevo firmado" },
      },
    },
    steps: {
      title: "Disparadores, lógica y acciones",
      text: "Cada paso es un bloque listo. Los textos aceptan variables del evento, como el nombre del cliente y el enlace del contrato, y la condición separa el camino del Sí del camino del No.",
      triggers: {
        label: "Disparadores",
        items: { contractSent: "Contrato enviado", contractSigned: "Contrato firmado", paymentReceived: "Pago recibido", webhook: "Webhook recibido", manual: "Disparo manual" },
      },
      logic: {
        label: "Lógica y datos",
        items: { condition: "Condición", filter: "Filtro", setFields: "Editar campos", dateTime: "Fecha y hora" },
      },
      actions: {
        label: "Acciones",
        items: { sendEmail: "Enviar correo", notifyTeam: "Avisar al equipo", createTask: "Crear tarea", appNotification: "Aviso en el sistema", whatsapp: "Enviar por WhatsApp", httpRequest: "Solicitud HTTP", callWebhook: "Llamar webhook" },
      },
    },
    ai: {
      title: "SpeculAI, el asistente de tu cuenta",
      text: "Pregunta y responde con lo que hay en el embudo, los presupuestos, los contratos, los clientes, los proyectos, las tareas y las finanzas. Tú eliges lo que puede leer, y cada respuesta muestra de dónde salió.",
      question: "¿Qué contratos siguen esperando firma?",
      reading: "Leyendo contratos, clientes",
      answer: "Dos contratos esperan firma: el de Duarte Arquitetura, enviado hace tres días, y el de Padaria Aurora, enviado ayer.",
      sources: ["Contratos", "Clientes"],
      scope: "2 fuentes",
      placeholder: "Pregunta a SpeculAI",
    },
    api: {
      title: "API y webhooks",
      text: "Cada equipo crea sus propias claves, con permisos por recurso, vencimiento, límite de llamadas por minuto y lista de IP. Los webhooks avisan a tus sistemas cuando algo ocurre, con firma para comprobar el origen.",
      events: "Eventos que entregan los webhooks",
      request: "Solicitud",
      response: "Respuesta",
    },
  },
};
