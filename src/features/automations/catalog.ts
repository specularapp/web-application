import type { Icon } from "@/components/ui/icon";
import {
  ArrowRightIcon,
  ArrowsSplitIcon,
  BriefcaseIcon,
  ClipboardTextIcon,
  FolderPlusIcon,
  KanbanIcon,
  ListChecksIcon,
  SealCheckIcon,
  SmileyIcon,
  TargetIcon,
  ThumbsDownIcon,
  TrophyIcon,
  WalletIcon,
  BellRingingIcon,
  CalendarBlankIcon,
  FunnelIcon,
  PencilSimpleIcon,
  StopCircleIcon,
  CalendarCheckIcon,
  ClockCountdownIcon,
  ChatsCircleIcon,
  CheckSquareIcon,
  CurrencyCircleDollarIcon,
  EnvelopeSimpleIcon,
  GlobeIcon,
  HandTapIcon,
  HourglassMediumIcon,
  LightningIcon,
  ReceiptIcon,
  SignatureIcon,
  UserPlusIcon,
  WarningCircleIcon,
  WebhooksLogoIcon,
  PaperPlaneTiltIcon,
  HeadsetIcon,
} from "@/components/ui/icon";
import type { NodeCategory, NodeConfig, NodeKind } from "./summary";
import { parsePairs } from "./template";

/**
 * O catálogo dos nós: o que cada um é, como se desenha (glifo, categoria), o que a pessoa preenche (os
 * campos do painel) e como ele se resume numa linha embaixo do nome. É a fonte única para a paleta do
 * editor, o painel de configuração, o cartão da lista, o motor e o zod, então um nó novo entra aqui e vale
 * em todo lugar.
 */

export type FieldOption = { value: string; label: string };

export type FieldSpec = {
  key: string;
  label: string;
  /** `pairs` é a lista de nome e valor do "Editar campos", uma linha por campo, guardada como texto (2026-12-06). */
  type: "text" | "email" | "url" | "textarea" | "number" | "select" | "time" | "boolean" | "pairs" | "credential";
  placeholder?: string;
  options?: FieldOption[];
  min?: number;
  max?: number;
  /** Só aparece quando outro campo tem este valor: o e-mail avulso só com "Outro endereço". */
  when?: { key: string; equals: string };
  /** A caixa de texto aceita as variáveis do fluxo, e o painel oferece o leque para inseri-las. */
  variables?: boolean;
  /** A linha de ajuda embaixo do campo, na janela do passo (2026-12-06). */
  hint?: string;
  /** Sem ele preenchido o passo não roda: o nó mostra o aviso e a automação não ativa. */
  required?: boolean;
};

export type NodeSpec = {
  kind: NodeKind;
  category: NodeCategory;
  label: string;
  description: string;
  icon: Icon;
  fields: FieldSpec[];
  defaults: NodeConfig;
  /** A linha embaixo do nome no quadro e no cartão, com o que foi preenchido. */
  summary: (config: NodeConfig) => string;
  /** As saídas: uma, as duas da condição, ou nenhuma no "Parar com erro". */
  outputs: readonly ("next" | "yes" | "no")[];
  /** A logo real do serviço, quando o passo é de uma integração (2026-12-06): o nome que o `BrandIcon` entende. */
  logo?: { name: string; mono?: boolean };
  /** Gatilho de exemplo: desenha e testa no editor, mas o módulo ainda não o dispara (o leque mostra "Em breve"). */
  soon?: true;
  /**
   * Passo aposentado (2026-12-06): saiu do leque e da galeria, mas o motor ainda o roda, para as automações já salvas
   * com ele seguirem de pé. É o caso da conversa por WhatsApp e Instagram, que passou a morar em Fluxos.
   */
  retired?: true;
};

export const categories: Record<NodeCategory, { label: string; single: string; hue: string; description: string }> = {
  trigger: { label: "Gatilhos", single: "Gatilho", hue: "var(--sys-green)", description: "O que dá início ao fluxo" },
  logic: { label: "Lógica", single: "Lógica", hue: "var(--sys-orange)", description: "Esperar e decidir o caminho" },
  data: { label: "Dados", single: "Dados", hue: "var(--sys-purple)", description: "Criar e ajustar os dados do fluxo" },
  action: { label: "Ações", single: "Ação", hue: "var(--sys-blue)", description: "O que a automação faz" },
};

/** As variáveis que entram no texto dos e-mails e das condições, resolvidas pelo motor com os dados do evento. */
export const variables: { token: string; label: string; group: string }[] = [
  { token: "{{cliente.nome}}", label: "Nome do cliente", group: "Cliente" },
  { token: "{{cliente.primeiro_nome}}", label: "Primeiro nome do cliente", group: "Cliente" },
  { token: "{{cliente.email}}", label: "E-mail do cliente", group: "Cliente" },
  { token: "{{cliente.empresa}}", label: "Empresa do cliente", group: "Cliente" },
  { token: "{{cobranca.numero}}", label: "Número da cobrança", group: "Cobrança" },
  { token: "{{cobranca.valor}}", label: "Valor da cobrança", group: "Cobrança" },
  { token: "{{cobranca.vencimento}}", label: "Vencimento da cobrança", group: "Cobrança" },
  { token: "{{cobranca.link}}", label: "Link de pagamento", group: "Cobrança" },
  { token: "{{contrato.titulo}}", label: "Título do contrato", group: "Contrato" },
  { token: "{{contrato.numero}}", label: "Número do contrato", group: "Contrato" },
  { token: "{{contrato.link}}", label: "Link do contrato", group: "Contrato" },
  { token: "{{orcamento.numero}}", label: "Número do orçamento", group: "Orçamento" },
  { token: "{{orcamento.valor}}", label: "Valor do orçamento", group: "Orçamento" },
  { token: "{{equipe.nome}}", label: "Nome da equipe", group: "Equipe" },
  { token: "{{mensagem.texto}}", label: "Texto do direct recebido", group: "Instagram" },
  { token: "{{mensagem.nome}}", label: "Nome de quem mandou o direct", group: "Instagram" },
  { token: "{{comentario.texto}}", label: "Texto do comentário ou da menção", group: "Instagram" },
  { token: "{{comentario.usuario}}", label: "Usuário de quem comentou", group: "Instagram" },
  { token: "{{entrada}}", label: "Corpo do webhook recebido (use {{entrada.campo}})", group: "Webhook" },
  { token: "{{resposta.status}}", label: "Status da última requisição HTTP", group: "HTTP" },
  { token: "{{resposta.corpo}}", label: "Corpo da última requisição HTTP", group: "HTTP" },
  { token: "{{campos.nome}}", label: "Campo criado no fluxo (troque nome pelo do campo)", group: "Campos" },
  { token: "{{oportunidade.titulo}}", label: "Título da oportunidade", group: "Funil" },
  { token: "{{oportunidade.etapa}}", label: "Etapa da oportunidade", group: "Funil" },
  { token: "{{oportunidade.valor}}", label: "Valor da oportunidade", group: "Funil" },
  { token: "{{projeto.nome}}", label: "Nome do projeto", group: "Projeto" },
  { token: "{{projeto.prazo}}", label: "Prazo do projeto", group: "Projeto" },
  { token: "{{tarefa.titulo}}", label: "Título da tarefa", group: "Tarefa" },
  { token: "{{tarefa.responsavel}}", label: "Responsável pela tarefa", group: "Tarefa" },
  { token: "{{tarefa.prazo}}", label: "Prazo da tarefa", group: "Tarefa" },
  { token: "{{despesa.descricao}}", label: "Descrição da despesa", group: "Financeiro" },
  { token: "{{despesa.valor}}", label: "Valor da despesa", group: "Financeiro" },
  { token: "{{despesa.vencimento}}", label: "Vencimento da despesa", group: "Financeiro" },
  { token: "{{pesquisa.nota}}", label: "Nota do NPS", group: "Pesquisa" },
  { token: "{{pesquisa.comentario}}", label: "Comentário do NPS", group: "Pesquisa" },
  { token: "{{formulario.nome}}", label: "Nome do formulário", group: "Formulário" },
  { token: "{{formulario.resumo}}", label: "Resumo das respostas", group: "Formulário" },
  { token: "{{aprovacao.titulo}}", label: "O que foi para aprovação", group: "Aprovação" },
  { token: "{{aprovacao.decisao}}", label: "Decisão do cliente", group: "Aprovação" },
  { token: "{{hoje}}", label: "Data de hoje", group: "Geral" },
];

