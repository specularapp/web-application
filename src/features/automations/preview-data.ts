import { isTrigger } from "./catalog";
import type { AutomationEdge, AutomationNode, NodeKind } from "./summary";
import { dateTimeValue, emailPreview, evaluate, fieldName, render, setFieldsValues, type RunContext } from "./template";

/**
 * Os dados que passam por cada nó, para a janela do passo mostrar a entrada e a saída em esquema, tabela e JSON
 * (2026-12-06, no desenho do n8n). O motor de verdade só registra o que aconteceu em cada passo, e não os dados,
 * então aqui o fluxo é andado no navegador com um evento de exemplo: o gatilho entrega o que o evento traz, e cada
 * passo devolve o que recebeu mais o que ele acrescenta, como os itens do n8n. Puro, sem servidor.
 */

export type FlowItem = Record<string, unknown>;

export type NodeData = {
  /** De onde vem a entrada: um item por nó anterior (a condição pode ter dois pais, um por ramo). */
  inputs: { from: string; branch: "yes" | "no" | null; data: FlowItem }[];
  output: FlowItem | null;
};

/** O evento de exemplo, no mesmo formato do contexto do motor, com a equipe de quem está editando. */
export function sampleRunContext(teamName: string, teamEmail = "equipe@exemplo.com"): RunContext {
  return {
    cliente: { nome: "Marina Costa", primeiro_nome: "Marina", email: "marina@exemplo.com", empresa: "Costa Arquitetura" },
    cobranca: { numero: "COB-2026-0031", valor: "R$ 1.178,80", valor_centavos: 117_880, vencimento: "9 de dezembro", situacao: "em aberto", link: "https://specular.app/cobranca/exemplo" },
    contrato: { titulo: "Site institucional", numero: "CTR-2026-0010", situacao: "aguardando assinatura", link: "https://specular.app/contrato/exemplo" },
    orcamento: { numero: "ORC-2026-0029", valor: "R$ 4.800,00", valor_centavos: 480_000 },
    equipe: { nome: teamName, email: teamEmail },
    mensagem: { texto: "Oi! Queria saber o valor de um site.", de: "+55 11 98765-4321", nome: "Marina Costa", canal: "whatsapp" },
    comentario: { id: "17900000000000000", texto: "Quanto custa? Quero orçamento!", usuario: "marina.costa", midia: "17800000000000000", ao_vivo: false, em: new Date().toISOString() },
    entrada: { evento: "pedido.criado", pedido: { numero: "1042", valor: 480, cliente: "Marina Costa" } },
    resposta: { status: 200, corpo: '{"ok":true}' },
    campos: {},
    oportunidade: { titulo: "Site institucional da Costa Arquitetura", etapa: "Proposta", valor: "R$ 4.800,00" },
    projeto: { nome: "Site institucional", situacao: "concluído", prazo: "20 de dezembro" },
    tarefa: { titulo: "Revisar textos da home", prazo: "hoje", responsavel: "Ana Lima", prioridade: "alta" },
    despesa: { descricao: "Hospedagem anual", valor: "R$ 890,00", vencimento: "10 de dezembro" },
    pesquisa: { nota: 6, comentario: "O prazo atrasou um pouco, mas o resultado ficou bom." },
    formulario: { nome: "Contato do site", resumo: "Quer orçamento de loja virtual" },
    aprovacao: { titulo: "Layout da home", decisao: "aprovado", comentario: "Pode seguir!" },
    hoje: "6 de dezembro",
  };
}

