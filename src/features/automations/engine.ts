import "server-only";
import { addDays, format } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { siteConfig } from "@/lib/metadata";
import { formatMoney } from "@/lib/utils/format";
import { nodeCatalog, nodeTitle } from "./catalog";
import { sendAutomationEmail } from "./emails";
import type { Automation, AutomationNode, AutomationRun, RunMode, RunStatus, RunStep, RunStepStatus } from "./summary";
import { sendRequest, type HttpMethod } from "@/features/integrations/net";
import { continuesOnFail, dateTimeValue, emailPreview, evaluate, fieldName, isDisabled, render, retriesOf, retryWaitOf, setFieldsValues, validEmail, type RunContext } from "./template";
import { triggerOf } from "./templates";

export type { RunContext } from "./template";

/**
 * O motor das automações: recebe um fluxo e o evento que o disparou e anda pelo grafo a partir do gatilho,
 * seguindo as ligações, fazendo cada passo e registrando o que aconteceu. Roda no servidor, porque manda
 * e-mail e chama endereço externo. Duas formas de rodar: por **evento**, quando a esperar o fluxo para e
 * fica "em espera" (quem o retoma é o relógio, quando o domínio for para o banco), e em **teste**, quando a
 * espera é pulada, os e-mails vão para quem está testando e o fluxo anda até o fim para a pessoa ver tudo.
 * Cada passo pode **tentar de novo** e **continuar se falhar**, pelas configurações do nó.
 */

export type Runner = { name: string; email: string };

/** Quantos passos um fluxo anda numa execução: um laço no quadro não pode rodar para sempre. */
const MAX_STEPS = 60;

const longDate = (date: Date) => format(date, "d 'de' MMMM", { locale: ptBR });

/** O contexto de um evento real, sem nada inventado: o que o evento não tem fica vazio. */
export function emptyContext(team: RunContext["equipe"]): RunContext {
  return {
    cliente: { nome: "", primeiro_nome: "", email: "", empresa: "" },
    cobranca: { numero: "", valor: "", valor_centavos: 0, vencimento: "", situacao: "", link: "" },
    contrato: { titulo: "", numero: "", situacao: "", link: "" },
    orcamento: { numero: "", valor: "", valor_centavos: 0 },
    equipe: team,
    mensagem: { texto: "", de: "", nome: "", canal: "" },
    comentario: { id: "", texto: "", usuario: "", midia: "", ao_vivo: false, em: "" },
    entrada: {},
    resposta: { status: 0, corpo: "" },
    campos: {},
    oportunidade: { titulo: "", etapa: "", valor: "" },
    projeto: { nome: "", situacao: "", prazo: "" },
    tarefa: { titulo: "", prazo: "", responsavel: "", prioridade: "" },
    despesa: { descricao: "", valor: "", vencimento: "" },
    pesquisa: { nota: 0, comentario: "" },
    formulario: { nome: "", resumo: "" },
    aprovacao: { titulo: "", decisao: "", comentario: "" },
    hoje: longDate(new Date()),
  };
}

/**
 * O contexto do teste, para a pessoa ver o e-mail como o cliente veria. O cliente vem de fora, da conta de
 * quem testa, e não de uma lista escrita aqui: quem chama passa o primeiro cadastro da base, e sem nenhum
 * cadastro entra um nome genérico, com o e-mail de quem testa, para o teste chegar a alguém de verdade.
 */
export type SampleClient = { name: string; email: string; company: string };

