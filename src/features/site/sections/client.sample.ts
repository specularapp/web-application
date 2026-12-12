import { findTemplate } from "@/features/contracts/templates";
import type { Contract, DocNode } from "@/features/contracts/summary";
import type { Charge } from "@/features/finance/summary";
import { newSurvey } from "@/features/nps/survey-draft";
import type { Survey } from "@/features/nps/types";
import type { PublicProjectTracking } from "@/features/projects/tracking";
import type { Quote } from "@/features/quotes/summary";
import { houseDayWithOffset } from "@/lib/utils/day";

/* A marca da equipe de exemplo e os rostos, em `public/banners`, que é pasta que o proxy serve sem sessão. */
const LOGO = "/banners/lume/logo.png";
const BANNER = "/banners/lume/banner.webp";
const CLIENT_LOGO = "/banners/lume/duarte.png";
const face = (number: number) => `/banners/faces/face-${String(number).padStart(2, "0")}.jpg`;

const TEAM = "Estúdio Lume";
const PROJECT = "Site institucional";
const COMPANY = "Duarte Arquitetura";
const TOTAL = 1_280_000;

const seller = { name: "Camila Reis", avatarUrl: face(6), email: "camila@estudiolume.example" };
const buyer = { name: "Marina Duarte", avatarUrl: face(1), email: "marina@duarte.example" };

/* O que o modelo de contrato deixa entre colchetes para a equipe preencher, preenchido como a equipe faria. Os
   números de documento são zeros de propósito: nenhum é de alguém. */
const blanks: Record<string, string> = {
  "[CNPJ]": "00.000.000/0001-00",
  "[CPF]": "000.000.000-00",
  "[cargo]": "sócia administradora",
  "[endereço completo]": "Rua das Acácias, 120, São Paulo, SP",
};

const filled = (node: DocNode): DocNode => ({
  ...node,
  ...(node.text !== undefined && { text: node.text.replace(/\[[^\]]+\]/g, (blank) => blanks[blank] ?? blank) }),
  ...(node.content && { content: node.content.map(filled) }),
});

export type ClientSample = {
  quote: Quote;
  contract: Contract;
  /** A cobrança antes e depois de o cliente avisar que pagou a primeira parcela. */
  charge: { open: Charge; reported: Charge };
  /** O acompanhamento antes e depois de a etapa em andamento ser concluída. */
  tracking: { before: PublicProjectTracking; after: PublicProjectTracking };
  survey: Survey;
  organization: { name: string; logoUrl: string | null; bannerUrl: string | null; website: string | null };
  /** Quem responde a pesquisa e sobre qual projeto, para a saudação. */
  contact: { name: string; project: string };
};

/**
 * A venda de exemplo que enche as páginas de "O que o seu cliente vê", no formato que o sistema usa de verdade: o
 * site institucional que o Estúdio Lume vende à Duarte Arquitetura, de R$ 12.800,00 em três parcelas. Cada peça
 * tem o tipo da feature dona dela, porque quem desenha é o componente real: a folha Padrão do orçamento, a folha
 * do contrato escrita pelo modelo da casa, a página de cobrança, a de acompanhamento e a pesquisa.
 *
 * As datas andam com o dia de hoje (a página do site é montada a cada visita), porque as páginas reais escrevem
 * o prazo em relação a ele: uma data fixa aqui viraria parcela atrasada no mês seguinte.
 */