/** O que cada gatilho entrega ao fluxo: só a parte do evento que ele traz, como o primeiro item do n8n. */
function triggerPayload(kind: NodeKind, context: RunContext): FlowItem {
  const { cliente, cobranca, contrato, orcamento, mensagem, hoje } = context;
  switch (kind) {
    case "trigger.client_created":
      return { cliente };
    case "trigger.quote_approved":
      return { cliente, orcamento };
    case "trigger.contract_sent":
    case "trigger.contract_signed":
      return { cliente, contrato: { ...contrato, situacao: kind === "trigger.contract_signed" ? "assinado" : contrato.situacao } };
    case "trigger.invoice_due":
    case "trigger.invoice_overdue":
      return { cliente, cobranca: { ...cobranca, situacao: kind === "trigger.invoice_overdue" ? "vencida" : cobranca.situacao } };
    case "trigger.payment_received":
      return { cliente, cobranca: { ...cobranca, situacao: "paga" } };
    case "trigger.schedule":
      return { disparado_em: `${hoje}, 08:00`, hoje };
    case "trigger.manual":
      return { disparado_por: context.equipe.nome, hoje };
    case "trigger.whatsapp_message":
      return { mensagem: { ...mensagem, canal: "whatsapp" } };
    case "trigger.instagram_message":
      return { mensagem: { ...mensagem, de: "@marina.costa", canal: "instagram" } };
    case "trigger.instagram_comment":
    case "trigger.instagram_live_comment":
    case "trigger.instagram_mention":
      return { comentario: { ...context.comentario, ao_vivo: kind === "trigger.instagram_live_comment" } };
    case "trigger.webhook":
      return { entrada: context.entrada };
    case "trigger.lead_created":
    case "trigger.deal_stage_changed":
    case "trigger.deal_won":
    case "trigger.deal_lost":
      return { cliente, oportunidade: { ...context.oportunidade, etapa: kind === "trigger.deal_won" ? "Ganho" : kind === "trigger.deal_lost" ? "Perdido" : kind === "trigger.lead_created" ? "Novo" : context.oportunidade.etapa } };
    case "trigger.quote_sent":
    case "trigger.quote_expiring":
      return { cliente, orcamento };
    case "trigger.project_created":
    case "trigger.project_completed":
      return { cliente, projeto: { ...context.projeto, situacao: kind === "trigger.project_created" ? "em andamento" : "concluído" } };
    case "trigger.task_overdue":
    case "trigger.task_completed":
      return { tarefa: context.tarefa, projeto: { nome: context.projeto.nome } };
    case "trigger.expense_due":
      return { despesa: context.despesa };
    case "trigger.nps_response":
      return { cliente, pesquisa: context.pesquisa };
    case "trigger.form_submitted":
      return { cliente, formulario: context.formulario };
    case "trigger.approval_answered":
      return { cliente, aprovacao: context.aprovacao };
    default:
      return {};
  }
}

/**
 * O que um passo devolve, no modelo dos itens do n8n (2026-12-06, a pedido: "a saída é de acordo com cada nodo"): a
 * lógica (esperar, condição, filtro, não fazer nada) repassa o que recebeu; os outros devolvem só o resultado deles,
 * como o Set do n8n devolve só os campos que criou. O filtro que não passa não devolve nada. "Editar campos" e "Data
 * e hora" também escrevem no contexto, para os passos seguintes lerem `{{campos.nome}}` na prévia como no motor.
 */
