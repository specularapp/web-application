import { cloneWithIds } from "./email-blocks";
import { emailModels } from "./email-models";
import type { ContactList, EmailCampaign, EmailData, EmailStats, EmailTemplate } from "./types";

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

export const sampleEmailTemplates: EmailTemplate[] = emailModels(SENDER);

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
    doc: cloneWithIds(base.doc),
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