/** Os campos do evento que uma condição pode olhar, com o rótulo que a pessoa lê. */
export const conditionFields: FieldOption[] = [
  { value: "contrato.situacao", label: "Situação do contrato" },
  { value: "cobranca.situacao", label: "Situação da cobrança" },
  { value: "cobranca.valor_centavos", label: "Valor da cobrança (em centavos)" },
  { value: "orcamento.valor_centavos", label: "Valor do orçamento (em centavos)" },
  { value: "cliente.empresa", label: "Empresa do cliente" },
  { value: "cliente.email", label: "E-mail do cliente" },
  { value: "oportunidade.etapa", label: "Etapa da oportunidade" },
  { value: "projeto.situacao", label: "Situação do projeto" },
  { value: "tarefa.prioridade", label: "Prioridade da tarefa" },
  { value: "pesquisa.nota", label: "Nota do NPS" },
  { value: "aprovacao.decisao", label: "Decisão da aprovação" },
];

export const conditionOperators: FieldOption[] = [
  { value: "equals", label: "é igual a" },
  { value: "not_equals", label: "é diferente de" },
  { value: "contains", label: "contém" },
  { value: "gt", label: "é maior que" },
  { value: "lt", label: "é menor que" },
  { value: "empty", label: "está vazio" },
  { value: "not_empty", label: "está preenchido" },
];

const weekdays: FieldOption[] = [
  { value: "1", label: "Segunda-feira" },
  { value: "2", label: "Terça-feira" },
  { value: "3", label: "Quarta-feira" },
  { value: "4", label: "Quinta-feira" },
  { value: "5", label: "Sexta-feira" },
  { value: "6", label: "Sábado" },
  { value: "0", label: "Domingo" },
];

/* Para quem vai a notificação de WhatsApp: o cliente do evento ou outro número. Responder quem mandou mensagem é
   conversa, e conversa mora em Fluxos (2026-12-06); o "sender" dos fluxos antigos segue valendo no motor. */
const chatRecipients: FieldOption[] = [
  { value: "client", label: "O cliente do evento" },
  { value: "custom", label: "Outro número" },
];

const recipientOptions: FieldOption[] = [
  { value: "client", label: "O cliente do evento" },
  { value: "team", label: "A equipe" },
  { value: "custom", label: "Outro endereço" },
];

const text = (value: unknown, fallback = "") => (typeof value === "string" && value.trim() ? value.trim() : fallback);
const num = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const labelOf = (options: FieldOption[], value: unknown) => options.find((option) => option.value === value)?.label;

/* A autenticação dos passos que chamam outro sistema, como a do nó HTTP do n8n (2026-12-06): primeiro o método
   (nenhum, Bearer, Basic, cabeçalho ou parâmetro na URL) e depois a credencial salva daquele tipo, que o motor
   aplica na hora. */
const authFields: FieldSpec[] = [
  {
    key: "auth",
    label: "Autenticação",
    type: "select",
    options: [
      { value: "none", label: "Nenhuma" },
      { value: "bearer", label: "Token Bearer" },
      { value: "basic", label: "Usuário e senha (Basic)" },
      { value: "header", label: "Cabeçalho próprio" },
      { value: "query", label: "Parâmetro na URL" },
    ],
  },
  { key: "credentialId", label: "Credencial", type: "credential", required: true, when: { key: "auth", equals: "bearer|basic|header|query" }, hint: "O segredo fica cifrado no servidor e nunca aparece no fluxo." },
];

const emailFields: FieldSpec[] = [
  { key: "to", label: "Para quem", type: "select", options: recipientOptions },
  { key: "email", label: "E-mail", type: "email", placeholder: "nome@empresa.com", when: { key: "to", equals: "custom" } },
  { key: "subject", label: "Assunto", type: "text", placeholder: "Assunto do e-mail", variables: true },
  { key: "body", label: "Mensagem", type: "textarea", placeholder: "Escreva a mensagem. Cada linha vira um parágrafo.", variables: true },
];

const emailSummary = (config: NodeConfig) => {
  const subject = text(config.subject);
  const to = config.to === "custom" ? text(config.email, "outro endereço") : config.to === "team" ? "a equipe" : "o cliente";
  return subject ? `Para ${to}: "${subject}"` : `Para ${to}, sem assunto`;
};

/** Um gatilho de exemplo sem campos, dos eventos dos outros módulos (ver `soon`). */
const simpleTrigger = (kind: NodeKind, label: string, description: string, icon: Icon, summary: string): NodeSpec => ({
  kind,
  category: "trigger",
  label,
  description,
  icon,
  fields: [],
  defaults: {},
  summary: () => summary,
  outputs: ["next"],
  soon: true,
});