export function sampleContext(team: RunContext["equipe"], client: SampleClient): RunContext {
  const first = client.name.split(" ")[0] ?? client.name;
  return {
    cliente: { nome: client.name, primeiro_nome: first, email: client.email, empresa: client.company },
    cobranca: { numero: "COB-2026-0031", valor: formatMoney(117_880), valor_centavos: 117_880, vencimento: longDate(addDays(new Date(), 3)), situacao: "em aberto", link: `${siteConfig.url}/cobranca/exemplo` },
    contrato: { titulo: "Domínio, e-mail e certificado", numero: "CTR-2026-0010", situacao: "aguardando assinatura", link: `${siteConfig.url}/contrato/exemplo` },
    orcamento: { numero: "ORC-2026-0029", valor: formatMoney(117_880), valor_centavos: 117_880 },
    equipe: team,
    mensagem: { texto: "Oi! Queria saber o valor do site.", de: "+55 11 98765-4321", nome: client.name, canal: "whatsapp" },
    comentario: { id: "17900000000000000", texto: "Quanto custa? Quero orçamento!", usuario: "marina.costa", midia: "17800000000000000", ao_vivo: false, em: new Date().toISOString() },
    entrada: { evento: "pedido.criado", pedido: { numero: "1042", valor: 480 } },
    resposta: { status: 0, corpo: "" },
    campos: {},
    oportunidade: { titulo: "Site institucional da Costa Arquitetura", etapa: "Proposta", valor: "R$ 4.800,00" },
    projeto: { nome: "Site institucional", situacao: "concluído", prazo: "20 de dezembro" },
    tarefa: { titulo: "Revisar textos da home", prazo: "hoje", responsavel: "Ana Lima", prioridade: "alta" },
    despesa: { descricao: "Hospedagem anual", valor: "R$ 890,00", vencimento: "10 de dezembro" },
    pesquisa: { nota: 6, comentario: "O prazo atrasou um pouco, mas o resultado ficou bom." },
    formulario: { nome: "Contato do site", resumo: "Quer orçamento de loja virtual" },
    aprovacao: { titulo: "Layout da home", decisao: "aprovado", comentario: "Pode seguir!" },
    hoje: longDate(new Date()),
  };
}

/** A equipe como o fluxo a escreve: o nome de quem emite e o e-mail de quem recebe os avisos internos. */
export const teamOf = (issuer: { name: string; email?: string }, runner: Runner): RunContext["equipe"] => ({
  nome: issuer.name,
  email: runner.email || issuer.email || "",
});


/** `halt` encerra só este caminho, sem ficar em espera: o filtro que não passou e o "Parar com erro". */
export type StepOutcome = { status: RunStepStatus; detail: string; branch?: "yes" | "no"; stop?: boolean; halt?: boolean; ms?: number };

/**
 * O que o fluxo faz dentro da casa e nos canais (2026-12-06): quem monta é o serviço, com a chave secreta presa à
 * equipe da automação, e o motor só chama. Sem eles (a prévia do navegador, um ambiente sem banco), o passo é pulado
 * dizendo por quê.
 */
export type RunEffects = {
  createTask: (input: { title: string; notes: string; dueInDays: number; priority: string }) => Promise<{ ok: true; reference: string } | { ok: false; error: string }>;
  notifyTeam: (input: { audience: "admins" | "everyone"; title: string; message: string }) => Promise<{ ok: true; count: number } | { ok: false; error: string }>;
  sendChannel: (input: { channel: "whatsapp" | "instagram"; to: string; text: string }) => Promise<{ ok: true } | { ok: false; error: string; unconnected?: boolean }>;
  /** Passa a conversa do contato para uma pessoa da equipe e tira das automações (2026-12-09). */
  handoff: (input: { channel: "whatsapp" | "instagram"; contact: string; contactName: string; reason: string; audience: "admins" | "everyone" }) => Promise<{ ok: true } | { ok: false; error: string }>;
  /** Responde um comentário do Instagram: em público, embaixo dele, ou em privado, no direct de quem comentou (2026-12-13). */
  instagramComment: (input: { mode: "public" | "private"; commentId: string; mediaId: string; live: boolean; at: string; text: string }) => Promise<{ ok: true } | { ok: false; error: string; unconnected?: boolean }>;
  /** A autenticação de uma credencial da equipe, aberta no servidor (2026-12-06). */
  credential: (id: string, kind?: string) => Promise<{ ok: true; headers: Record<string, string>; query: Record<string, string> } | { ok: false; error: string }>;
};

/**
 * A credencial do passo, quando ele pede: os cabeçalhos e os parâmetros que ela soma à chamada. Sem credencial
 * escolhida, ou fora do servidor, diz por quê, e o passo não chama sem a autenticação que a pessoa pediu.
 */
async function authOf(node: AutomationNode, input: RunInput): Promise<{ ok: true; headers: Record<string, string>; query: Record<string, string> } | { ok: false; outcome: StepOutcome }> {
  const method = String(node.config.auth ?? "none");
  if (!["bearer", "basic", "header", "query", "credential"].includes(method)) return { ok: true, headers: {}, query: {} };
  const id = String(node.config.credentialId ?? "").trim();
  if (!id) return { ok: false, outcome: { status: "failed", detail: "O passo pede uma credencial, e nenhuma foi escolhida." } };
  if (!input.effects) return { ok: false, outcome: { status: "skipped", detail: "A chamada com credencial só roda no servidor da Specular." } };
  const resolved = await input.effects.credential(id, method === "credential" ? undefined : method);
  return resolved.ok ? { ok: true, headers: resolved.headers, query: resolved.query } : { ok: false, outcome: { status: "failed", detail: resolved.error } };
}

