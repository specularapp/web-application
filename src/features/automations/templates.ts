import { nodeCatalog } from "./catalog";
import type { AutomationEdge, AutomationNode, AutomationStatus, NodeConfig, NodeKind } from "./summary";

/**
 * As automações padrão da casa (2026-09-15, a pedido: "enviar mensagem para um usuário no e-mail, cobrança
 * recorrente no e-mail por determinados dias etc."): cada uma é um fluxo pronto, com o texto dos e-mails já
 * escrito com as variáveis do evento. Elas nascem instaladas na conta, algumas ativas, e também são a
 * galeria de "Nova automação", para a pessoa duplicar e mexer. Um modelo novo entra aqui e vale nos dois
 * lugares.
 */

/** Os módulos da galeria, na ordem em que aparecem em "Nova automação". */
export const templateModules = ["Clientes", "Funil de vendas", "Orçamentos", "Contratos", "Cobranças", "Financeiro", "Projetos", "Tarefas", "Satisfação", "Formulários e aprovações", "Integrações", "Equipe"] as const;

export type TemplateModule = (typeof templateModules)[number];

export type AutomationTemplate = {
  id: string;
  /** O módulo da Specular de onde o fluxo parte, para a galeria agrupar. */
  module: TemplateModule;
  name: string;
  description: string;
  /** Como nasce instalada: as de cobrança e contrato ativas, o resumo semanal como rascunho. */
  status: AutomationStatus;
  nodes: AutomationNode[];
  edges: AutomationEdge[];
};

/* A grade do quadro: uma coluna a cada 400 e uma linha a cada 320, para os cards (que trazem os campos dentro)
   abrirem arrumados e os ramos da condição não se cobrirem. */
const COLUMN = 400;
const ROW = 320;

const node = (id: string, kind: NodeKind, column: number, row: number, config: NodeConfig = {}): AutomationNode => ({
  id,
  kind,
  x: column * COLUMN,
  y: row * ROW,
  config: { ...nodeCatalog[kind].defaults, ...config },
});

const edge = (from: string, to: string, branch: "yes" | "no" | null = null): AutomationEdge => ({ id: `${from}-${to}${branch ? `-${branch}` : ""}`, from, to, branch });

const email = (subject: string, body: string[], to: "client" | "team" = "client"): NodeConfig => ({ to, email: "", subject, body: body.join("\n") });