export const nodeCatalog: Record<NodeKind, NodeSpec> = {
  "trigger.client_created": {
    kind: "trigger.client_created",
    category: "trigger",
    label: "Cliente cadastrado",
    description: "Quando um cliente novo entra na base",
    icon: UserPlusIcon,
    fields: [],
    defaults: {},
    summary: () => "Ao cadastrar um cliente",
    outputs: ["next"],
  },
  "trigger.quote_approved": {
    kind: "trigger.quote_approved",
    category: "trigger",
    label: "Orçamento aprovado",
    description: "Quando o cliente aprova um orçamento pelo link",
    icon: ReceiptIcon,
    fields: [],
    defaults: {},
    summary: () => "Ao aprovar um orçamento",
    outputs: ["next"],
  },
  "trigger.contract_sent": {
    kind: "trigger.contract_sent",
    category: "trigger",
    label: "Contrato enviado",
    description: "Quando um contrato sai para assinatura",
    icon: PaperPlaneTiltIcon,
    fields: [],
    defaults: {},
    summary: () => "Ao enviar um contrato",
    outputs: ["next"],
  },
  "trigger.contract_signed": {
    kind: "trigger.contract_signed",
    category: "trigger",
    label: "Contrato assinado",
    description: "Quando todas as partes assinam",
    icon: SignatureIcon,
    fields: [],
    defaults: {},
    summary: () => "Ao assinar um contrato",
    outputs: ["next"],
  },
  "trigger.invoice_due": {
    kind: "trigger.invoice_due",
    category: "trigger",
    label: "Cobrança perto de vencer",
    description: "Alguns dias antes do vencimento de uma cobrança em aberto",
    icon: CalendarCheckIcon,
    fields: [{ key: "days", label: "Dias antes do vencimento", type: "number", min: 0, max: 60 }],
    defaults: { days: 3 },
    summary: (config) => {
      const days = num(config.days, 3);
      return days === 0 ? "No dia do vencimento" : `${plural(days, "dia", "dias")} antes do vencimento`;
    },
    outputs: ["next"],
  },
  "trigger.invoice_overdue": {
    kind: "trigger.invoice_overdue",
    category: "trigger",
    label: "Cobrança vencida",
    description: "Alguns dias depois do vencimento, ainda sem pagamento",
    icon: WarningCircleIcon,
    fields: [{ key: "days", label: "Dias depois do vencimento", type: "number", min: 1, max: 90 }],
    defaults: { days: 1 },
    summary: (config) => `${plural(num(config.days, 1), "dia", "dias")} depois do vencimento`,
    outputs: ["next"],
  },
  "trigger.payment_received": {
    kind: "trigger.payment_received",
    category: "trigger",
    label: "Pagamento recebido",
    description: "Quando uma cobrança é paga",
    icon: CurrencyCircleDollarIcon,
    fields: [],
    defaults: {},
    summary: () => "Ao receber um pagamento",
    outputs: ["next"],
  },
  "trigger.schedule": {
    kind: "trigger.schedule",
    category: "trigger",
    label: "Agendamento",
    description: "Todo dia, toda semana ou todo mês, num horário",
    icon: ClockCountdownIcon,
    fields: [
      {
        key: "every",
        label: "Repete",
        type: "select",
        options: [
          { value: "day", label: "Todo dia" },
          { value: "week", label: "Toda semana" },
          { value: "month", label: "Todo mês" },
        ],
      },
      { key: "weekday", label: "Dia da semana", type: "select", options: weekdays, when: { key: "every", equals: "week" } },
      { key: "day", label: "Dia do mês", type: "number", min: 1, max: 28, when: { key: "every", equals: "month" } },
      { key: "time", label: "Horário", type: "time" },
    ],
    defaults: { every: "week", weekday: "1", day: 1, time: "08:00" },
    summary: (config) => {
      const time = text(config.time, "08:00");
      if (config.every === "day") return `Todo dia às ${time}`;
      if (config.every === "month") return `Todo dia ${num(config.day, 1)} às ${time}`;
      return `${labelOf(weekdays, String(config.weekday ?? "1")) ?? "Segunda-feira"} às ${time}`;
    },
    outputs: ["next"],
  },
  "trigger.manual": {
    kind: "trigger.manual",
    category: "trigger",
    label: "Disparo manual",
    description: "Só roda quando alguém pede, pelo botão",
    icon: HandTapIcon,
    fields: [],
    defaults: {},
    summary: () => "Quando alguém pedir",
    outputs: ["next"],
  },
  "trigger.whatsapp_message": {
    kind: "trigger.whatsapp_message",
    retired: true,
    category: "trigger",
    label: "Mensagem no WhatsApp",
    description: "Quando chega uma mensagem no WhatsApp da equipe",
    icon: ChatsCircleIcon,
    logo: { name: "networks/whatsapp" },
    fields: [{ key: "contains", label: "Só quando a mensagem contém", type: "text", placeholder: "Deixe vazio para qualquer mensagem" }],
    defaults: { contains: "" },
    summary: (config) => (text(config.contains) ? `Mensagem com "${text(config.contains)}"` : "Qualquer mensagem recebida"),
    outputs: ["next"],
  },
  /* A conversa do Instagram voltou ao leque em 2026-12-13, com os comentários, as lives e as menções: o app do
     Instagram na Meta precisa de uma automação que responda de verdade, e os Fluxos ainda só rodam no simulador. O
     WhatsApp segue aposentado, como estava. */
  "trigger.instagram_message": {
    kind: "trigger.instagram_message",
    category: "trigger",
    label: "Mensagem no Instagram",
    description: "Quando chega uma mensagem direta no Instagram da equipe",
    icon: ChatsCircleIcon,
    logo: { name: "networks/instagram" },
    fields: [{ key: "contains", label: "Só quando a mensagem contém", type: "text", placeholder: "Deixe vazio para qualquer mensagem" }],
    defaults: { contains: "" },
    summary: (config) => (text(config.contains) ? `Direct com "${text(config.contains)}"` : "Qualquer direct recebido"),
    outputs: ["next"],
  },
  "trigger.instagram_comment": {
    kind: "trigger.instagram_comment",
    category: "trigger",
    label: "Comentário no Instagram",
    description: "Quando alguém comenta numa publicação do Instagram da equipe",
    icon: ChatsCircleIcon,
    logo: { name: "networks/instagram" },
    fields: [{ key: "contains", label: "Só quando o comentário contém", type: "text", placeholder: "Deixe vazio para qualquer comentário" }],
    defaults: { contains: "" },
    summary: (config) => (text(config.contains) ? `Comentário com "${text(config.contains)}"` : "Qualquer comentário"),
    outputs: ["next"],
  },
  "trigger.instagram_live_comment": {
    kind: "trigger.instagram_live_comment",
    category: "trigger",
    label: "Comentário em live",
    description: "Quando alguém comenta numa transmissão ao vivo do Instagram da equipe",
    icon: ChatsCircleIcon,
    logo: { name: "networks/instagram" },
    fields: [{ key: "contains", label: "Só quando o comentário contém", type: "text", placeholder: "Deixe vazio para qualquer comentário" }],
    defaults: { contains: "" },
    summary: (config) => (text(config.contains) ? `Comentário na live com "${text(config.contains)}"` : "Qualquer comentário na live"),
    outputs: ["next"],
  },
  "trigger.instagram_mention": {
    kind: "trigger.instagram_mention",
    category: "trigger",
    label: "Menção no Instagram",
    description: "Quando marcam o perfil da equipe numa legenda ou num comentário",
    icon: ChatsCircleIcon,
    logo: { name: "networks/instagram" },
    fields: [{ key: "contains", label: "Só quando o texto contém", type: "text", placeholder: "Deixe vazio para qualquer menção" }],
    defaults: { contains: "" },
    summary: (config) => (text(config.contains) ? `Menção com "${text(config.contains)}"` : "Qualquer menção"),
    outputs: ["next"],
  },
  "trigger.webhook": {
    kind: "trigger.webhook",
    category: "trigger",
    label: "Webhook recebido",
    description: "Quando outro sistema chama o endereço desta automação",
    icon: WebhooksLogoIcon,
    fields: [
      {
        key: "token",
        label: "Endereço",
        type: "text",
        hint: "Chame este endereço com POST e um corpo em JSON. Os campos chegam em {{entrada.campo}}. O código é gerado ao salvar.",
      },
    ],
    defaults: { token: "" },
    summary: (config) => (text(config.token) ? "POST no endereço da automação" : "Endereço gerado ao salvar"),
    outputs: ["next"],
  },
  "trigger.lead_created": simpleTrigger("trigger.lead_created", "Oportunidade criada", "Quando entra uma oportunidade nova no funil", TargetIcon, "Ao criar uma oportunidade"),
  "trigger.deal_stage_changed": {
    ...simpleTrigger("trigger.deal_stage_changed", "Oportunidade mudou de etapa", "Quando uma oportunidade anda no funil", KanbanIcon, "Ao mudar de etapa"),
    fields: [{ key: "stage", label: "Só quando entrar na etapa", type: "text", placeholder: "Deixe vazio para qualquer etapa" }],
    defaults: { stage: "" },
    summary: (config) => (text(config.stage) ? `Ao entrar em "${text(config.stage)}"` : "Ao mudar de etapa"),
  },
  "trigger.deal_won": simpleTrigger("trigger.deal_won", "Negócio ganho", "Quando uma oportunidade é marcada como ganha", TrophyIcon, "Ao ganhar um negócio"),
  "trigger.deal_lost": simpleTrigger("trigger.deal_lost", "Negócio perdido", "Quando uma oportunidade é marcada como perdida", ThumbsDownIcon, "Ao perder um negócio"),
  "trigger.quote_sent": simpleTrigger("trigger.quote_sent", "Orçamento enviado", "Quando um orçamento sai para o cliente", PaperPlaneTiltIcon, "Ao enviar um orçamento"),
  "trigger.quote_expiring": {
    ...simpleTrigger("trigger.quote_expiring", "Orçamento perto de vencer", "Alguns dias antes da validade de um orçamento sem resposta", ReceiptIcon, "Antes da validade"),
    fields: [{ key: "days", label: "Dias antes da validade", type: "number", min: 0, max: 30 }],
    defaults: { days: 2 },
    summary: (config) => `${plural(num(config.days, 2), "dia", "dias")} antes da validade`,
  },
  "trigger.project_created": simpleTrigger("trigger.project_created", "Projeto criado", "Quando um projeto novo começa", FolderPlusIcon, "Ao criar um projeto"),
  "trigger.project_completed": simpleTrigger("trigger.project_completed", "Projeto concluído", "Quando um projeto é marcado como concluído", BriefcaseIcon, "Ao concluir um projeto"),
  "trigger.task_overdue": simpleTrigger("trigger.task_overdue", "Tarefa atrasada", "Quando uma tarefa passa do prazo sem ser concluída", ClockCountdownIcon, "Ao passar do prazo"),
  "trigger.task_completed": simpleTrigger("trigger.task_completed", "Tarefa concluída", "Quando alguém conclui uma tarefa", ListChecksIcon, "Ao concluir uma tarefa"),
  "trigger.expense_due": {
    ...simpleTrigger("trigger.expense_due", "Despesa perto de vencer", "Alguns dias antes do vencimento de uma conta a pagar", WalletIcon, "Antes do vencimento"),
    fields: [{ key: "days", label: "Dias antes do vencimento", type: "number", min: 0, max: 30 }],
    defaults: { days: 2 },
    summary: (config) => `${plural(num(config.days, 2), "dia", "dias")} antes do vencimento`,
  },
  "trigger.nps_response": {
    ...simpleTrigger("trigger.nps_response", "Resposta de NPS", "Quando um cliente responde a pesquisa de satisfação", SmileyIcon, "Ao responder o NPS"),
    fields: [{ key: "maxScore", label: "Só notas até", type: "number", min: 0, max: 10, hint: "10 vale para qualquer nota; 6 pega só os detratores." }],
    defaults: { maxScore: 10 },
    summary: (config) => (num(config.maxScore, 10) >= 10 ? "Qualquer nota" : `Notas até ${num(config.maxScore, 10)}`),
  },
  "trigger.form_submitted": simpleTrigger("trigger.form_submitted", "Formulário respondido", "Quando alguém envia um formulário da casa", ClipboardTextIcon, "Ao receber uma resposta"),
  "trigger.approval_answered": simpleTrigger("trigger.approval_answered", "Aprovação respondida", "Quando o cliente aprova ou pede ajuste num envio", SealCheckIcon, "Ao responder a aprovação"),
  "logic.wait": {
    kind: "logic.wait",
    category: "logic",
    label: "Esperar",
    description: "Segura o fluxo por um tempo antes de seguir",
    icon: HourglassMediumIcon,
    fields: [
      { key: "amount", label: "Quanto tempo", type: "number", min: 1, max: 365 },
      {
        key: "unit",
        label: "Unidade",
        type: "select",
        options: [
          { value: "hours", label: "Horas" },
          { value: "days", label: "Dias" },
        ],
      },
    ],
    defaults: { amount: 3, unit: "days" },
    summary: (config) => {
      const amount = num(config.amount, 3);
      return config.unit === "hours" ? plural(amount, "hora", "horas") : plural(amount, "dia", "dias");
    },
    outputs: ["next"],
  },
  "logic.condition": {
    kind: "logic.condition",
    category: "logic",
    label: "Condição",
    description: "Segue por Sim ou por Não conforme um dado do evento",
    icon: ArrowsSplitIcon,
    fields: [
      { key: "field", label: "Olhar para", type: "select", options: conditionFields },
      { key: "operator", label: "Que", type: "select", options: conditionOperators },
      { key: "value", label: "Valor", type: "text", placeholder: "O valor de comparação", variables: true },
    ],
    defaults: { field: "contrato.situacao", operator: "not_equals", value: "assinado" },
    summary: (config) => {
      const field = labelOf(conditionFields, config.field) ?? "Campo";
      const operator = labelOf(conditionOperators, config.operator) ?? "é igual a";
      const needsValue = config.operator !== "empty" && config.operator !== "not_empty";
      return `${field} ${operator}${needsValue ? ` "${text(config.value, "vazio")}"` : ""}`;
    },
    outputs: ["yes", "no"],
  },
  "logic.filter": {
    kind: "logic.filter",
    category: "logic",
    label: "Filtro",
    description: "Só segue quando o dado do evento passa na regra; senão, o fluxo para aqui",
    icon: FunnelIcon,
    fields: [
      { key: "field", label: "Olhar para", type: "select", options: conditionFields },
      { key: "operator", label: "Que", type: "select", options: conditionOperators },
      { key: "value", label: "Valor", type: "text", placeholder: "O valor de comparação", variables: true, when: { key: "operator", equals: "equals|not_equals|contains|gt|lt" } },
    ],
    defaults: { field: "cliente.email", operator: "not_empty", value: "" },
    summary: (config) => {
      const field = labelOf(conditionFields, config.field) ?? "Campo";
      const operator = labelOf(conditionOperators, config.operator) ?? "é igual a";
      const needsValue = config.operator !== "empty" && config.operator !== "not_empty";
      return `Só se ${field.toLocaleLowerCase("pt-BR")} ${operator}${needsValue ? ` "${text(config.value, "vazio")}"` : ""}`;
    },
    outputs: ["next"],
  },
  "logic.noop": {
    kind: "logic.noop",
    category: "logic",
    label: "Não fazer nada",
    description: "Passa os dados adiante sem mexer: bom para organizar o desenho do fluxo",
    icon: ArrowRightIcon,
    fields: [],
    defaults: {},
    summary: () => "Segue sem fazer nada",
    outputs: ["next"],
  },
  "logic.stop_error": {
    kind: "logic.stop_error",
    category: "logic",
    label: "Parar com erro",
    description: "Encerra o fluxo e marca a execução como falha, com a sua mensagem",
    icon: StopCircleIcon,
    fields: [{ key: "message", label: "Mensagem do erro", type: "text", placeholder: "O cliente não tem e-mail", required: true, variables: true, hint: "Aparece no registro da execução." }],
    defaults: { message: "" },
    summary: (config) => (text(config.message) ? `"${text(config.message).slice(0, 50)}"` : "Sem mensagem"),
    outputs: [],
  },
  "data.set_fields": {
    kind: "data.set_fields",
    category: "data",
    label: "Editar campos",
    description: "Cria ou muda campos com valores fixos ou variáveis, como o Set do n8n",
    icon: PencilSimpleIcon,
    fields: [
      {
        key: "fields",
        label: "Campos",
        type: "pairs",
        required: true,
        variables: true,
        hint: "Cada campo fica em {{campos.nome}} para os passos seguintes. O nome vira letras, números e sublinhado.",
      },
    ],
    defaults: { fields: "saudacao=Oi, {{cliente.primeiro_nome}}!" },
    summary: (config) => {
      const names = parsePairs(config.fields).map((pair) => pair.name.trim()).filter(Boolean);
      return names.length === 0 ? "Nenhum campo" : names.length <= 2 ? names.join(", ") : `${names.slice(0, 2).join(", ")} e mais ${names.length - 2}`;
    },
    outputs: ["next"],
  },
  "data.date_time": {
    kind: "data.date_time",
    category: "data",
    label: "Data e hora",
    description: "Cria um campo com a data de agora, ou daqui a um tempo, no formato que quiser",
    icon: CalendarBlankIcon,
    fields: [
      {
        key: "operation",
        label: "Data",
        type: "select",
        options: [
          { value: "now", label: "Agora" },
          { value: "add", label: "Agora mais um tempo" },
          { value: "subtract", label: "Agora menos um tempo" },
        ],
      },
      { key: "amount", label: "Quanto", type: "number", min: 0, max: 3650, when: { key: "operation", equals: "add|subtract" } },
      {
        key: "unit",
        label: "Unidade",
        type: "select",
        options: [
          { value: "hours", label: "Horas" },
          { value: "days", label: "Dias" },
          { value: "weeks", label: "Semanas" },
          { value: "months", label: "Meses" },
        ],
        when: { key: "operation", equals: "add|subtract" },
      },
      {
        key: "format",
        label: "Formato",
        type: "select",
        options: [
          { value: "date", label: "06/12/2026" },
          { value: "long", label: "6 de dezembro de 2026" },
          { value: "datetime", label: "06/12/2026 14:30" },
          { value: "time", label: "14:30" },
          { value: "iso", label: "2026-12-06" },
        ],
      },
      { key: "name", label: "Nome do campo", type: "text", placeholder: "prazo", required: true, hint: "O valor fica em {{campos.nome}}, com o nome que você der." },
    ],
    defaults: { operation: "add", amount: 3, unit: "days", format: "date", name: "prazo" },
    summary: (config) => {
      const name = text(config.name, "campo");
      if (config.operation !== "add" && config.operation !== "subtract") return `${name}: agora`;
      const amount = num(config.amount, 0);
      const unit = config.unit === "hours" ? plural(amount, "hora", "horas") : config.unit === "weeks" ? plural(amount, "semana", "semanas") : config.unit === "months" ? plural(amount, "mês", "meses") : plural(amount, "dia", "dias");
      return `${name}: ${config.operation === "add" ? "daqui a" : "há"} ${unit}`;
    },
    outputs: ["next"],
  },
  "action.send_email": {
    kind: "action.send_email",
    category: "action",
    label: "Enviar e-mail",
    description: "Um e-mail no desenho da casa, com as variáveis do evento",
    icon: EnvelopeSimpleIcon,
    fields: emailFields,
    defaults: { to: "client", email: "", subject: "", body: "" },
    summary: emailSummary,
    outputs: ["next"],
  },
  "action.notify_team": {
    kind: "action.notify_team",
    category: "action",
    label: "Avisar a equipe",
    description: "Um aviso curto por e-mail para quem cuida da conta",
    icon: BellRingingIcon,
    fields: [{ key: "message", label: "Aviso", type: "textarea", placeholder: "O que a equipe precisa saber", variables: true }],
    defaults: { message: "" },
    summary: (config) => text(config.message, "Sem mensagem").split("\n")[0]!.slice(0, 80),
    outputs: ["next"],
  },
  "action.webhook": {
    kind: "action.webhook",
    category: "action",
    label: "Chamar webhook",
    description: "Manda os dados do evento para um endereço externo (n8n, Make, Zapier)",
    icon: WebhooksLogoIcon,
    fields: [
      { key: "url", label: "Endereço", type: "url", placeholder: "https://" },
      {
        key: "method",
        label: "Método",
        type: "select",
        options: [
          { value: "POST", label: "POST" },
          { value: "PUT", label: "PUT" },
        ],
      },
      ...authFields,
    ],
    defaults: { url: "", method: "POST", auth: "none", credentialId: "" },
    summary: (config) => {
      const url = text(config.url);
      if (!url) return "Sem endereço";
      try {
        return `${text(config.method, "POST")} ${new URL(url).host}`;
      } catch {
        return url.slice(0, 60);
      }
    },
    outputs: ["next"],
  },
  "action.http_request": {
    kind: "action.http_request",
    category: "action",
    label: "Requisição HTTP",
    description: "Chama qualquer API: método, cabeçalhos e corpo do seu jeito",
    icon: GlobeIcon,
    fields: [
      {
        key: "method",
        label: "Método",
        type: "select",
        options: ["GET", "POST", "PUT", "PATCH", "DELETE"].map((method) => ({ value: method, label: method })),
      },
      { key: "url", label: "Endereço", type: "url", placeholder: "https://api.exemplo.com/recurso", required: true, variables: true, hint: "Só HTTPS e endereço público; redirecionamento não é seguido." },
      ...authFields,
      { key: "headers", label: "Cabeçalhos", type: "textarea", placeholder: "Authorization: Bearer seu-token\nX-Origem: specular", variables: true, hint: "Um por linha, no formato Nome: valor." },
      { key: "body", label: "Corpo (JSON)", type: "textarea", placeholder: '{"cliente": "{{cliente.nome}}"}', variables: true, hint: "Vazio manda os dados do evento. Não vale em GET.", when: { key: "method", equals: "POST|PUT|PATCH|DELETE" } },
    ],
    defaults: { method: "POST", url: "", auth: "none", credentialId: "", headers: "", body: "" },
    summary: (config) => {
      const url = text(config.url);
      if (!url) return "Sem endereço";
      try {
        return `${text(config.method, "POST")} ${new URL(url.replace(/\{\{[^}]*\}\}/g, "x")).host}`;
      } catch {
        return url.slice(0, 60);
      }
    },
    outputs: ["next"],
  },
  "action.create_task": {
    kind: "action.create_task",
    category: "action",
    label: "Criar tarefa",
    description: "Abre uma tarefa no quadro da equipe",
    icon: CheckSquareIcon,
    fields: [
      { key: "title", label: "Título", type: "text", placeholder: "Ligar para {{cliente.nome}}", required: true, variables: true },
      { key: "notes", label: "Descrição", type: "textarea", placeholder: "O que precisa ser feito", variables: true },
      { key: "dueInDays", label: "Prazo, em dias", type: "number", min: 0, max: 365, hint: "0 é hoje." },
      {
        key: "priority",
        label: "Prioridade",
        type: "select",
        options: [
          { value: "low", label: "Baixa" },
          { value: "normal", label: "Normal" },
          { value: "high", label: "Alta" },
          { value: "urgent", label: "Urgente" },
        ],
      },
    ],
    defaults: { title: "Falar com {{cliente.nome}}", notes: "", dueInDays: 1, priority: "normal" },
    summary: (config) => `"${text(config.title, "Sem título")}", ${num(config.dueInDays, 1) === 0 ? "para hoje" : `em ${plural(num(config.dueInDays, 1), "dia", "dias")}`}`,
    outputs: ["next"],
  },
  "action.app_notification": {
    kind: "action.app_notification",
    category: "action",
    label: "Aviso no sistema",
    description: "Manda um aviso para o sino de quem é da equipe",
    icon: BellRingingIcon,
    fields: [
      {
        key: "audience",
        label: "Para quem",
        type: "select",
        options: [
          { value: "admins", label: "Dono e administradores" },
          { value: "everyone", label: "Toda a equipe" },
        ],
      },
      { key: "title", label: "Título", type: "text", placeholder: "Nova mensagem de {{mensagem.nome}}", required: true, variables: true },
      { key: "message", label: "Mensagem", type: "textarea", placeholder: "O que aconteceu", variables: true },
    ],
    defaults: { audience: "admins", title: "Automação: algo aconteceu", message: "" },
    summary: (config) => `Para ${config.audience === "everyone" ? "toda a equipe" : "dono e administradores"}`,
    outputs: ["next"],
  },
  "action.whatsapp_message": {
    kind: "action.whatsapp_message",
    category: "action",
    label: "Enviar no WhatsApp",
    description: "Manda uma notificação de mão única pelo WhatsApp da equipe, como um lembrete de cobrança",
    icon: ChatsCircleIcon,
    logo: { name: "networks/whatsapp" },
    fields: [
      { key: "to", label: "Para quem", type: "select", options: chatRecipients },
      { key: "phone", label: "Número", type: "text", placeholder: "(11) 99999-9999", when: { key: "to", equals: "custom" } },
      { key: "message", label: "Mensagem", type: "textarea", placeholder: "Escreva a mensagem.", variables: true, required: true },
    ],
    defaults: { to: "client", phone: "", message: "Oi, {{cliente.primeiro_nome}}! Passando para avisar que..." },
    summary: (config) => `Para ${config.to === "custom" ? text(config.phone, "outro número") : config.to === "client" || !config.to ? "o cliente" : "quem mandou"}`,
    outputs: ["next"],
  },
  "action.instagram_message": {
    kind: "action.instagram_message",
    category: "action",
    label: "Responder no Instagram",
    description: "Responde a conversa no direct do Instagram",
    icon: ChatsCircleIcon,
    logo: { name: "networks/instagram" },
    fields: [{ key: "message", label: "Mensagem", type: "textarea", placeholder: "Escreva a resposta.", variables: true, required: true, hint: "Vai para quem mandou o direct, dentro da janela de 24 horas do Instagram." }],
    defaults: { message: "Oi, {{mensagem.nome}}! Obrigado pela mensagem." },
    summary: (config) => (text(config.message) ? `"${text(config.message).slice(0, 40)}"` : "Sem mensagem"),
    outputs: ["next"],
  },
  /* As respostas a um comentário do Instagram (2026-12-13), para os gatilhos de comentário, de live e de menção. */
  "action.instagram_comment_reply": {
    kind: "action.instagram_comment_reply",
    category: "action",
    label: "Responder comentário",
    description: "Publica uma resposta embaixo do comentário, à vista de todos",
    icon: ChatsCircleIcon,
    logo: { name: "networks/instagram" },
    fields: [{ key: "message", label: "Resposta pública", type: "textarea", placeholder: "Escreva a resposta.", variables: true, required: true, hint: "Aparece embaixo do comentário. Em live, a Meta pode não aceitar a resposta pública: use a privada." }],
    defaults: { message: "Oi, @{{comentario.usuario}}! Te chamei no direct com os detalhes." },
    summary: (config) => (text(config.message) ? `"${text(config.message).slice(0, 40)}"` : "Sem resposta"),
    outputs: ["next"],
  },
  "action.instagram_private_reply": {
    kind: "action.instagram_private_reply",
    category: "action",
    label: "Resposta privada ao comentário",
    description: "Manda um direct para quem comentou, preso ao comentário",
    icon: ChatsCircleIcon,
    logo: { name: "networks/instagram" },
    fields: [{ key: "message", label: "Mensagem no direct", type: "textarea", placeholder: "Escreva a mensagem.", variables: true, required: true, hint: "A Meta aceita uma resposta privada por comentário, até sete dias depois dele. Em live, só enquanto a transmissão está no ar." }],
    defaults: { message: "Oi, {{comentario.usuario}}! Vi o seu comentário e vim te responder por aqui." },
    summary: (config) => (text(config.message) ? `"${text(config.message).slice(0, 40)}"` : "Sem mensagem"),
    outputs: ["next"],
  },
  /* Passar para humano (2026-12-09, exigência da análise da Meta): a conversa sai da automação, a pessoa recebe a
     mensagem de que um atendente vai continuar e a equipe é avisada. Até alguém devolver pela caixa de entrada, as
     automações não respondem mais aquela conversa. */
  "action.human_handoff": {
    kind: "action.human_handoff",
    category: "action",
    label: "Passar para humano",
    description: "Tira a conversa da automação e avisa a equipe para uma pessoa continuar o atendimento",
    icon: HeadsetIcon,
    fields: [
      { key: "message", label: "Mensagem para o contato", type: "textarea", placeholder: "Um atendente vai continuar por aqui.", variables: true, hint: "Vai pelo mesmo canal da conversa. Deixe vazio para não mandar nada." },
      { key: "reason", label: "Motivo para a equipe", type: "text", placeholder: "Pediu para falar com uma pessoa" },
      { key: "audience", label: "Avisar", type: "select", options: [{ value: "admins", label: "Dono e administradores" }, { value: "everyone", label: "Toda a equipe" }] },
    ],
    defaults: { message: "Oi, {{mensagem.nome}}! Um atendente da equipe vai continuar a conversa por aqui.", reason: "Pediu para falar com uma pessoa", audience: "everyone" },
    summary: (config) => (text(config.reason) ? `Motivo: ${text(config.reason).slice(0, 40)}` : "Passa a conversa para a equipe"),
    outputs: ["next"],
  },
};

