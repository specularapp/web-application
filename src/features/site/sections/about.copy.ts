import type { SiteLocale } from "../locales";

type Pillar = { title: string; text: string };

type AboutText = {
  label: string;
  text: string;
  pillars: [Pillar, Pillar, Pillar, Pillar];
};

/**
 * O texto da seção "Sobre a Specular": o que ela é e para quem, do `objective.md` (um lugar só para freelancers e
 * pequenas e médias agências tocarem a empresa, da oportunidade ao recebimento), e os quatro verbos do que ela faz.
 * Cada pilar só cita o que o sistema faz hoje e o site já mostra nas outras seções: funil, orçamento por link e
 * contrato assinado pelo link; cobrança por Pix, boleto ou cartão com a entrada no financeiro; projetos com etapas
 * e tarefas, aprovações e o acompanhamento pelo link; WhatsApp e Instagram na mesma caixa e automações que avisam a
 * equipe.
 */
export const aboutCopy: Record<SiteLocale, AboutText> = {
  pt: {
    label: "Sobre a Specular",
    text: "A Specular é feita para freelancers e pequenas e médias agências que hoje dividem o trabalho entre planilha, WhatsApp, editor de documentos e banco. Aqui a venda, o orçamento, o contrato, a cobrança, o projeto e o atendimento moram juntos e conversam entre si.",
    pillars: [
      { title: "Vende", text: "Funil de vendas, orçamento por link e contrato assinado pelo link." },
      { title: "Cobra", text: "Cobrança por Pix, boleto ou cartão, com a entrada no financeiro." },
      { title: "Entrega", text: "Projetos com etapas e tarefas, aprovações e o cliente acompanhando pelo link." },
      { title: "Atende", text: "WhatsApp e Instagram na mesma caixa, com automações que avisam a equipe." },
    ],
  },
  en: {
    label: "About Specular",
    text: "Specular is built for freelancers and small and mid-sized agencies who split their work across spreadsheets, WhatsApp, document editors and the bank. Here sales, quotes, contracts, billing, projects and support live together and talk to each other.",
    pillars: [
      { title: "Sell", text: "Sales pipeline, quotes by link and contracts signed by link." },
      { title: "Bill", text: "Charges by Pix, boleto or card, with the entry landing in finance." },
      { title: "Deliver", text: "Projects with stages and tasks, approvals and the client following along by link." },
      { title: "Support", text: "WhatsApp and Instagram in one inbox, with automations that keep the team posted." },
    ],
  },
  es: {
    label: "Sobre Specular",
    text: "Specular está hecha para freelancers y pequeñas y medianas agencias que hoy reparten el trabajo entre hojas de cálculo, WhatsApp, editores de documentos y el banco. Aquí la venta, el presupuesto, el contrato, el cobro, el proyecto y la atención viven juntos y se hablan entre sí.",
    pillars: [
      { title: "Vende", text: "Embudo de ventas, presupuesto por enlace y contrato firmado por enlace." },
      { title: "Cobra", text: "Cobro por Pix, boleto o tarjeta, con la entrada en finanzas." },
      { title: "Entrega", text: "Proyectos con etapas y tareas, aprobaciones y el cliente siguiendo todo por enlace." },
      { title: "Atiende", text: "WhatsApp e Instagram en la misma bandeja, con automatizaciones que avisan al equipo." },
    ],
  },
};
