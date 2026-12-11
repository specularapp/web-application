import type { SiteLocale } from "../locales";

/**
 * O texto da seção de entrega do site público (projetos, tarefas, aprovações, acompanhamento e portfólio). O
 * português é o molde: os outros dois idiomas têm de ter exatamente estas chaves, e o tipo `DeliveryCopy` cobra
 * isso. Só está escrito o que o sistema faz hoje, conferido nas features `projects`, `tasks`, `approvals` e
 * `portfolio`. Nomes de pessoa e de empresa são os mesmos em todo idioma, como no resto do site.
 */
const pt = {
  title: "Da primeira tarefa ao portfólio",
  lead: "Cada projeto tem o seu quadro de tarefas, com etapas, prioridade, responsável e prazo. O cliente acompanha o andamento e aprova as entregas por link, sem criar conta, e os projetos que você escolher vão para o seu portfólio.",
  cards: {
    board: { title: "Um quadro por projeto", text: "As tarefas andam de etapa em etapa, e o projeto mostra para quem é, quem cuida e quando entrega." },
    tracking: { title: "O cliente acompanha por link", text: "Um endereço só do projeto mostra as etapas, as datas e o andamento. O link vale por 180 dias e pode ser renovado." },
    approval: { title: "Aprovação por link", text: "Envie o site ou as imagens. O cliente aprova, recusa ou deixa sugestões, e cada versão fica registrada." },
    portfolio: { title: "Seus projetos viram portfólio", text: "Escolha quais projetos aparecem. Cada um ganha a própria página, no seu endereço do Specular ou, nos planos pagos, no seu domínio." },
  },
  /* O que cada projeto e cada tarefa guardam, na ordem dos ícones da seção. */
  facts: [
    { title: "Etapas do seu jeito", text: "A equipe define as etapas, e cada projeto escolhe quais viram coluna." },
    { title: "Prioridade, responsável e prazo", text: "Cada cartão mostra quanto a tarefa pesa, quem cuida e quando vence." },
    { title: "Arquivos e conversa na tarefa", text: "Subtarefas, anexos e comentários ficam na ficha da tarefa." },
    { title: "Equipe e andamento", text: "O projeto reúne cliente, responsável, equipe, prazo de entrega e andamento." },
  ],
  plansLink: "Ver os planos",
  /* O que aparece escrito nas telas de demonstração. */
  mocks: {
    board: {
      due: "Entrega 20 dez.",
      stages: ["A fazer", "Em andamento", "Em revisão", "Concluída"],
      priorities: { low: "Baixa", normal: "Normal", high: "Alta", urgent: "Urgente" },
      moving: { title: "Layout da home", due: "12 dez." },
      tasks: [
        { title: "Textos da página Sobre", due: "16 dez." },
        { title: "Formulário de contato", due: "11 dez." },
        { title: "Identidade digital", due: "10 dez." },
        { title: "Briefing com o cliente", due: "5 dez." },
      ],
    },
    tracking: {
      client: "Entrega para Marina Duarte",
      status: "Ativo",
      forecast: "Previsão da entrega",
      date: "20 de dezembro de 2026",
      steps: ["Em andamento", "Em revisão", "Aprovação", "Publicação", "Concluída"],
      progress: "Andamento",
    },
    approval: {
      title: "Layout da home",
      version: "Versão 2, 9 de dezembro",
      waiting: "Aguardando",
      approved: "Aprovado",
      pending: "Aguardando a resposta de Marina Duarte",
      log: "Marina Duarte aprovou a versão 2",
    },
    portfolio: {
      domain: "seudominio.com.br",
      headline: "Sites e identidade visual",
      works: [
        { name: "Duarte Arquitetura", kind: "Site institucional" },
        { name: "Padaria Aurora", kind: "Cardápio digital" },
      ],
      shown: "No portfólio",
    },
  },
};

export type DeliveryCopy = typeof pt;