export const nodeKinds = Object.keys(nodeCatalog) as NodeKind[];

/**
 * Os passos que nascem ou agem dentro da Specular (2026-12-06, a pedido: "tudo que for do Specular terá a logo da
 * Specular no nodo, menorzinha, para sempre informar de onde se trata"): os eventos da casa e o que o fluxo faz nela
 * (tarefa, aviso no sino e os e-mails que saem em nome da equipe). O nó, o leque e a janela mostram a marca neles.
 */
const specularKinds = new Set<NodeKind>([
  "trigger.client_created",
  "trigger.quote_approved",
  "trigger.contract_sent",
  "trigger.contract_signed",
  "trigger.invoice_due",
  "trigger.invoice_overdue",
  "trigger.payment_received",
  "action.create_task",
  "action.app_notification",
  "action.send_email",
  "action.notify_team",
  "trigger.lead_created",
  "trigger.deal_stage_changed",
  "trigger.deal_won",
  "trigger.deal_lost",
  "trigger.quote_sent",
  "trigger.quote_expiring",
  "trigger.project_created",
  "trigger.project_completed",
  "trigger.task_overdue",
  "trigger.task_completed",
  "trigger.expense_due",
  "trigger.nps_response",
  "trigger.form_submitted",
  "trigger.approval_answered",
]);