function stepOutput(node: AutomationNode, input: FlowItem, context: RunContext, automationName: string): FlowItem | null {
  const config = node.config;
  switch (node.kind) {
    case "logic.wait":
    case "logic.condition":
    case "logic.noop":
      return input;
    case "logic.filter":
      return evaluate(config, context) ? input : null;
    case "logic.stop_error":
      return { erro: render(String(config.message ?? ""), context) };
    case "data.set_fields": {
      const values = setFieldsValues(config, context);
      context.campos = { ...context.campos, ...values };
      return values;
    }
    case "data.date_time": {
      const name = fieldName(String(config.name ?? ""));
      if (!name) return {};
      const value = dateTimeValue(config);
      context.campos = { ...context.campos, [name]: value };
      return { [name]: value };
    }
    case "action.send_email":
    case "action.notify_team": {
      const preview = emailPreview(node.kind, config, context, automationName);
      return { para: preview.to, assunto: preview.subject, paragrafos: preview.paragraphs.length, enviado: true };
    }
    case "action.webhook":
      return { status: 200, metodo: String(config.method ?? "POST"), endereco: String(config.url ?? "") };
    case "action.http_request":
      return { status: 200, corpo: '{"ok":true}', metodo: String(config.method ?? "POST"), endereco: render(String(config.url ?? ""), context) };
    case "action.create_task":
      return { titulo: render(String(config.title ?? ""), context), prazo_em_dias: Number(config.dueInDays ?? 1), prioridade: String(config.priority ?? "normal"), criada: true };
    case "action.app_notification":
      return { titulo: render(String(config.title ?? ""), context), para: config.audience === "everyone" ? "toda a equipe" : "dono e administradores", enviado: true };
    case "action.whatsapp_message":
      return { para: config.to === "custom" ? String(config.phone ?? "") : config.to === "client" ? context.cliente.nome : context.mensagem.de, texto: render(String(config.message ?? ""), context), enviado: true };
    case "action.instagram_message":
      return { para: "@marina.costa", texto: render(String(config.message ?? ""), context), enviado: true };
    case "action.instagram_comment_reply":
      return { comentario: context.comentario.id, resposta: render(String(config.message ?? ""), context), publicada: true };
    case "action.instagram_private_reply":
      return { para: `@${context.comentario.usuario}`, texto: render(String(config.message ?? ""), context), enviada: true };
    case "action.human_handoff":
      return { conversa: context.mensagem.nome, motivo: render(String(config.reason ?? ""), context), com_atendente: true };
    default:
      return input;
  }
}

/**
 * Anda o fluxo do gatilho para a frente e devolve, para cada nó alcançado, a entrada (por pai) e a saída. Um nó
 * fora do caminho do gatilho fica sem dados, que é o que a janela diz a quem o abre. Na condição, só o ramo que o
 * exemplo toma leva dados adiante; o outro ramo também é andado, com os mesmos dados, para a pessoa ver o formato.
 */
export function flowData(nodes: AutomationNode[], edges: AutomationEdge[], given: RunContext, automationName: string): Record<string, NodeData> {
  const result: Record<string, NodeData> = {};
  // A própria cópia: os passos de dados escrevem os campos nela enquanto o fluxo é andado.
  const context = structuredClone(given);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const trigger = nodes.find((node) => isTrigger(node.kind));
  if (!trigger) return result;

  result[trigger.id] = { inputs: [], output: triggerPayload(trigger.kind, context) };
  const queue = [trigger.id];
  const seen = new Set(queue);
  let guard = 0;
  while (queue.length > 0 && guard < 200) {
    guard += 1;
    const id = queue.shift() as string;
    const output = result[id]?.output;
    if (!output) continue;
    for (const edge of edges.filter((entry) => entry.from === id)) {
      const target = byId.get(edge.to);
      if (!target) continue;
      const entry = result[target.id] ?? { inputs: [], output: null };
      if (!entry.inputs.some((input) => input.from === id && input.branch === edge.branch)) entry.inputs.push({ from: id, branch: edge.branch, data: output });
      // O passo desligado entrega o que recebeu, sem acrescentar nada, como no motor.
      entry.output = target.config.disabled === true ? entry.inputs[0].data : stepOutput(target, entry.inputs[0].data, context, automationName);
      result[target.id] = entry;
      if (!seen.has(target.id)) {
        seen.add(target.id);
        queue.push(target.id);
      }
    }
  }
  return result;
}

/** Quantos campos um item tem, contando os de dentro dos grupos, para o "N campos" do cabeçalho. */
export function fieldCount(item: FlowItem | null): number {
  if (!item) return 0;
  return Object.values(item).reduce<number>((total, value) => total + (value && typeof value === "object" && !Array.isArray(value) ? fieldCount(value as FlowItem) : 1), 0);
}