export function clientSample(): ClientSample {
  const day = houseDayWithOffset;
  const moment = (offset: number, time: string) => `${day(offset)}T${time}`;

  const quote: Quote = {
    id: "site-orcamento",
    number: "ORC-2026-0042",
    title: PROJECT,
    status: "sent",
    clientId: null,
    client: { ...buyer, company: COMPANY, city: "São Paulo", state: "SP" },
    owner: { ...seller, role: "Diretora de projetos" },
    issuer: { name: TEAM, logoUrl: LOGO, bannerUrl: BANNER, email: "contato@estudiolume.example", city: "São Paulo", state: "SP" },
    lines: [
      { id: "identidade", catalogItemId: null, imageUrl: null, name: "Identidade digital", description: "Paleta, tipografia e componentes do site", quantity: 1, unitPrice: 280_000, unit: "project", courtesy: "no" },
      { id: "site", catalogItemId: null, imageUrl: null, name: "Site com portfólio", description: "Seis páginas, portfólio de obras e painel de conteúdo", quantity: 1, unitPrice: 780_000, unit: "project", courtesy: "no" },
      { id: "blog", catalogItemId: null, imageUrl: null, name: "Blog e SEO", description: "Estrutura do blog e otimização para busca", quantity: 1, unitPrice: 220_000, unit: "project", courtesy: "no" },
      { id: "suporte", catalogItemId: null, imageUrl: null, name: "Suporte de lançamento", description: "Acompanhamento nos 30 dias depois da publicação", quantity: 1, unitPrice: 90_000, unit: "month", courtesy: "yes" },
    ],
    layout: "standard",
    discount: null,
    installments: 3,
    paymentMethods: ["pix", "boleto", "card"],
    cashDiscount: 0,
    notes: "Prazo de 45 dias corridos a partir do recebimento dos materiais. Hospedagem e domínio são contratados pelo cliente.",
    issuedAt: day(-2),
    validUntil: day(12),
    sentAt: moment(-2, "10:24:00"),
    viewedAt: null,
    respondedAt: null,
    shareToken: "exemplo",
    createdAt: moment(-2, "09:40:00"),
    updatedAt: moment(-2, "10:24:00"),
  };

  const template = findTemplate("institutional");
  const written = template?.build({ issuer: { name: TEAM, email: seller.email, city: "São Paulo" }, client: { name: buyer.name, company: COMPANY }, amount: TOTAL, date: day(-1), project: PROJECT });

  const contract: Contract = {
    id: "site-contrato",
    reference: "CTR-2026-0018",
    title: written?.title ?? PROJECT,
    kind: "institutional",
    description: written?.description ?? "",
    source: "template",
    status: "partial",
    client: { id: "site-cliente", name: buyer.name, company: COMPANY, avatarUrl: buyer.avatarUrl },
    owner: { name: seller.name, avatarUrl: seller.avatarUrl },
    parties: [
      { id: "contratada", role: "issuer", name: seller.name, avatarUrl: seller.avatarUrl, email: seller.email, token: "exemplo", viewedAt: moment(-1, "15:02:00"), signedAt: moment(-1, "15:04:36"), signatureUrl: "/banners/lume/assinatura-camila.svg" },
      { id: "contratante", role: "client", name: buyer.name, avatarUrl: buyer.avatarUrl, email: buyer.email, token: "exemplo", viewedAt: null, signedAt: null, signatureUrl: null },
    ],
    project: null,
    quote: { id: quote.id, number: quote.number, title: quote.title, amount: TOTAL },
    amount: TOTAL,
    body: written ? filled(written.body) : null,
    theme: "plain",
    templateId: "institutional",
    file: null,
    fields: [],
    expiresInDays: 7,
    createdAt: day(-1),
    sentAt: day(-1),
    expiresAt: day(6),
    signedAt: null,
    events: [],
  };

  const charge: Charge = {
    id: "site-cobranca",
    reference: "COB-2026-0012",
    direction: "incoming",
    title: PROJECT,
    description: "Três parcelas, conforme o contrato CTR-2026-0018.",
    categoryId: null,
    accountId: null,
    client: { id: null, name: buyer.name, company: COMPANY, email: buyer.email, avatarUrl: buyer.avatarUrl },
    imageUrl: null,
    recurrence: "none",
    owner: { name: seller.name, avatarUrl: seller.avatarUrl },
    amount: TOTAL,
    method: "pix",
    paymentInfo: "Chave Pix aleatória: 3f1c9a7e-52b4-4d0e-9a61-7b2e8c5d1f04\nFavorecido: Estúdio Lume",
    installments: [
      { id: "parcela-1", number: 1, amount: 512_000, dueDate: day(5), paidAt: null, paidMethod: null, reported: false, transactionId: null },
      { id: "parcela-2", number: 2, amount: 384_000, dueDate: day(35), paidAt: null, paidMethod: null, reported: false, transactionId: null },
      { id: "parcela-3", number: 3, amount: 384_000, dueDate: day(65), paidAt: null, paidMethod: null, reported: false, transactionId: null },
    ],
    quote: { id: quote.id, number: quote.number },
    contract: { id: contract.id, reference: contract.reference },
    project: null,
    notes: "",
    token: "exemplo",
    createdAt: day(0),
    sentAt: moment(0, "09:12:00"),
    viewedAt: null,
    cancelledAt: null,
    events: [],
  };

  const stage = (position: number, name: string, glyph: PublicProjectTracking["stages"][number]["glyph"], kind: PublicProjectTracking["stages"][number]["kind"], taskCount: number) => ({ name, hue: "gray", glyph, kind, position, taskCount });

  const tracking = (progress: number, done: number): PublicProjectTracking => ({
    project: {
      reference: "PRJ-2026-0011",
      name: PROJECT,
      description: "Site de apresentação do escritório, com portfólio de obras, blog e painel para a equipe publicar sem depender de ninguém.",
      status: "active",
      progress,
      startedAt: day(-18),
      dueAt: day(27),
      updatedAt: day(0),
      coverUrl: null,
      logoUrl: CLIENT_LOGO,
      hue: "gray",
      clientName: COMPANY,
    },
    organization: { name: TEAM, logoUrl: LOGO, website: null, email: null, phone: null, city: "São Paulo", state: "SP" },
    stages: (
      [
        ["Briefing", "chat", 3],
        ["Design", "paint-brush", 5],
        ["Desenvolvimento", "code", 8],
        ["Entrega", "rocket", 2],
      ] as const
    ).map(([name, glyph, taskCount], index) => stage(index, name, glyph, index < done ? "done" : index === done ? "ongoing" : "upcoming", taskCount)),
  });

  /* A pesquisa é a que o construtor entrega de saída, com o acento no preto da casa. */
  const survey: Survey = { ...newSurvey("Pesquisa de satisfação", moment(0, "09:00:00")), id: "site-pesquisa", status: "active", accent: "var(--color-label)" };

  return {
    quote,
    contract,
    charge: { open: charge, reported: { ...charge, installments: charge.installments.map((installment) => (installment.number === 1 ? { ...installment, reported: true } : installment)) } },
    tracking: { before: tracking(50, 1), after: tracking(75, 2) },
    survey,
    organization: { name: TEAM, logoUrl: LOGO, bannerUrl: BANNER, website: null },
    contact: { name: buyer.name, project: PROJECT },
  };
}