export const isSpecular = (kind: NodeKind) => specularKinds.has(kind);

/**
 * As configurações que todo passo tem, na aba Configurações da janela (2026-12-06, no modelo das do n8n): tentar de
 * novo se falhar, com tentativas e espera; o que fazer se der erro; e as notas, que podem aparecer no quadro.
 */
export const settingsFields: FieldSpec[] = [
  { key: "retryOnFail", label: "Tentar de novo se falhar", type: "boolean", hint: "Repete o passo quando ele falha, antes de desistir." },
  { key: "maxTries", label: "Tentativas, no total", type: "number", min: 2, max: 5, when: { key: "retryOnFail", equals: "true" } },
  { key: "waitBetweenTries", label: "Espera entre tentativas, em segundos", type: "number", min: 0, max: 10, when: { key: "retryOnFail", equals: "true" } },
  {
    key: "onError",
    label: "Se der erro",
    type: "select",
    options: [
      { value: "stop", label: "Parar este caminho do fluxo" },
      { value: "continue", label: "Seguir para o próximo passo" },
    ],
    hint: "Com seguir, o passo falho fica registrado e o fluxo continua.",
  },
  { key: "notes", label: "Notas", type: "textarea", placeholder: "Anotações sobre este passo, para a equipe" },
  { key: "notesInFlow", label: "Mostrar a nota no quadro", type: "boolean", hint: "A nota aparece embaixo do nome do passo." },
];

