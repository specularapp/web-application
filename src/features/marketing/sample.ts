import type {
  ContactList,
  EmailBlock,
  EmailCampaign,
  EmailData,
  EmailHue,
  EmailStats,
  EmailTemplate,
} from "./types";

/*
 * Dados de exemplo do marketing de um estúdio de desenvolvimento e design. Servem só à interface enquanto o
 * domínio não existe no banco: quando existir, as páginas trocam estas constantes pelas consultas.
 */

const SENDER = { name: "Estúdio Linha", email: "contato@estudiolinha.com.br" };

export const sampleContactLists: ContactList[] = [
  { id: "lst-clientes", name: "Clientes ativos", description: "Quem tem projeto ou manutenção em andamento", count: 86, kind: "lista" },
  { id: "lst-leads", name: "Leads do site", description: "Pediram orçamento pelo site nos últimos 90 dias", count: 412, kind: "segmento" },
  { id: "lst-news", name: "Newsletter do estúdio", description: "Assinaram a newsletter no site ou no portfólio", count: 1840, kind: "lista" },
  { id: "lst-inativos", name: "Clientes sem projeto há 6 meses", description: "Já fecharam com o estúdio e estão parados", count: 54, kind: "segmento" },
  { id: "lst-parceiros", name: "Agências parceiras", description: "Agências que terceirizam desenvolvimento", count: 38, kind: "lista" },
  { id: "lst-webinar", name: "Inscritos no webinar", description: "Inscritos no webinar de UX para e-commerce", count: 267, kind: "lista" },
];

let blockCounter = 0;
const id = () => `blk-${(blockCounter += 1)}`;
const heading = (text: string): EmailBlock => ({ id: id(), kind: "heading", text });
const text = (value: string): EmailBlock => ({ id: id(), kind: "text", text: value });
const button = (label: string, href: string): EmailBlock => ({ id: id(), kind: "button", label, href });
const image = (caption: string): EmailBlock => ({ id: id(), kind: "image", caption });
const list = (items: string[]): EmailBlock => ({ id: id(), kind: "list", items });
const quote = (value: string, author: string): EmailBlock => ({ id: id(), kind: "quote", text: value, author });
const divider = (): EmailBlock => ({ id: id(), kind: "divider" });