const en: DeliveryCopy = {
  title: "From the first task to the portfolio",
  lead: "Every project has its own task board, with stages, priority, owner and due date. The client follows the progress and approves deliveries through a link, without creating an account, and the projects you choose go to your portfolio.",
  cards: {
    board: { title: "One board per project", text: "Tasks move from stage to stage, and the project shows who it is for, who owns it and when it ships." },
    tracking: { title: "The client follows by link", text: "An address for that project alone shows the stages, the dates and the progress. The link lasts 180 days and can be renewed." },
    approval: { title: "Approval by link", text: "Send the site or the images. The client approves, rejects or leaves suggestions, and every version stays on record." },
    portfolio: { title: "Your projects become a portfolio", text: "Choose which projects appear. Each one gets its own page, at your Specular address or, on paid plans, on your own domain." },
  },
  facts: [
    { title: "Stages your way", text: "The team defines the stages, and each project picks which ones become columns." },
    { title: "Priority, owner and due date", text: "Every card shows how much the task weighs, who owns it and when it is due." },
    { title: "Files and conversation in the task", text: "Subtasks, attachments and comments live in the task itself." },
    { title: "Team and progress", text: "The project brings together client, owner, team, delivery date and progress." },
  ],
  plansLink: "See the plans",
  mocks: {
    board: {
      due: "Due Dec 20",
      stages: ["To do", "In progress", "In review", "Done"],
      priorities: { low: "Low", normal: "Normal", high: "High", urgent: "Urgent" },
      moving: { title: "Home page layout", due: "Dec 12" },
      tasks: [
        { title: "About page copy", due: "Dec 16" },
        { title: "Contact form", due: "Dec 11" },
        { title: "Digital identity", due: "Dec 10" },
        { title: "Client briefing", due: "Dec 5" },
      ],
    },
    tracking: {
      client: "Delivery for Marina Duarte",
      status: "Active",
      forecast: "Expected delivery",
      date: "December 20, 2026",
      steps: ["In progress", "In review", "Approval", "Launch", "Done"],
      progress: "Progress",
    },
    approval: {
      title: "Home page layout",
      version: "Version 2, December 9",
      waiting: "Waiting",
      approved: "Approved",
      pending: "Waiting for a reply from Marina Duarte",
      log: "Marina Duarte approved version 2",
    },
    portfolio: {
      domain: "yourdomain.com",
      headline: "Websites and visual identity",
      works: [
        { name: "Duarte Arquitetura", kind: "Company website" },
        { name: "Padaria Aurora", kind: "Digital menu" },
      ],
      shown: "In the portfolio",
    },
  },
};

const es: DeliveryCopy = {
  title: "De la primera tarea al portafolio",
  lead: "Cada proyecto tiene su tablero de tareas, con etapas, prioridad, responsable y plazo. El cliente sigue el avance y aprueba las entregas por enlace, sin crear cuenta, y los proyectos que elijas van a tu portafolio.",
  cards: {
    board: { title: "Un tablero por proyecto", text: "Las tareas avanzan de etapa en etapa, y el proyecto muestra para quién es, quién lo lleva y cuándo se entrega." },
    tracking: { title: "El cliente lo sigue por enlace", text: "Una dirección solo del proyecto muestra las etapas, las fechas y el avance. El enlace dura 180 días y se puede renovar." },
    approval: { title: "Aprobación por enlace", text: "Envía el sitio o las imágenes. El cliente aprueba, rechaza o deja sugerencias, y cada versión queda registrada." },
    portfolio: { title: "Tus proyectos se vuelven portafolio", text: "Elige qué proyectos aparecen. Cada uno tiene su propia página, en tu dirección de Specular o, en los planes de pago, en tu dominio." },
  },
  facts: [
    { title: "Etapas a tu manera", text: "El equipo define las etapas, y cada proyecto elige cuáles se vuelven columna." },
    { title: "Prioridad, responsable y plazo", text: "Cada tarjeta muestra cuánto pesa la tarea, quién la lleva y cuándo vence." },
    { title: "Archivos y conversación en la tarea", text: "Subtareas, adjuntos y comentarios quedan en la ficha de la tarea." },
    { title: "Equipo y avance", text: "El proyecto reúne cliente, responsable, equipo, fecha de entrega y avance." },
  ],
  plansLink: "Ver los planes",
  mocks: {
    board: {
      due: "Entrega 20 dic.",
      stages: ["Por hacer", "En curso", "En revisión", "Concluida"],
      priorities: { low: "Baja", normal: "Normal", high: "Alta", urgent: "Urgente" },
      moving: { title: "Diseño de la home", due: "12 dic." },
      tasks: [
        { title: "Textos de la página Nosotros", due: "16 dic." },
        { title: "Formulario de contacto", due: "11 dic." },
        { title: "Identidad digital", due: "10 dic." },
        { title: "Briefing con el cliente", due: "5 dic." },
      ],
    },
    tracking: {
      client: "Entrega para Marina Duarte",
      status: "Activo",
      forecast: "Entrega prevista",
      date: "20 de diciembre de 2026",
      steps: ["En curso", "En revisión", "Aprobación", "Publicación", "Concluida"],
      progress: "Avance",
    },
    approval: {
      title: "Diseño de la home",
      version: "Versión 2, 9 de diciembre",
      waiting: "En espera",
      approved: "Aprobado",
      pending: "Esperando la respuesta de Marina Duarte",
      log: "Marina Duarte aprobó la versión 2",
    },
    portfolio: {
      domain: "tudominio.com",
      headline: "Sitios e identidad visual",
      works: [
        { name: "Duarte Arquitetura", kind: "Sitio institucional" },
        { name: "Padaria Aurora", kind: "Menú digital" },
      ],
      shown: "En el portafolio",
    },
  },
};

export const deliveryCopy: Record<SiteLocale, DeliveryCopy> = { pt, en, es };