/** O que falta para o passo rodar: os obrigatórios vazios e os endereços e e-mails que não valem. */
export function nodeIssues(kind: NodeKind, config: NodeConfig): string[] {
  const spec = nodeCatalog[kind];
  const issues: string[] = [];
  for (const field of spec.fields) {
    if (field.when && !field.when.equals.split("|").includes(String(config[field.when.key] ?? ""))) continue;
    const value = typeof config[field.key] === "string" ? String(config[field.key]).trim() : config[field.key];
    if (field.required && (value === undefined || value === "")) {
      issues.push(field.type === "credential" ? "Escolha a credencial, ou crie uma." : `Preencha "${field.label}".`);
      continue;
    }
    if (typeof value === "string" && value && !value.includes("{{")) {
      if (field.type === "url" && !/^https:\/\/[^\s]+$/i.test(value)) issues.push(`"${field.label}" precisa ser um endereço https.`);
      if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) issues.push(`"${field.label}" não é um e-mail válido.`);
    }
  }
  return issues;
}

/** O campo aparece com esta configuração: o `when` aceita um valor ou vários separados por barra. */
export const fieldVisible = (field: FieldSpec, config: NodeConfig) => !field.when || field.when.equals.split("|").includes(String(config[field.when.key] ?? ""));

export const nodesOf = (category: NodeCategory) => nodeKinds.filter((kind) => nodeCatalog[kind].category === category).map((kind) => nodeCatalog[kind]);