export const sampleEmailTemplates: EmailTemplate[] = [
  {
    id: "tpl-proposta",
    name: "Follow-up de proposta",
    description: "Lembrete gentil para quem recebeu a proposta e ainda não respondeu",
    category: "relacionamento",
    hue: "blue",
    subject: "{{primeiro_nome}}, ficou alguma dúvida sobre a proposta?",
    preheader: "Posso ajustar escopo, prazo ou forma de pagamento",
    custom: true,
    blocks: [
      heading("Ficou alguma dúvida, {{primeiro_nome}}?"),
      text("Mandei a proposta do projeto na semana passada e queria saber se está tudo claro. Se precisar, ajusto o escopo, o prazo ou a forma de pagamento."),
      button("Rever a proposta", "https://estudiolinha.com.br/proposta"),
      text("Um abraço,\nMarina, do Estúdio Linha"),
    ],
  },
  {
    id: "tpl-boas-vindas",
    name: "Boas-vindas ao novo cliente",
    description: "Primeiro e-mail depois do contrato assinado, com os próximos passos",
    category: "boas-vindas",
    hue: "green",
    subject: "Bem-vindo ao Estúdio Linha, {{primeiro_nome}}",
    preheader: "Os próximos passos do seu projeto",
    blocks: [
      image("Equipe do estúdio"),
      heading("Que bom ter você aqui, {{primeiro_nome}}"),
      text("O contrato está assinado e o projeto da {{empresa}} já tem lugar na nossa agenda. Veja o que acontece nas próximas duas semanas:"),
      list(["Reunião de kickoff para alinhar objetivos", "Acesso ao painel de aprovações", "Primeira entrega de wireframes em 10 dias úteis"]),
      button("Marcar o kickoff", "https://estudiolinha.com.br/agenda"),
    ],
  },
  {
    id: "tpl-newsletter",
    name: "Newsletter mensal",
    description: "Novidades do estúdio, um artigo em destaque e os cases do mês",
    category: "newsletter",
    hue: "blue",
    subject: "O que aprendemos este mês sobre sites que vendem",
    preheader: "Um artigo, dois cases e uma ferramenta que mudou nosso fluxo",
    blocks: [
      heading("Linha do mês"),
      text("Oi, {{primeiro_nome}}! Separamos o que mais deu resultado nos projetos deste mês."),
      image("Artigo em destaque"),
      heading("Cinco ajustes que aumentam a conversão de uma landing page"),
      text("Do tamanho do formulário à prova social acima da dobra: o que testamos em doze projetos e o que ficou."),
      button("Ler o artigo", "https://estudiolinha.com.br/blog/conversao"),
      divider(),
      list(["Case: novo site da Clínica Vitta", "Ferramenta: como usamos o Figma Dev Mode", "Agenda: webinar de UX para e-commerce"]),
    ],
  },
  {
    id: "tpl-case",
    name: "Lançamento de case",
    description: "Mostra um projeto entregue com resultado e depoimento",
    category: "newsletter",
    hue: "purple",
    subject: "Case: como dobramos os agendamentos da Clínica Vitta",
    preheader: "Do diagnóstico ao app no ar em 9 semanas",
    blocks: [
      image("Telas do app da Clínica Vitta"),
      heading("Agendamentos online cresceram 112%"),
      text("A Clínica Vitta perdia pacientes no telefone. Desenhamos um app de agendamento com lembretes automáticos e integração com a agenda da recepção."),
      quote("Hoje metade das consultas é marcada pelo app, fora do horário comercial.", "Dra. Paula Rezende, Clínica Vitta"),
      button("Ver o case completo", "https://estudiolinha.com.br/cases/vitta"),
    ],
  },
  {
    id: "tpl-manutencao",
    name: "Oferta de manutenção",
    description: "Pacote de manutenção com condição especial e prazo",
    category: "oferta",
    hue: "orange",
    subject: "Seu site em dia o ano inteiro, com 30% de desconto",
    preheader: "Condição válida até sexta para clientes do estúdio",
    blocks: [
      heading("Manutenção sem susto"),
      text("Atualizações de segurança, backup diário, ajustes de conteúdo e relatório mensal de desempenho. Tudo num plano só."),
      list(["Até 6 horas de ajustes por mês", "Monitoramento de queda 24 horas", "Relatório de velocidade e SEO"]),
      button("Quero o plano com desconto", "https://estudiolinha.com.br/manutencao"),
      text("Condição válida até sexta-feira para clientes ativos."),
    ],
  },
  {
    id: "tpl-depoimento",
    name: "Pedido de depoimento",
    description: "Pede uma avaliação curta depois da entrega do projeto",
    category: "relacionamento",
    hue: "pink",
    subject: "{{primeiro_nome}}, como foi trabalhar com a gente?",
    preheader: "Leva dois minutos e ajuda muito o estúdio",
    blocks: [
      heading("Seu projeto está no ar"),
      text("Foi muito bom construir isso com a {{empresa}}. Se puder contar em poucas linhas como foi a experiência, a sua opinião ajuda outras empresas a nos conhecerem."),
      button("Deixar o depoimento", "https://estudiolinha.com.br/depoimento"),
    ],
  },
  {
    id: "tpl-webinar",
    name: "Convite para webinar",
    description: "Convite com data, pauta e inscrição",
    category: "evento",
    hue: "teal",
    subject: "Webinar gratuito: UX que vende no e-commerce",
    preheader: "Quinta, 19h, ao vivo e com perguntas no fim",
    blocks: [
      image("Chamada do webinar"),
      heading("UX que vende no e-commerce"),
      text("Uma hora ao vivo com a nossa equipe de design mostrando os padrões de checkout que mais converteram em 2026."),
      list(["Quinta-feira, 30 de outubro, às 19h", "Online e gratuito", "Gravação para os inscritos"]),
      button("Garantir a minha vaga", "https://estudiolinha.com.br/webinar"),
    ],
  },
  {
    id: "tpl-simples",
    name: "E-mail simples",
    description: "Texto direto, sem imagem, como um e-mail pessoal",
    category: "simples",
    hue: "indigo",
    subject: "Uma novidade do estúdio",
    preheader: "",
    blocks: [text("Oi, {{primeiro_nome}}!"), text("Escreva aqui o seu recado."), text("Um abraço,\nEquipe Estúdio Linha")],
  },
];