/** O endereço com os parâmetros da credencial somados. */
function withQuery(url: string, query: Record<string, string>) {
  if (Object.keys(query).length === 0) return url;
  try {
    const parsed = new URL(url);
    for (const [name, value] of Object.entries(query)) parsed.searchParams.set(name, value);
    return parsed.toString();
  } catch {
    return url;
  }
}

export type RunInput = {
  mode: RunMode;
  trigger: string;
  context: RunContext;
  runner: Runner;
  effects?: RunEffects;
  /** O telefone de quem testa, da conta: no teste, o WhatsApp vai para ele, e não para o cliente. */
  runnerPhone?: string;
};

/** Cabeçalhos no formato "Nome: valor", um por linha; o que não tem esse formato é ignorado. */
function parseHeaders(raw: string): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const line of raw.split(/\n+/)) {
    const at = line.indexOf(":");
    if (at <= 0) continue;
    const name = line.slice(0, at).trim();
    const value = line.slice(at + 1).trim();
    if (/^[A-Za-z0-9-]{1,64}$/.test(name) && value && !/^(host|content-length|connection|transfer-encoding)$/i.test(name)) headers[name] = value.slice(0, 2000);
  }
  return headers;
}

const httpMethods: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];

async function attempt(automation: Automation, node: AutomationNode, input: RunInput): Promise<StepOutcome> {
  const spec = nodeCatalog[node.kind];
  const { context, mode, runner } = input;

  switch (node.kind) {
    case "logic.wait": {
      const summary = spec.summary(node.config);
      return mode === "test" ? { status: "skipped", detail: `Esperaria ${summary}. No teste o fluxo segue direto.` } : { status: "waiting", detail: `Retoma em ${summary}.`, stop: true };
    }
    case "logic.condition": {
      const yes = evaluate(node.config, context);
      return { status: "done", detail: `${spec.summary(node.config)}: ${yes ? "sim" : "não"}.`, branch: yes ? "yes" : "no" };
    }
    case "logic.filter": {
      const passed = evaluate(node.config, context);
      return passed ? { status: "done", detail: `${spec.summary(node.config)}: passou.` } : { status: "done", detail: `${spec.summary(node.config)}: não passou, e o fluxo parou aqui.`, halt: true };
    }
    case "logic.noop":
      return { status: "done", detail: "Seguiu sem mexer nos dados." };
    case "logic.stop_error": {
      const message = render(String(node.config.message ?? ""), context).trim().slice(0, 300);
      return { status: "failed", detail: message || "O fluxo parou com erro, sem mensagem.", halt: true };
    }
    case "data.set_fields": {
      const values = setFieldsValues(node.config, context);
      const names = Object.keys(values);
      if (names.length === 0) return { status: "failed", detail: "Nenhum campo com nome para criar." };
      context.campos = { ...context.campos, ...values };
      return { status: "done", detail: `${names.length === 1 ? "1 campo" : `${names.length} campos`}: ${names.map((name) => `${name} = "${values[name]!.slice(0, 40)}"`).join(", ")}.` };
    }
    case "data.date_time": {
      const name = fieldName(String(node.config.name ?? ""));
      if (!name) return { status: "failed", detail: "Dê um nome ao campo da data." };
      const value = dateTimeValue(node.config);
      context.campos = { ...context.campos, [name]: value };
      return { status: "done", detail: `${name} = "${value}".` };
    }
    case "action.send_email":
    case "action.notify_team": {
      const preview = emailPreview(node.kind, node.config, context, automation.name);
      const recipient = mode === "test" ? runner.email : preview.to;
      if (!validEmail(recipient)) return { status: "failed", detail: preview.to ? `"${preview.to}" não é um e-mail válido.` : "O evento não trouxe um e-mail para enviar." };
      const body = [...preview.paragraphs, ...(preview.url ? [preview.url] : [])].join("\n");
      const sent = await sendAutomationEmail({ to: recipient, subject: preview.subject, body, teamName: context.equipe.nome, teamEmail: context.equipe.email || null, automationName: automation.name });
      if (sent === "unconfigured") return { status: "skipped", detail: `"${preview.subject}" para ${recipient} não saiu: o envio de e-mail não está configurado neste ambiente.` };
      if (!sent) return { status: "failed", detail: `O envio de "${preview.subject}" para ${recipient} falhou.` };
      return { status: "done", detail: mode === "test" && recipient !== preview.to ? `"${preview.subject}" enviado para você (${recipient}) no lugar de ${preview.to || "o destinatário"}.` : `"${preview.subject}" enviado para ${recipient}.` };
    }
    case "action.webhook": {
      const url = String(node.config.url ?? "").trim();
      if (!url) return { status: "failed", detail: "O webhook não tem endereço." };
      const method = node.config.method === "PUT" ? "PUT" : "POST";
      const auth = await authOf(node, input);
      if (!auth.ok) return auth.outcome;
      const body = JSON.stringify({ automation: { id: automation.id, name: automation.name }, trigger: input.trigger, mode, at: new Date().toISOString(), data: context });
      const result = await sendRequest(method, withQuery(url, auth.query), { "user-agent": "Specular-Automations/1.0", ...auth.headers }, body);
      context.resposta = { status: result.status ?? 0, corpo: result.excerpt ?? "" };
      if (result.error) return { status: "failed", detail: `${method} ${url}: ${result.error}` };
      return { status: "done", detail: `${method} ${new URL(url).host} respondeu ${result.status}.` };
    }
    case "action.http_request": {
      const method = httpMethods.includes(String(node.config.method) as HttpMethod) ? (String(node.config.method) as HttpMethod) : "POST";
      const written = render(String(node.config.url ?? ""), context).trim();
      if (!written) return { status: "failed", detail: "A requisição não tem endereço." };
      const auth = await authOf(node, input);
      if (!auth.ok) return auth.outcome;
      const url = withQuery(written, auth.query);
      // A credencial vem por último: um cabeçalho escrito à mão não troca a autenticação escolhida.
      const headers = { "user-agent": "Specular-Automations/1.0", ...parseHeaders(render(String(node.config.headers ?? ""), context)), ...auth.headers };
      let body: string | null = null;
      if (method !== "GET") {
        const bodyText = render(String(node.config.body ?? ""), context).trim();
        if (bodyText) {
          try {
            body = JSON.stringify(JSON.parse(bodyText));
          } catch {
            return { status: "failed", detail: "O corpo da requisição não é um JSON válido depois de trocar as variáveis." };
          }
        } else {
          body = JSON.stringify({ automation: { id: automation.id, name: automation.name }, trigger: input.trigger, mode, at: new Date().toISOString(), data: context });
        }
      }
      const result = await sendRequest(method, url, headers, body);
      context.resposta = { status: result.status ?? 0, corpo: result.excerpt ?? "" };
      if (result.error) return { status: "failed", detail: `${method} ${url}: ${result.error}` };
      return { status: "done", detail: `${method} ${new URL(url).host} respondeu ${result.status} em ${result.durationMs} ms.` };
    }
    case "action.create_task": {
      if (!input.effects) return { status: "skipped", detail: "Criar tarefa só roda no servidor da Specular." };
      const title = render(String(node.config.title ?? ""), context).trim().slice(0, 200);
      if (!title) return { status: "failed", detail: "A tarefa ficou sem título depois de trocar as variáveis." };
      const created = await input.effects.createTask({
        title,
        notes: render(String(node.config.notes ?? ""), context).slice(0, 4000),
        dueInDays: Math.min(365, Math.max(0, Math.trunc(Number(node.config.dueInDays) || 0))),
        priority: String(node.config.priority ?? "normal"),
      });
      return created.ok ? { status: "done", detail: `Tarefa ${created.reference} criada: "${title}".` } : { status: "failed", detail: created.error };
    }
    case "action.app_notification": {
      if (!input.effects) return { status: "skipped", detail: "O aviso no sistema só roda no servidor da Specular." };
      const title = render(String(node.config.title ?? ""), context).trim().slice(0, 120);
      if (!title) return { status: "failed", detail: "O aviso ficou sem título depois de trocar as variáveis." };
      const sent = await input.effects.notifyTeam({ audience: node.config.audience === "everyone" ? "everyone" : "admins", title, message: render(String(node.config.message ?? ""), context).slice(0, 300) });
      return sent.ok ? { status: "done", detail: `Aviso "${title}" para ${sent.count} ${sent.count === 1 ? "pessoa" : "pessoas"}.` } : { status: "failed", detail: sent.error };
    }
    /* WhatsApp e Instagram pela API da Meta, com a conexão da equipe (2026-12-06). No teste o WhatsApp vai para o
       telefone de quem testa, da conta; o direct do Instagram não sai no teste, porque o Instagram só deixa responder
       quem escreveu, dentro de 24 horas. */
    case "action.whatsapp_message":
    case "action.instagram_message": {
      const channel = node.kind === "action.whatsapp_message" ? "whatsapp" : "instagram";
      const label = channel === "whatsapp" ? "WhatsApp" : "Instagram";
      const text = render(String(node.config.message ?? ""), context).trim().slice(0, 4000);
      if (!text) return { status: "failed", detail: "A mensagem ficou vazia depois de trocar as variáveis." };
      if (!input.effects) return { status: "skipped", detail: `O envio pelo ${label} só roda no servidor da Specular.` };
      let to = "";
      if (channel === "instagram") {
        if (mode === "test") return { status: "skipped", detail: `No teste o direct não sai: o Instagram só deixa responder quem escreveu. A mensagem seria: "${text.slice(0, 80)}".` };
        to = context.mensagem.canal === "instagram" ? context.mensagem.de : "";
        if (!to) return { status: "failed", detail: "Não há conversa do Instagram para responder: este passo precisa do gatilho de mensagem no Instagram." };
      } else if (mode === "test") {
        to = input.runnerPhone ?? "";
        if (!to) return { status: "skipped", detail: "No teste o WhatsApp vai para o seu telefone: cadastre-o em Conta para receber." };
      } else {
        to = node.config.to === "custom" ? render(String(node.config.phone ?? ""), context) : node.config.to === "client" ? (context.cliente.telefone ?? "") : context.mensagem.canal === "whatsapp" ? context.mensagem.de : "";
        if (!to.replace(/\D/g, "")) return { status: "failed", detail: "Não há número para mandar: o evento não trouxe telefone." };
      }
      const sent = await input.effects.sendChannel({ channel, to, text });
      if (!sent.ok) return { status: sent.unconnected ? "skipped" : "failed", detail: sent.error };
      return { status: "done", detail: mode === "test" && channel === "whatsapp" ? `Mensagem enviada para você (${to}) no lugar do destinatário.` : `Mensagem enviada pelo ${label}.` };
    }
    /* As respostas a um comentário do Instagram (2026-12-13): a pública aparece embaixo dele; a privada é um direct
       para quem comentou, que a Meta só aceita uma vez por comentário, até sete dias depois dele, e numa live só
       enquanto ela está no ar. As três regras são conferidas no serviço. No teste nada sai. */
    case "action.instagram_comment_reply":
    case "action.instagram_private_reply": {
      const privately = node.kind === "action.instagram_private_reply";
      const what = privately ? "resposta privada" : "resposta ao comentário";
      const text = render(String(node.config.message ?? ""), context).trim().slice(0, privately ? 1000 : 2200);
      if (!text) return { status: "failed", detail: "A resposta ficou vazia depois de trocar as variáveis." };
      if (!input.effects) return { status: "skipped", detail: `A ${what} só roda no servidor da Specular.` };
      if (mode === "test") return { status: "skipped", detail: `No teste nada é publicado no Instagram. A ${what} seria: "${text.slice(0, 80)}".` };
      if (!context.comentario.id) return { status: "failed", detail: "Não há comentário para responder: este passo precisa de um gatilho de comentário ou de menção no Instagram." };
      const sent = await input.effects.instagramComment({ mode: privately ? "private" : "public", commentId: context.comentario.id, mediaId: context.comentario.midia, live: context.comentario.ao_vivo, at: context.comentario.em, text });
      if (!sent.ok) return { status: sent.unconnected ? "skipped" : "failed", detail: sent.error };
      return { status: "done", detail: privately ? `Resposta privada enviada para @${context.comentario.usuario || "quem comentou"}.` : `Resposta publicada no comentário de @${context.comentario.usuario || "quem comentou"}.` };
    }
    case "action.human_handoff": {
      const channel = context.mensagem.canal;
      if (channel !== "whatsapp" && channel !== "instagram") return { status: "failed", detail: "Passar para humano precisa de uma conversa: use o gatilho de mensagem no WhatsApp ou no Instagram." };
      if (!input.effects) return { status: "skipped", detail: "A passagem para uma pessoa só roda no servidor da Specular." };
      if (mode === "test") return { status: "skipped", detail: "No teste nenhuma conversa é passada para a equipe." };
      const reason = render(String(node.config.reason ?? ""), context).trim().slice(0, 200) || "Pediu para falar com uma pessoa";
      const message = render(String(node.config.message ?? ""), context).trim().slice(0, 4000);
      if (message) {
        const sent = await input.effects.sendChannel({ channel, to: context.mensagem.de, text: message });
        if (!sent.ok && !sent.unconnected) return { status: "failed", detail: sent.error };
      }
      const handed = await input.effects.handoff({ channel, contact: context.mensagem.de, contactName: context.mensagem.nome, reason, audience: node.config.audience === "admins" ? "admins" : "everyone" });
      return handed.ok ? { status: "done", detail: `Conversa com ${context.mensagem.nome || "o contato"} passada para a equipe: ${reason}.` } : { status: "failed", detail: handed.error };
    }
    default:
      return { status: "done", detail: spec.summary(node.config) };
  }
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Um passo só, com as tentativas e a espera entre elas que ele pede, e o tempo que levou: é o que o teste de um passo
 * e a execução inteira usam. O passo desligado no quadro não roda: o fluxo passa direto por ele.
 */
export async function performStep(automation: Automation, node: AutomationNode, input: RunInput): Promise<StepOutcome> {
  if (isDisabled(node.config)) return { status: "skipped", detail: "Passo desativado: o fluxo passou direto por ele.", ms: 0 };
  const began = Date.now();
  const retries = retriesOf(node.config);
  const wait = retryWaitOf(node.config);
  let outcome = await attempt(automation, node, input);
  let tries = 1;
  while (outcome.status === "failed" && tries <= retries) {
    tries += 1;
    if (wait > 0) await pause(wait);
    outcome = await attempt(automation, node, input);
  }
  if (tries > 1) outcome = { ...outcome, detail: `${outcome.detail} (${tries} tentativas)` };
  return { ...outcome, ms: Date.now() - began };
}

/** Anda pelo fluxo a partir do gatilho e devolve a execução com um passo por nó visitado. */
export async function runAutomation(automation: Automation, given: RunInput): Promise<AutomationRun> {
  /* Cada execução anda com a própria cópia do contexto: a requisição HTTP escreve a resposta nele, e o mesmo evento
     pode estar rodando várias automações ao mesmo tempo. */
  const input: RunInput = { ...given, context: structuredClone(given.context) };
  const steps: RunStep[] = [];
  const finish = (status: RunStatus): AutomationRun => ({ id: crypto.randomUUID().slice(0, 8), at: new Date().toISOString(), mode: input.mode, trigger: input.trigger, status, steps });

  const start = triggerOf(automation.nodes);
  if (!start) {
    steps.push({ nodeId: "", kind: "trigger.manual", label: "Gatilho", status: "failed", detail: "O fluxo não tem um gatilho. Adicione um pela paleta." });
    return finish("failed");
  }

  const byId = new Map(automation.nodes.map((node) => [node.id, node]));
  const queue = [start.id];
  const visited = new Set<string>();
  let status: RunStatus = "ok";

  while (queue.length > 0 && steps.length < MAX_STEPS) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = byId.get(id);
    if (!node) continue;

    const outcome = await performStep(automation, node, input);
    steps.push({ nodeId: id, kind: node.kind, label: nodeTitle(node), status: outcome.status, detail: outcome.detail, ms: outcome.ms });

    if (outcome.status === "failed") {
      status = "failed";
      if (!continuesOnFail(node.config)) continue;
    }
    if (outcome.stop) {
      status = "waiting";
      break;
    }
    if (outcome.halt) continue;
    automation.edges.filter((edge) => edge.from === id && (!outcome.branch || edge.branch === null || edge.branch === outcome.branch)).forEach((edge) => queue.push(edge.to));
  }

  if (steps.length === 1 && automation.nodes.length > 1 && automation.edges.every((edge) => edge.from !== start.id)) {
    steps.push({ nodeId: "", kind: start.kind, label: "Fluxo", status: "skipped", detail: "O gatilho não está ligado a nenhum passo." });
  }

  return finish(status);
}