export const isTrigger = (kind: NodeKind) => nodeCatalog[kind].category === "trigger";

/** O nome do gatilho em palavras, para o registro da execução ("Contrato assinado"). */
export const triggerLabel = (kind: NodeKind) => nodeCatalog[kind].label;

/** O nome de um passo: o que a pessoa deu, ou o do catálogo. */
export const nodeTitle = (node: { kind: NodeKind; title?: string }) => node.title?.trim() || nodeCatalog[node.kind].label;

/**
 * Os grupos do leque lateral do editor (2026-12-06, no desenho do painel de nós do n8n): cada linha abre a lista dos
 * passos dela. As integrações levam a logo real do serviço; o resto, o glifo. A ordem é a do painel.
 */
export type NodeGroup = { id: string; label: string; description: string; icon: Icon; logo?: { name: string; mono?: boolean }; /** O grupo é da casa: leva a marca da Specular no lugar do glifo. */ specular?: boolean; kinds: NodeKind[] };

export const triggerGroups: NodeGroup[] = [
  { id: "manual", label: "Disparo manual", description: "Roda quando alguém clica em Testar fluxo. Bom para começar", icon: HandTapIcon, kinds: ["trigger.manual"] },
  {
    id: "app",
    label: "Clientes e cobranças",
    description: "Cliente cadastrado, cobrança vencendo ou vencida, pagamento recebido",
    icon: LightningIcon,
    specular: true,
    kinds: ["trigger.client_created", "trigger.invoice_due", "trigger.invoice_overdue", "trigger.payment_received"],
  },
  { id: "crm", label: "Funil de vendas", description: "Oportunidade criada, mudou de etapa, ganha ou perdida", icon: KanbanIcon, specular: true, kinds: ["trigger.lead_created", "trigger.deal_stage_changed", "trigger.deal_won", "trigger.deal_lost"] },
  { id: "deals", label: "Orçamentos e contratos", description: "Orçamento enviado, aprovado ou vencendo; contrato enviado ou assinado", icon: ReceiptIcon, specular: true, kinds: ["trigger.quote_sent", "trigger.quote_approved", "trigger.quote_expiring", "trigger.contract_sent", "trigger.contract_signed"] },
  { id: "work", label: "Projetos e tarefas", description: "Projeto criado ou concluído, tarefa atrasada ou concluída", icon: BriefcaseIcon, specular: true, kinds: ["trigger.project_created", "trigger.project_completed", "trigger.task_overdue", "trigger.task_completed"] },
  { id: "finance", label: "Financeiro", description: "Despesa perto de vencer", icon: WalletIcon, specular: true, kinds: ["trigger.expense_due"] },
  { id: "feedback", label: "Satisfação e formulários", description: "Resposta de NPS, formulário respondido, aprovação respondida", icon: SmileyIcon, specular: true, kinds: ["trigger.nps_response", "trigger.form_submitted", "trigger.approval_answered"] },
  { id: "instagram", label: "Instagram", description: "Direct recebido, comentário em publicação ou em live, menção ao perfil", icon: ChatsCircleIcon, logo: { name: "networks/instagram" }, kinds: ["trigger.instagram_message", "trigger.instagram_comment", "trigger.instagram_live_comment", "trigger.instagram_mention"] },
  { id: "schedule", label: "Agendamento", description: "Todo dia, toda semana ou todo mês, num horário", icon: ClockCountdownIcon, kinds: ["trigger.schedule"] },
  { id: "webhook", label: "Webhook recebido", description: "Quando outro sistema chama o endereço da automação", icon: WebhooksLogoIcon, kinds: ["trigger.webhook"] },
];