export const automationTemplates: AutomationTemplate[] = [
  {
    id: "welcome",
    module: "Clientes",
    name: "Boas-vindas ao cliente",
    description: "Um e-mail de boas-vindas assim que o cliente entra na base, dizendo como o trabalho vai andar.",
    status: "active",
    nodes: [
      node("trigger", "trigger.client_created", 0, 0),
      node("email", "action.send_email", 1, 0, email("Bem-vindo à {{equipe.nome}}, {{cliente.primeiro_nome}}", ["Olá, {{cliente.primeiro_nome}}. É um prazer ter a {{cliente.empresa}} com a gente.", "A partir de agora tudo o que for do nosso trabalho juntos, orçamentos, contratos e cobranças, chega por aqui, com link para você acompanhar.", "Qualquer dúvida, é só responder este e-mail."])),
    ],
    edges: [edge("trigger", "email")],
  },
  {
    id: "invoice-reminder",
    module: "Cobranças",
    name: "Lembrete de cobrança",
    description: "Três dias antes do vencimento, o cliente recebe o lembrete com o valor e o link de pagamento.",
    status: "active",
    nodes: [
      node("trigger", "trigger.invoice_due", 0, 0, { days: 3 }),
      node("email", "action.send_email", 1, 0, email("Sua cobrança {{cobranca.numero}} vence em {{cobranca.vencimento}}", ["Olá, {{cliente.primeiro_nome}}. A cobrança {{cobranca.numero}}, de {{cobranca.valor}}, vence em {{cobranca.vencimento}}.", "Para pagar, use o link abaixo. Se já pagou, pode ignorar este lembrete.", "{{cobranca.link}}"])),
    ],
    edges: [edge("trigger", "email")],
  },
  {
    id: "invoice-overdue",
    module: "Cobranças",
    name: "Cobrança em atraso",
    description: "Um dia depois do vencimento avisa o cliente; cinco dias depois, se seguir em aberto, avisa de novo e chama a equipe.",
    status: "active",
    nodes: [
      node("trigger", "trigger.invoice_overdue", 0, 0, { days: 1 }),
      node("first", "action.send_email", 1, 0, email("Cobrança {{cobranca.numero}} em atraso", ["Olá, {{cliente.primeiro_nome}}. A cobrança {{cobranca.numero}}, de {{cobranca.valor}}, venceu em {{cobranca.vencimento}} e ainda não identificamos o pagamento.", "Você pode pagar pelo link abaixo. Se o pagamento já foi feito, desconsidere esta mensagem.", "{{cobranca.link}}"])),
      node("wait", "logic.wait", 2, 0, { amount: 5, unit: "days" }),
      node("check", "logic.condition", 3, 0, { field: "cobranca.situacao", operator: "not_equals", value: "paga" }),
      node("second", "action.send_email", 4, -0.5, email("Segundo aviso: cobrança {{cobranca.numero}} segue em aberto", ["Olá, {{cliente.primeiro_nome}}. A cobrança {{cobranca.numero}}, de {{cobranca.valor}}, segue em aberto desde {{cobranca.vencimento}}.", "Pedimos a regularização pelo link abaixo. Se houver algum problema com o pagamento, responda este e-mail para a gente resolver juntos.", "{{cobranca.link}}"])),
      node("team", "action.notify_team", 5, -0.5, { message: "A cobrança {{cobranca.numero}} de {{cliente.nome}} ({{cobranca.valor}}) segue em atraso depois de dois avisos. Vale um contato direto." }),
    ],
    edges: [edge("trigger", "first"), edge("first", "wait"), edge("wait", "check"), edge("check", "second", "yes"), edge("second", "team")],
  },
  {
    id: "contract-reminder",
    module: "Contratos",
    name: "Contrato aguardando assinatura",
    description: "Três dias depois do envio, se o contrato ainda não foi assinado, o cliente recebe um lembrete com o link.",
    status: "active",
    nodes: [
      node("trigger", "trigger.contract_sent", 0, 0),
      node("wait", "logic.wait", 1, 0, { amount: 3, unit: "days" }),
      node("check", "logic.condition", 2, 0, { field: "contrato.situacao", operator: "not_equals", value: "assinado" }),
      node("email", "action.send_email", 3, -0.5, email("Lembrete: o contrato {{contrato.numero}} aguarda sua assinatura", ["Olá, {{cliente.primeiro_nome}}. O contrato {{contrato.titulo}} ainda aguarda a sua assinatura.", "Abra pelo link abaixo, leia com calma e assine ao final da página. Leva menos de um minuto.", "{{contrato.link}}"])),
    ],
    edges: [edge("trigger", "wait"), edge("wait", "check"), edge("check", "email", "yes")],
  },
  {
    id: "contract-signed",
    module: "Contratos",
    name: "Contrato assinado",
    description: "Assim que todas as partes assinam, o cliente recebe o agradecimento e a equipe fica sabendo.",
    status: "active",
    nodes: [
      node("trigger", "trigger.contract_signed", 0, 0),
      node("email", "action.send_email", 1, -0.5, email("Contrato {{contrato.numero}} assinado. Vamos começar", ["Olá, {{cliente.primeiro_nome}}. O contrato {{contrato.titulo}} foi assinado por todas as partes.", "A cópia assinada fica disponível no link abaixo. A partir de agora começamos o trabalho pelo que está no escopo.", "{{contrato.link}}"])),
      node("team", "action.notify_team", 1, 0.5, { message: "{{cliente.nome}} assinou o contrato {{contrato.titulo}} ({{contrato.numero}}). Hora de abrir o projeto." }),
    ],
    edges: [edge("trigger", "email"), edge("trigger", "team")],
  },
  {
    id: "quote-approved",
    module: "Orçamentos",
    name: "Orçamento aprovado",
    description: "Quando o cliente aprova um orçamento, a equipe é avisada e o cliente recebe os próximos passos.",
    status: "active",
    nodes: [
      node("trigger", "trigger.quote_approved", 0, 0),
      node("team", "action.notify_team", 1, -0.5, { message: "{{cliente.nome}} aprovou o orçamento {{orcamento.numero}} ({{orcamento.valor}}). Gere o contrato." }),
      node("email", "action.send_email", 1, 0.5, email("Orçamento {{orcamento.numero}} aprovado. Próximos passos", ["Olá, {{cliente.primeiro_nome}}. Recebemos a aprovação do orçamento {{orcamento.numero}}, no valor de {{orcamento.valor}}.", "Em seguida enviamos o contrato para assinatura e, com ele assinado, começamos o trabalho."])),
    ],
    edges: [edge("trigger", "team"), edge("trigger", "email")],
  },
  {
    id: "payment-receipt",
    module: "Cobranças",
    name: "Recibo de pagamento",
    description: "Ao receber um pagamento, o cliente ganha o recibo por e-mail na hora.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.payment_received", 0, 0),
      node("email", "action.send_email", 1, 0, email("Recebemos seu pagamento da cobrança {{cobranca.numero}}", ["Olá, {{cliente.primeiro_nome}}. Confirmamos o pagamento de {{cobranca.valor}} referente à cobrança {{cobranca.numero}}.", "Obrigado pela confiança. Este e-mail vale como recibo."])),
    ],
    edges: [edge("trigger", "email")],
  },
  {
    id: "weekly-summary",
    module: "Equipe",
    name: "Resumo semanal para a equipe",
    description: "Toda segunda às 8h a equipe recebe um lembrete para revisar cobranças e contratos em aberto.",
    status: "draft",
    nodes: [
      node("trigger", "trigger.schedule", 0, 0, { every: "week", weekday: "1", time: "08:00" }),
      node("team", "action.notify_team", 1, 0, { message: "Começo de semana: revise as cobranças em aberto, os contratos aguardando assinatura e os orçamentos sem resposta." }),
    ],
    edges: [edge("trigger", "team")],
  },

  /* Os fluxos de exemplo dos outros módulos (2026-12-06, a pedido: "diversos fluxos de automação que acontecem dentro
     do Specular, para quase todos os módulos, apenas mock a princípio"). Os gatilhos deles ainda não disparam
     sozinhos (ver `soon` no catálogo): nascem pausados, prontos para testar e ajustar. */
  {
    id: "lead-first-contact",
    module: "Funil de vendas",
    name: "Primeiro contato com a oportunidade",
    description: "Oportunidade nova no funil vira tarefa de ligar no mesmo dia, e o dono da conta é avisado no sino.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.lead_created", 0, 0),
      node("task", "action.create_task", 1, 0, { title: "Primeiro contato: {{oportunidade.titulo}}", notes: "Ligar para {{cliente.nome}} ({{cliente.email}}) e entender o que precisa.", dueInDays: 0, priority: "high" }),
      node("bell", "action.app_notification", 2, 0, { audience: "admins", title: "Nova oportunidade: {{oportunidade.titulo}}", message: "{{cliente.nome}} entrou no funil. A tarefa de primeiro contato já foi criada." }),
    ],
    edges: [edge("trigger", "task"), edge("task", "bell")],
  },
  {
    id: "deal-stuck-proposal",
    module: "Funil de vendas",
    name: "Proposta parada no funil",
    description: "Cinco dias depois de entrar em Proposta, se a oportunidade não andou, cria o follow-up para a equipe.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.deal_stage_changed", 0, 0, { stage: "Proposta" }),
      node("wait", "logic.wait", 1, 0, { amount: 5, unit: "days" }),
      node("check", "logic.condition", 2, 0, { field: "oportunidade.etapa", operator: "equals", value: "Proposta" }),
      node("task", "action.create_task", 3, -0.5, { title: "Follow-up da proposta: {{oportunidade.titulo}}", notes: "A proposta de {{oportunidade.valor}} está parada há cinco dias. Vale um contato com {{cliente.primeiro_nome}}.", dueInDays: 0, priority: "normal" }),
    ],
    edges: [edge("trigger", "wait"), edge("wait", "check"), edge("check", "task", "yes")],
  },
  {
    id: "deal-won",
    module: "Funil de vendas",
    name: "Negócio ganho",
    description: "Ao ganhar a oportunidade, o cliente recebe o agradecimento e a equipe é chamada para começar.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.deal_won", 0, 0),
      node("email", "action.send_email", 1, 0, email("Que bom começar com você, {{cliente.primeiro_nome}}", ["Olá, {{cliente.primeiro_nome}}. Obrigado pela confiança na {{equipe.nome}}.", "Nos próximos dias você recebe o contrato e o cronograma de {{oportunidade.titulo}}.", "Qualquer dúvida, é só responder este e-mail."])),
      node("team", "action.notify_team", 2, 0, { message: "Negócio ganho: {{oportunidade.titulo}} ({{oportunidade.valor}}) com {{cliente.nome}}. Hora de preparar o contrato." }),
    ],
    edges: [edge("trigger", "email"), edge("email", "team")],
  },
  {
    id: "deal-lost",
    module: "Funil de vendas",
    name: "Negócio perdido: entender o motivo",
    description: "Quando a oportunidade é perdida, o cliente recebe um e-mail curto perguntando o que pesou na decisão.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.deal_lost", 0, 0),
      node("email", "action.send_email", 1, 0, email("Uma pergunta rápida, {{cliente.primeiro_nome}}", ["Olá, {{cliente.primeiro_nome}}. Entendemos que a proposta de {{oportunidade.titulo}} não seguiu agora, e tudo bem.", "Se puder, responda com o que mais pesou na decisão. Isso ajuda a gente a melhorar.", "Obrigado pelo seu tempo."])),
    ],
    edges: [edge("trigger", "email")],
  },
  {
    id: "quote-follow-up",
    module: "Orçamentos",
    name: "Acompanhar orçamento enviado",
    description: "Dois dias depois do envio, uma mensagem no WhatsApp pergunta se ficou alguma dúvida.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.quote_sent", 0, 0),
      node("wait", "logic.wait", 1, 0, { amount: 2, unit: "days" }),
      node("whats", "action.whatsapp_message", 2, 0, { to: "client", message: "Oi, {{cliente.primeiro_nome}}! Conseguiu ver o orçamento {{orcamento.numero}}? Se ficou alguma dúvida, é só me chamar por aqui." }),
    ],
    edges: [edge("trigger", "wait"), edge("wait", "whats")],
  },
  {
    id: "quote-expiring",
    module: "Orçamentos",
    name: "Orçamento perto de vencer",
    description: "Dois dias antes da validade, o cliente recebe o lembrete com o valor e o link para aprovar.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.quote_expiring", 0, 0, { days: 2 }),
      node("email", "action.send_email", 1, 0, email("Seu orçamento {{orcamento.numero}} vence em breve", ["Olá, {{cliente.primeiro_nome}}. O orçamento {{orcamento.numero}}, de {{orcamento.valor}}, vale por mais dois dias.", "Se quiser seguir, é só aprovar pelo link que mandamos. Se precisar de algum ajuste, responda este e-mail."])),
    ],
    edges: [edge("trigger", "email")],
  },
  {
    id: "expense-due",
    module: "Financeiro",
    name: "Conta a pagar perto de vencer",
    description: "Dois dias antes do vencimento de uma despesa, o dono e os administradores recebem o aviso no sino.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.expense_due", 0, 0, { days: 2 }),
      node("bell", "action.app_notification", 1, 0, { audience: "admins", title: "Vence em breve: {{despesa.descricao}}", message: "{{despesa.valor}} vence em {{despesa.vencimento}}." }),
    ],
    edges: [edge("trigger", "bell")],
  },
  {
    id: "payment-erp",
    module: "Integrações",
    name: "Pagamento recebido para o ERP",
    description: "Cada pagamento recebido vai para o seu sistema de gestão por uma requisição HTTP.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.payment_received", 0, 0),
      node("http", "action.http_request", 1, 0, { method: "POST", url: "https://erp.exemplo.com/api/recebimentos", headers: "", body: '{"cobranca": "{{cobranca.numero}}", "valor": "{{cobranca.valor}}", "cliente": "{{cliente.nome}}"}' }),
    ],
    edges: [edge("trigger", "http")],
  },
  {
    id: "project-kickoff",
    module: "Projetos",
    name: "Kickoff do projeto",
    description: "Projeto novo cria a tarefa de reunião de início e avisa o cliente do que vem pela frente.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.project_created", 0, 0),
      node("task", "action.create_task", 1, 0, { title: "Marcar o kickoff de {{projeto.nome}}", notes: "Reunião de início com {{cliente.nome}}: escopo, prazos e responsáveis.", dueInDays: 2, priority: "high" }),
      node("email", "action.send_email", 2, 0, email("{{projeto.nome}} começou", ["Olá, {{cliente.primeiro_nome}}. O projeto {{projeto.nome}} começou por aqui.", "Nos próximos dias marcamos a reunião de início para alinhar escopo, prazos e quem cuida de cada parte."])),
    ],
    edges: [edge("trigger", "task"), edge("task", "email")],
  },
  {
    id: "project-done-nps",
    module: "Projetos",
    name: "Projeto concluído: pedir avaliação",
    description: "Um dia depois de concluir o projeto, o cliente recebe o pedido de avaliação da entrega.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.project_completed", 0, 0),
      node("wait", "logic.wait", 1, 0, { amount: 1, unit: "days" }),
      node("email", "action.send_email", 2, 0, email("Como foi o {{projeto.nome}}?", ["Olá, {{cliente.primeiro_nome}}. Concluímos o {{projeto.nome}} e queremos saber como foi para você.", "Leva um minuto: de 0 a 10, quanto você recomendaria a {{equipe.nome}}? É só responder este e-mail com a nota."])),
    ],
    edges: [edge("trigger", "wait"), edge("wait", "email")],
  },
  {
    id: "task-overdue",
    module: "Tarefas",
    name: "Tarefa atrasada",
    description: "Quando uma tarefa passa do prazo, a equipe toda recebe o aviso no sino com o responsável.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.task_overdue", 0, 0),
      node("bell", "action.app_notification", 1, 0, { audience: "everyone", title: "Atrasada: {{tarefa.titulo}}", message: "Com {{tarefa.responsavel}}, prazo era {{tarefa.prazo}}." }),
    ],
    edges: [edge("trigger", "bell")],
  },
  {
    id: "task-urgent-done",
    module: "Tarefas",
    name: "Tarefa urgente concluída",
    description: "Só as tarefas de prioridade alta passam pelo filtro e avisam o dono da conta quando terminam.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.task_completed", 0, 0),
      node("filter", "logic.filter", 1, 0, { field: "tarefa.prioridade", operator: "equals", value: "alta" }),
      node("bell", "action.app_notification", 2, 0, { audience: "admins", title: "Concluída: {{tarefa.titulo}}", message: "{{tarefa.responsavel}} concluiu a tarefa de prioridade alta." }),
    ],
    edges: [edge("trigger", "filter"), edge("filter", "bell")],
  },
  {
    id: "nps-detractor",
    module: "Satisfação",
    name: "NPS baixo: tratar na hora",
    description: "Nota até 6 vira tarefa urgente para alguém ligar para o cliente, e a equipe recebe o comentário.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.nps_response", 0, 0, { maxScore: 6 }),
      node("task", "action.create_task", 1, 0, { title: "Ligar para {{cliente.nome}}: NPS {{pesquisa.nota}}", notes: "Comentário: {{pesquisa.comentario}}", dueInDays: 0, priority: "urgent" }),
      node("team", "action.notify_team", 2, 0, { message: "{{cliente.nome}} deu nota {{pesquisa.nota}} no NPS: \"{{pesquisa.comentario}}\". A tarefa de retorno já foi criada." }),
    ],
    edges: [edge("trigger", "task"), edge("task", "team")],
  },
  {
    id: "nps-promoter",
    module: "Satisfação",
    name: "NPS alto: pedir indicação",
    description: "Notas 9 e 10 recebem um agradecimento com o pedido de indicação; as outras seguem sem e-mail.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.nps_response", 0, 0, { maxScore: 10 }),
      node("check", "logic.condition", 1, 0, { field: "pesquisa.nota", operator: "gt", value: "8" }),
      node("email", "action.send_email", 2, -0.5, email("Obrigado pela nota, {{cliente.primeiro_nome}}!", ["Ficamos muito felizes com a sua avaliação.", "Se conhecer alguém que precisa de um trabalho como o nosso, a sua indicação vale muito. É só responder este e-mail com o contato."])),
      node("noop", "logic.noop", 2, 0.5),
    ],
    edges: [edge("trigger", "check"), edge("check", "email", "yes"), edge("check", "noop", "no")],
  },
  {
    id: "form-reply",
    module: "Formulários e aprovações",
    name: "Formulário respondido",
    description: "Quem envia o formulário recebe a confirmação, e a equipe ganha a tarefa de retornar em um dia.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.form_submitted", 0, 0),
      node("email", "action.send_email", 1, 0, email("Recebemos sua mensagem, {{cliente.primeiro_nome}}", ["Olá, {{cliente.primeiro_nome}}. Recebemos o que você mandou pelo {{formulario.nome}}.", "Alguém da {{equipe.nome}} retorna em até um dia útil."])),
      node("task", "action.create_task", 2, 0, { title: "Retornar {{cliente.nome}} ({{formulario.nome}})", notes: "{{formulario.resumo}}", dueInDays: 1, priority: "normal" }),
    ],
    edges: [edge("trigger", "email"), edge("email", "task")],
  },
  {
    id: "approval-answered",
    module: "Formulários e aprovações",
    name: "Aprovação respondida",
    description: "Aprovou segue com aviso no sino; pediu ajuste vira tarefa com o comentário do cliente.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.approval_answered", 0, 0),
      node("check", "logic.condition", 1, 0, { field: "aprovacao.decisao", operator: "equals", value: "aprovado" }),
      node("bell", "action.app_notification", 2, -0.5, { audience: "everyone", title: "Aprovado: {{aprovacao.titulo}}", message: "{{cliente.nome}}: {{aprovacao.comentario}}" }),
      node("task", "action.create_task", 2, 0.5, { title: "Ajustar {{aprovacao.titulo}}", notes: "Pedido de {{cliente.nome}}: {{aprovacao.comentario}}", dueInDays: 2, priority: "high" }),
    ],
    edges: [edge("trigger", "check"), edge("check", "bell", "yes"), edge("check", "task", "no")],
  },
  {
    id: "client-follow-up-date",
    module: "Clientes",
    name: "Retorno marcado para o cliente novo",
    description: "Calcula a data de daqui a dois dias, guarda no campo e cria a tarefa de retorno com ela.",
    status: "paused",
    nodes: [
      node("trigger", "trigger.client_created", 0, 0),
      node("date", "data.date_time", 1, 0, { operation: "add", amount: 2, unit: "days", format: "long", name: "retorno" }),
      node("fields", "data.set_fields", 2, 0, { fields: "saudacao=Oi, {{cliente.primeiro_nome}}!\nretorno_texto=Retorno em {{campos.retorno}}" }),
      node("task", "action.create_task", 3, 0, { title: "Retornar {{cliente.nome}}", notes: "{{campos.retorno_texto}}", dueInDays: 2, priority: "normal" }),
    ],
    edges: [edge("trigger", "date"), edge("date", "fields"), edge("fields", "task")],
  },
];

export const findAutomationTemplate = (id: string) => automationTemplates.find((template) => template.id === id) ?? null;

/** O nó do gatilho de um fluxo, ou nada num fluxo que ainda não tem começo. */
export const triggerOf = (nodes: AutomationNode[]) => nodes.find((entry) => nodeCatalog[entry.kind].category === "trigger") ?? null;

/**
 * A ordem em que os nós aparecem no cartão e no resumo: do gatilho para a frente, seguindo as ligações, e o
 * que ficou solto no fim. É a ordem de leitura, e não a do quadro.
 */
export function orderedNodes(nodes: AutomationNode[], edges: AutomationEdge[]) {
  const byId = new Map(nodes.map((entry) => [entry.id, entry]));
  const seen = new Set<string>();
  const ordered: AutomationNode[] = [];
  const visit = (id: string) => {
    if (seen.has(id)) return;
    const entry = byId.get(id);
    if (!entry) return;
    seen.add(id);
    ordered.push(entry);
    edges.filter((link) => link.from === id).forEach((link) => visit(link.to));
  };
  const trigger = triggerOf(nodes);
  if (trigger) visit(trigger.id);
  nodes.forEach((entry) => visit(entry.id));
  return ordered;
}