const template = (templateId: string) => sampleEmailTemplates.find((item) => item.id === templateId) ?? sampleEmailTemplates[0];

const stats = (recipients: number, deliveredShare: number, opensShare: number, clicksShare: number, unsubscribes: number, spam: number, links: [string, string, number][]): EmailStats => {
  const delivered = Math.round(recipients * deliveredShare);
  const opens = Math.round(delivered * opensShare);
  const clicks = Math.round(delivered * clicksShare);
  const curve = [0.28, 0.17, 0.14, 0.1, 0.08, 0.09, 0.09, 0.05];
  return {
    recipients,
    delivered,
    opens,
    clicks,
    bounces: recipients - delivered,
    unsubscribes,
    spam,
    links: links.map(([label, url, share]) => ({ label, url, clicks: Math.round(clicks * share) })),
    hourly: curve.map((share) => Math.round(opens * share)),
  };
};

const campaign = (
  input: Pick<EmailCampaign, "id" | "name" | "status" | "audience" | "updatedAt" | "createdBy"> & {
    templateId: string;
    subject?: string;
    sentAt?: string;
    scheduledAt?: string;
    stats?: EmailStats;
    hue?: EmailHue;
  },
): EmailCampaign => {
  const base = template(input.templateId);
  return {
    id: input.id,
    name: input.name,
    subject: input.subject ?? base.subject,
    preheader: base.preheader,
    fromName: SENDER.name,
    fromEmail: SENDER.email,
    audience: input.audience,
    status: input.status,
    scheduledAt: input.scheduledAt ?? null,
    sentAt: input.sentAt ?? null,
    updatedAt: input.updatedAt,
    createdBy: input.createdBy,
    templateId: base.id,
    hue: input.hue ?? base.hue,
    blocks: base.blocks.map((block) => ({ ...block, id: `${input.id}-${block.id}` })),
    stats: input.stats ?? null,
  };
};