/* Os grupos dos passos, na ordem e nos nomes do painel do n8n: ação num app, transformar dados, fluxo e núcleo. */
export const stepGroups: NodeGroup[] = [
  {
    id: "app",
    label: "Ação num app",
    description: "Notificação no WhatsApp, e-mail, tarefa e aviso no sistema",
    icon: LightningIcon,
    kinds: ["action.whatsapp_message", "action.human_handoff", "action.send_email", "action.notify_team", "action.create_task", "action.app_notification"],
  },
  { id: "instagram", label: "Instagram", description: "Responder o direct, responder o comentário em público ou em privado", icon: ChatsCircleIcon, logo: { name: "networks/instagram" }, kinds: ["action.instagram_message", "action.instagram_comment_reply", "action.instagram_private_reply"] },
  { id: "data", label: "Transformar dados", description: "Criar e ajustar campos, datas e horários", icon: PencilSimpleIcon, kinds: ["data.set_fields", "data.date_time"] },
  { id: "flow", label: "Fluxo", description: "Decidir o caminho, filtrar, esperar e parar", icon: ArrowsSplitIcon, kinds: ["logic.condition", "logic.filter", "logic.wait", "logic.noop", "logic.stop_error"] },
  { id: "core", label: "Núcleo", description: "Chamar uma API ou mandar o evento para outro sistema", icon: GlobeIcon, kinds: ["action.http_request", "action.webhook"] },
];

/* Chaves que não são campo de um passo, mas que todo passo pode ter: desligado no quadro e os nomes antigos das
   configurações, que os fluxos salvos antes de 2026-12-06 ainda usam. */
const extraKeys: Record<string, "boolean" | "number"> = { disabled: "boolean", retries: "number", continueOnFail: "boolean" };

/**
 * A configuração de um passo como o servidor grava (2026-12-06, integridade): só as chaves que o catálogo conhece para
 * aquele passo, as configurações comuns e as extras; texto aparado no teto, número preso no mínimo e no máximo do
 * campo, escolha só entre as opções (senão, a padrão) e sim/não só booleano. O que sobra é descartado, então nada
 * estranho chega ao motor, e o que falta volta com o padrão do catálogo.
 */
export function sanitizeConfig(kind: NodeKind, config: NodeConfig, textLimit = 4000): NodeConfig {
  const spec = nodeCatalog[kind];
  const clean: NodeConfig = { ...spec.defaults };
  for (const field of [...spec.fields, ...settingsFields]) {
    const value = config[field.key];
    if (value === undefined) continue;
    if (field.type === "boolean") {
      if (typeof value === "boolean") clean[field.key] = value;
    } else if (field.type === "number") {
      const number = typeof value === "number" ? value : Number(value);
      if (Number.isFinite(number)) clean[field.key] = Math.min(field.max ?? 1_000_000, Math.max(field.min ?? 0, Math.trunc(number)));
    } else if (field.type === "select") {
      if (field.options?.some((option) => option.value === value)) clean[field.key] = String(value);
    } else if (typeof value === "string" || typeof value === "number") {
      clean[field.key] = String(value).slice(0, textLimit);
    }
  }
  for (const [key, type] of Object.entries(extraKeys)) {
    const value = config[key];
    if (type === "boolean" && typeof value === "boolean") clean[key] = value;
    if (type === "number" && typeof value === "number" && Number.isFinite(value)) clean[key] = Math.min(3, Math.max(0, Math.trunc(value)));
  }
  return clean;
}
