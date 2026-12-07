import type { AiReply, AiSource } from "./conversation";
import { aiScopeLabels, type AiScopeId } from "./scope";

/**
 * As respostas de exemplo do SpeculAI, para homologar a tela sem o provedor de IA (2026-12-06, a pedido: "faça ele
 * responder com dado mocado para irmos homologando"). Só valem com `AI_MOCK=1` no ambiente: em produção, sem a
 * variável, a pergunta segue para o modelo de verdade, e nunca sai dado inventado como se fosse da conta.
 *
 * A resposta é escolhida pelo assunto da pergunta e escrita na marcação mínima que a conversa desenha: linha em
 * `- ` vira item e `**assim**` vira negrito. Os números e nomes são de exemplo, os mesmos da casa.
 */
type Topic = { scope: AiScopeId | null; match: RegExp; text: string };

const topics: Topic[] = [
  {
    scope: "orcamentos",
    match: /or[cç]amento|proposta/,
    text: [
      "Há **4 orçamentos enviados** esperando resposta do cliente, somando **R$ 86.400,00**.",
      "- ORC-2026-0142, Loja virtual Nogueira, R$ 28.900,00, enviado há 9 dias",
      "- ORC-2026-0139, App de agendamento Fit+, R$ 31.200,00, enviado há 12 dias",
      "- ORC-2026-0137, Portal do aluno EducaMais, R$ 18.700,00, enviado há 15 dias",
      "- ORC-2026-0131, Site institucional Vale Verde, R$ 7.600,00, enviado há 21 dias",
      "O da **Vale Verde** vence em 2 dias: vale um contato hoje. Os outros três passaram da primeira semana, que é quando a chance de fechar começa a cair.",
    ].join("\n\n"),
  },
  {
    scope: "financeiro",
    match: /cobran[cç]a|parcela|atras|venc|financeir|pagamento|receber/,
    text: [
      "Neste mês há **R$ 42.350,00 a receber** em 7 parcelas, e **2 estão atrasadas**.",
      "- COB-0088, Patrícia Nogueira, parcela 2 de 4, R$ 7.225,00, venceu há 6 dias",
      "- COB-0081, Fernanda Lima, parcela 3 de 3, R$ 4.100,00, venceu há 2 dias",
      "- COB-0090, Instituto Aprender, parcela 1 de 2, R$ 9.350,00, vence em 3 dias",
      "A **Fernanda Lima** avisou que pagou: confira o extrato antes de cobrar de novo. Para a **Patrícia**, um lembrete educado pelo WhatsApp costuma resolver.",
    ].join("\n\n"),
  },
  {
    scope: "crm",
    match: /funil|oportunidad|lead|negocia|venda/,
    text: [
      "O funil tem **18 oportunidades abertas**, R$ 312.000,00 em potencial. **5 estão paradas** há mais de 10 dias.",
      "- Thiago Oliveira, app para academias, em Proposta, 14 dias sem contato",
      "- Rafael Nunes, e-commerce de cosméticos, em Diagnóstico, 12 dias",
      "- Mariana Costa, sistema de reservas, em Negociação, 11 dias",
      "O próximo passo mais rápido é o **Thiago**: ele pediu prazo e valor e ninguém respondeu. Um orçamento de referência hoje destrava a conversa.",
    ].join("\n\n"),
  },
  {
    scope: "tarefas",
    match: /tarefa|prazo|entrega|risco|atrasad|semana/,
    text: [
      "Nesta semana há **12 tarefas com prazo**, e **3 estão em risco**.",
      "- TAR-0412, Ajustar o checkout da Loja Nogueira, prazo amanhã, ainda em Fazendo",
      "- TAR-0398, Revisar o protótipo do Fit+, prazo hoje, sem responsável",
      "- TAR-0405, Publicar o portal EducaMais, prazo sexta, bloqueada pelo cliente",
      "A do **Fit+** é a mais urgente: vence hoje e não tem ninguém nela. Vale atribuir antes do meio-dia.",
    ].join("\n\n"),
  },
  {
    scope: "projetos",
    match: /projeto/,
    text: [
      "Há **6 projetos em andamento**, com 64% de avanço médio.",
      "- PRJ-2026-0027, Loja virtual Nogueira, 82%, entrega em 9 dias",
      "- PRJ-2026-0031, App Fit+, 45%, entrega em 26 dias",
      "- PRJ-2026-0029, Portal EducaMais, 71%, entrega atrasada em 3 dias",
      "O **Portal EducaMais** é o único fora do prazo: a publicação espera o conteúdo do cliente desde a semana passada.",
    ].join("\n\n"),
  },
  {
    scope: "clientes",
    match: /cliente|contato/,
    text: [
      "A conta tem **48 clientes**, 9 deles com projeto ativo.",
      "- Nogueira Moda, cliente desde 2024, 3 projetos, R$ 64.300,00 no total",
      "- EducaMais, cliente desde 2025, 2 projetos, R$ 41.800,00",
      "- Instituto Aprender, cliente desde 2026, 1 projeto, R$ 18.700,00",
      "A **Nogueira Moda** é quem mais comprou e tem um orçamento novo esperando resposta: é um bom momento para uma ligação.",
    ].join("\n\n"),
  },
  {
    scope: "contratos",
    match: /contrato|assinatura|assinad/,
    text: [
      "Há **3 contratos esperando assinatura**.",
      "- CTR-0054, Loja virtual Nogueira, enviado há 4 dias, aberto 2 vezes",
      "- CTR-0052, App Fit+, enviado há 8 dias, ainda não aberto",
      "- CTR-0049, Portal EducaMais, assinado pelo cliente, falta a sua assinatura",
      "O da **EducaMais** só depende de você: assine hoje para o projeto seguir sem trava.",
    ].join("\n\n"),
  },
];

const fallback = [
  "Oi! Sou o SpeculAI e leio a sua conta para responder.",
  "Posso ajudar com:",
  "- **Orçamentos** enviados que ainda esperam resposta",
  "- **Cobranças** que vencem ou já atrasaram",
  "- **Funil de vendas**, com as oportunidades paradas",
  "- **Tarefas e projetos** com prazo em risco",
  "Pergunte do seu jeito, por exemplo: \"quais orçamentos estão parados?\"",
].join("\n\n");

const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** A resposta de exemplo para a pergunta, com as fontes que ela diz ter lido e os passos do "pensando". */
export function mockAiReply(question: string, scope: readonly AiScopeId[]): AiReply {
  const folded = fold(question);
  const topic = topics.find((entry) => entry.match.test(folded) && (!entry.scope || scope.includes(entry.scope)));
  const sources: AiSource[] = topic?.scope ? [{ id: topic.scope, label: aiScopeLabels[topic.scope] }] : [];
  const steps = sources.length > 0 ? [`Lendo ${sources[0].label.toLowerCase()}`, "Montando a resposta"] : ["Procurando na sua conta"];
  return { text: topic?.text ?? fallback, sources, steps };
}