export const sampleEmailCampaigns: EmailCampaign[] = [
  campaign({
    id: "em-01",
    name: "Newsletter de outubro",
    status: "sent",
    audience: ["lst-news"],
    templateId: "tpl-newsletter",
    sentAt: "2026-10-02T13:00:00.000Z",
    updatedAt: "2026-10-02T12:41:00.000Z",
    createdBy: "Marina Costa",
    stats: stats(1812, 0.982, 0.395, 0.049, 6, 1, [
      ["Ler o artigo", "https://estudiolinha.com.br/blog/conversao", 0.54],
      ["Case: Clínica Vitta", "https://estudiolinha.com.br/cases/vitta", 0.27],
      ["Inscrição no webinar", "https://estudiolinha.com.br/webinar", 0.19],
    ]),
  }),
  campaign({
    id: "em-02",
    name: "Case: app da Clínica Vitta",
    status: "sent",
    audience: ["lst-news", "lst-leads"],
    templateId: "tpl-case",
    sentAt: "2026-10-14T14:30:00.000Z",
    updatedAt: "2026-10-14T13:58:00.000Z",
    createdBy: "Bianca Lima",
    stats: stats(2028, 0.976, 0.421, 0.067, 9, 2, [
      ["Ver o case completo", "https://estudiolinha.com.br/cases/vitta", 0.78],
      ["Falar com o estúdio", "https://estudiolinha.com.br/contato", 0.22],
    ]),
  }),
  campaign({
    id: "em-03",
    name: "Pacote de manutenção com desconto",
    status: "sent",
    audience: ["lst-clientes", "lst-inativos"],
    templateId: "tpl-manutencao",
    sentAt: "2026-10-20T12:00:00.000Z",
    updatedAt: "2026-10-20T11:20:00.000Z",
    createdBy: "Thiago Alves",
    stats: stats(124, 0.992, 0.613, 0.145, 1, 0, [["Quero o plano com desconto", "https://estudiolinha.com.br/manutencao", 1]]),
  }),
  campaign({
    id: "em-04",
    name: "Convite: webinar de UX para e-commerce",
    status: "sent",
    audience: ["lst-news", "lst-leads"],
    templateId: "tpl-webinar",
    sentAt: "2026-09-24T15:00:00.000Z",
    updatedAt: "2026-09-24T14:12:00.000Z",
    createdBy: "Bianca Lima",
    stats: stats(2014, 0.979, 0.366, 0.081, 12, 3, [["Garantir a minha vaga", "https://estudiolinha.com.br/webinar", 1]]),
  }),
  campaign({
    id: "em-05",
    name: "Newsletter de setembro",
    status: "sent",
    audience: ["lst-news"],
    templateId: "tpl-newsletter",
    subject: "Três sites que redesenhamos e o que mudou nos números",
    sentAt: "2026-09-03T13:00:00.000Z",
    updatedAt: "2026-09-03T12:30:00.000Z",
    createdBy: "Marina Costa",
    stats: stats(1764, 0.98, 0.341, 0.038, 8, 2, [
      ["Ler o artigo", "https://estudiolinha.com.br/blog/redesign", 0.61],
      ["Ver os cases", "https://estudiolinha.com.br/cases", 0.39],
    ]),
  }),
  campaign({
    id: "em-06",
    name: "Pedido de depoimento do trimestre",
    status: "sent",
    audience: ["lst-clientes"],
    templateId: "tpl-depoimento",
    sentAt: "2026-09-30T17:00:00.000Z",
    updatedAt: "2026-09-30T16:40:00.000Z",
    createdBy: "Marina Costa",
    stats: stats(86, 1, 0.71, 0.27, 0, 0, [["Deixar o depoimento", "https://estudiolinha.com.br/depoimento", 1]]),
  }),
  campaign({
    id: "em-07",
    name: "Lembrete: webinar começa amanhã",
    status: "scheduled",
    audience: ["lst-webinar"],
    templateId: "tpl-webinar",
    subject: "Amanhã às 19h: UX que vende no e-commerce",
    scheduledAt: "2026-10-29T12:00:00.000Z",
    updatedAt: "2026-10-23T18:05:00.000Z",
    createdBy: "Bianca Lima",
  }),
  campaign({
    id: "em-08",
    name: "Newsletter de novembro",
    status: "scheduled",
    audience: ["lst-news"],
    templateId: "tpl-newsletter",
    subject: "Novembro no estúdio: design system em 3 semanas",
    scheduledAt: "2026-11-04T13:00:00.000Z",
    updatedAt: "2026-10-24T20:15:00.000Z",
    createdBy: "Marina Costa",
  }),
  campaign({
    id: "em-09",
    name: "Reativação: novidades do estúdio",
    status: "draft",
    audience: ["lst-inativos"],
    templateId: "tpl-simples",
    subject: "Faz tempo, {{primeiro_nome}}! Olha o que mudou por aqui",
    updatedAt: "2026-10-24T15:32:00.000Z",
    createdBy: "Thiago Alves",
  }),
  campaign({
    id: "em-10",
    name: "Boas-vindas: Padaria Grão Fino",
    status: "draft",
    audience: [],
    templateId: "tpl-boas-vindas",
    updatedAt: "2026-10-22T10:08:00.000Z",
    createdBy: "Rafael Souza",
  }),
  campaign({
    id: "em-11",
    name: "Redesign para agências parceiras",
    status: "draft",
    audience: ["lst-parceiros"],
    templateId: "tpl-manutencao",
    subject: "Terceirize o front-end dos seus clientes com prazo garantido",
    hue: "purple",
    updatedAt: "2026-10-19T09:44:00.000Z",
    createdBy: "Thiago Alves",
  }),
];

export const sampleEmailData: EmailData = {
  campaigns: sampleEmailCampaigns,
  templates: sampleEmailTemplates,
  lists: sampleContactLists,
  sender: SENDER,
  author: "Marina Costa",
};
