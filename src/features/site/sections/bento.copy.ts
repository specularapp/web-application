import type { SiteLocale } from "../locales";

type Channel = "whatsapp" | "instagram";

export type BentoText = {
  inbox: { title: string; rows: { name: string; channel: Channel; time: string; text: string }[]; passed: string };
  team: { board: string; invite: string; tasks: [string, string, string] };
  handoff: { contract: string; approved: string; value: string; signed: string };
};

/* As conversas da caixa, as mesmas em todo idioma no nome e na hora; só a mensagem muda. A primeira da lista é a
   mais nova. São cinco para a lista encher a caixa inteira. */
const people: { name: string; channel: Channel; time: string }[] = [
  { name: "Loja Bloom", channel: "instagram", time: "10:31" },
  { name: "Estúdio Lume", channel: "whatsapp", time: "10:24" },
  { name: "Padaria Aurora", channel: "instagram", time: "10:12" },
  { name: "Marina Duarte", channel: "whatsapp", time: "10:02" },
  { name: "Clínica Vitalis", channel: "whatsapp", time: "09:48" },
];

const rows = (texts: [string, string, string, string, string]) => people.map((person, index) => ({ ...person, text: texts[index] }));

/**
 * O texto das cenas do bento de "O que o Specular faz" (`bento.tsx`). Os títulos e as frases dos cartões moram no
 * texto do site (`features.cards`); aqui só o que as cenas trazem escrito. Tudo é o que o sistema faz hoje: as
 * conversas do WhatsApp e do Instagram na mesma caixa e passadas de uma pessoa para outra, a equipe trabalhando no
 * mesmo projeto, e o contrato que nasce do orçamento aprovado com o valor dele e é assinado pelas duas partes. As
 * cenas do contrato e da cobrança usam também o texto que a seção do caminho da venda já tem (`journeyCopy`).
 */
export const bentoCopy: Record<SiteLocale, BentoText> = {
  pt: {
    inbox: {
      title: "Caixa de entrada",
      rows: rows(["Qual o prazo da loja virtual?", "Recebi o orçamento, vou aprovar hoje.", "Vocês fazem cardápio digital?", "Preciso de um site novo para o escritório.", "Podemos marcar a reunião de início?"]),
      passed: "Passada para Camila",
    },
    team: { board: "Site institucional", invite: "Convidar", tasks: ["Briefing com a cliente", "Layout da home", "Revisar os textos"] },
    handoff: { contract: "Contrato", approved: "Aprovado", value: "Valor do contrato", signed: "Assinado pelas duas partes" },
  },
  en: {
    inbox: {
      title: "Inbox",
      rows: rows(["What's the timeline for the online store?", "Got the quote, I'll approve it today.", "Do you make digital menus?", "I need a new website for the office.", "Can we schedule the kickoff meeting?"]),
      passed: "Handed to Camila",
    },
    team: { board: "Company website", invite: "Invite", tasks: ["Kickoff with the client", "Home page layout", "Review the copy"] },
    handoff: { contract: "Contract", approved: "Approved", value: "Contract amount", signed: "Signed by both parties" },
  },
  es: {
    inbox: {
      title: "Bandeja de entrada",
      rows: rows(["¿Cuál es el plazo de la tienda en línea?", "Recibí el presupuesto, lo apruebo hoy.", "¿Hacen menú digital?", "Necesito un sitio nuevo para la oficina.", "¿Podemos agendar la reunión de inicio?"]),
      passed: "Pasada a Camila",
    },
    team: { board: "Sitio institucional", invite: "Invitar", tasks: ["Reunión con la cliente", "Diseño de la home", "Revisar los textos"] },
    handoff: { contract: "Contrato", approved: "Aprobado", value: "Valor del contrato", signed: "Firmado por las dos partes" },
  },
};
