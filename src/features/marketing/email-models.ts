import { MAIL, createRow, pad, settingsFor, uid } from "./email-blocks";
import type { Align, Block, EmailDocument, Row } from "./email-document";
import type { EmailSender, EmailTemplate } from "./types";

/*
 * Os modelos prontos, montados com as mesmas peças do editor: qualquer um vira e-mail editável inteiro. O
 * desenho segue o que os bons e-mails de serviço fazem: 600px, o conteúdo em papel branco sobre um fundo
 * claro, uma faixa de cor no topo com a chamada, texto de 15px com respiro, um objetivo e um botão principal
 * por e-mail, e colunas que viram uma só no celular. Modelo novo é uma função aqui e uma linha na lista.
 */

type Pad = [number, number?, number?, number?];
type TextOptions = { size?: number; align?: Align; color?: string; padding?: Pad };

const h = (html: string, options: TextOptions & { level?: 1 | 2 | 3; spacing?: number } = {}): Block => ({
  id: uid(),
  kind: "heading",
  html,
  level: options.level ?? 1,
  align: options.align ?? "left",
  color: options.color ?? "",
  size: options.size ?? 26,
  ...(options.spacing ? { letterSpacing: options.spacing } : {}),
  padding: pad(...(options.padding ?? [10, 32])),
  background: "",
});

const p = (html: string, options: TextOptions = {}): Block => ({
  id: uid(),
  kind: "text",
  html: html.startsWith("<") ? html : `<p>${html}</p>`,
  align: options.align ?? "left",
  color: options.color ?? "",
  size: options.size ?? 15,
  lineHeight: 1.65,
  padding: pad(...(options.padding ?? [6, 32])),
  background: "",
});

const list = (items: string[], options: TextOptions = {}): Block => p(`<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`, options);

/** A linha pequena em caixa alta acima do título. */
const eyebrow = (text: string, color: string, options: TextOptions = {}): Block =>
  p(`<p style="text-transform:uppercase;letter-spacing:2px;font-weight:700">${text}</p>`, { size: 11, color, padding: [28, 32, 2], ...options });

const button = (label: string, href: string, color: string, options: { align?: Align; padding?: Pad; textColor?: string; fullWidth?: boolean } = {}): Block => ({
  id: uid(),
  kind: "button",
  label,
  href,
  align: options.align ?? "left",
  color,
  textColor: options.textColor ?? "#FFFFFF",
  radius: 8,
  fullWidth: options.fullWidth ?? false,
  size: 15,
  padding: pad(...(options.padding ?? [18, 32])),
  background: "",
});

const divider = (padding: Pad = [16, 32]): Block => ({ id: uid(), kind: "divider", color: MAIL.border, thickness: 1, width: 100, style: "solid", padding: pad(...padding), background: "" });

/** O link de texto com seta: a ação secundária de um cartão, que não compete com o botão principal. */
const more = (label: string, href: string, color: string): Block => p(`<p><a href="${href}" style="color:${color};font-weight:700;text-decoration:none">${label} →</a></p>`, { size: 14, padding: [2, 20, 16] });

const row = (blocks: Block[], options: Partial<Pick<Row, "background" | "contentBackground" | "padding">> = {}): Row => ({ ...createRow([1], [blocks]), padding: pad(0), ...options });

const columns = (layout: number[], blocks: Block[][], options: Partial<Pick<Row, "background" | "contentBackground" | "padding" | "valign">> = {}): Row => ({ ...createRow(layout, blocks), padding: pad(8, 12), ...options });

/** A faixa do topo: o nome de quem envia, pequeno, sobre a cor do modelo. */
const brandBand = (name: string, accent: string): Row => row([h(name, { level: 3, size: 13, align: "center", color: "#FFFFFF", spacing: 2, padding: [16, 24] })], { contentBackground: accent });

/** A chamada: o sobretítulo, o título grande e uma linha de apoio, em branco sobre a cor do modelo. */
const hero = (accent: string, kicker: string, title: string, lead: string): Row =>
  row(
    [
      eyebrow(kicker, "#FFFFFF", { align: "center", padding: [34, 32, 2] }),
      h(title, { size: 30, align: "center", color: "#FFFFFF", padding: [6, 32, 8] }),
      p(lead, { align: "center", color: "#FFFFFF", padding: [0, 40, 36] }),
    ],
    { contentBackground: accent },
  );

/** Um número grande com a legenda embaixo: três lado a lado formam a faixa de resultados. */
const figure = (value: string, caption: string, accent: string): Block[] => [h(value, { size: 28, align: "center", color: accent, padding: [18, 8, 0] }), p(caption, { size: 13, align: "center", color: MAIL.soft, padding: [0, 8, 18] })];

/** O depoimento: a fala em itálico e quem falou, numa faixa clara. */
const quote = (text: string, who: string): Row =>
  row([h(`<em>“${text}”</em>`, { level: 2, size: 19, align: "center", padding: [28, 44, 8] }), p(who, { size: 12, align: "center", color: MAIL.soft, padding: [0, 32, 28] })], { contentBackground: MAIL.band });

const social = (): Block => ({
  id: uid(),
  kind: "social",
  links: [
    { network: "instagram", url: "https://instagram.com/" },
    { network: "whatsapp", url: "https://wa.me/" },
    { network: "site", url: "https://" },
  ],
  align: "center",
  size: 30,
  style: "dark",
  padding: pad(22, 24, 22),
  background: "",
});

const closing = (): Row => row([divider([8, 32, 0]), social()]);

type Model = Omit<EmailTemplate, "doc"> & { rows: (sender: EmailSender, accent: string) => Row[] };

const SITE = "https://estudiolinha.com.br";

const models: Model[] = [
  {
    id: "tpl-proposta",
    name: "Follow-up de proposta",
    description: "Lembrete gentil para quem recebeu a proposta e ainda não respondeu",
    category: "relacionamento",
    accent: "#0A84FF",
    subject: "{{primeiro_nome}}, ficou alguma dúvida sobre a proposta?",
    preheader: "Posso ajustar escopo, prazo ou forma de pagamento",
    custom: true,
    rows: (sender, accent) => [
      brandBand(sender.name, accent),
      row([
        h("Ficou alguma dúvida, {{primeiro_nome}}?", { padding: [32, 32, 8] }),
        p("Mandei a proposta do projeto na semana passada e queria saber se está tudo claro. Se precisar, ajusto o escopo, o prazo ou a forma de pagamento."),
        button("Rever a proposta", `${SITE}/proposta`, accent),
        p(`Um abraço,<br>Marina, do ${sender.name}`, { padding: [6, 32, 28] }),
      ]),
    ],
  },
  {
    id: "tpl-boas-vindas",
    name: "Boas-vindas ao novo cliente",
    description: "Primeiro e-mail depois do contrato assinado, com os próximos passos",
    category: "boas-vindas",
    accent: "#34C759",
    subject: `Bem-vindo, {{primeiro_nome}}`,
    preheader: "Os próximos passos do seu projeto",
    rows: (sender, accent) => [
      brandBand(sender.name, accent),
      hero(accent, "Bem-vindo", "Que bom ter você aqui, {{primeiro_nome}}", "O contrato está assinado e o projeto da {{empresa}} já tem lugar na nossa agenda."),
      row([eyebrow("Próximas duas semanas", accent), h("O que acontece agora", { level: 2, size: 21, padding: [4, 32, 6] })]),
      columns([1, 1, 1], [
        [h("1", { size: 26, color: accent, padding: [12, 20, 0] }), p("<p><strong>Kickoff</strong><br>Reunião para alinhar objetivos e prazos.</p>", { size: 14, padding: [4, 20, 14] })],
        [h("2", { size: 26, color: accent, padding: [12, 20, 0] }), p("<p><strong>Painel</strong><br>Acesso ao painel de aprovações.</p>", { size: 14, padding: [4, 20, 14] })],
        [h("3", { size: 26, color: accent, padding: [12, 20, 0] }), p("<p><strong>Wireframes</strong><br>Primeira entrega em 10 dias úteis.</p>", { size: 14, padding: [4, 20, 14] })],
      ]),
      row([button("Marcar o kickoff", `${SITE}/agenda`, accent, { align: "center", padding: [14, 32, 30] })]),
      closing(),
    ],
  },
  {
    id: "tpl-newsletter",
    name: "Newsletter mensal",
    description: "Novidades do estúdio, um artigo em destaque e os cases do mês",
    category: "newsletter",
    accent: "#0A84FF",
    subject: "O que aprendemos este mês sobre sites que vendem",
    preheader: "Um artigo, dois cases e uma ferramenta que mudou nosso fluxo",
    rows: (sender, accent) => [
      brandBand(sender.name, accent),
      row([
        eyebrow("Linha do mês", accent),
        h("Cinco ajustes que aumentam a conversão de uma landing page", { padding: [4, 32, 8] }),
        p("Oi, {{primeiro_nome}}! Do tamanho do formulário à prova social acima da dobra: o que testamos em doze projetos e o que ficou."),
        button("Ler o artigo", `${SITE}/blog/conversao`, accent, { padding: [16, 32, 24] }),
        divider([4, 32, 8]),
      ]),
      columns([1, 1], [
        [h("Novo site da Clínica Vitta", { level: 3, size: 17, padding: [12, 20, 4] }), p("Agendamento online com lembretes e integração com a recepção.", { size: 14, color: MAIL.soft, padding: [0, 20, 6] }), more("Ver o case", `${SITE}/cases/vitta`, accent)],
        [h("Figma Dev Mode no dia a dia", { level: 3, size: 17, padding: [12, 20, 4] }), p("Como a passagem do design para o código ficou mais curta.", { size: 14, color: MAIL.soft, padding: [0, 20, 6] }), more("Ler a nota", `${SITE}/blog/dev-mode`, accent)],
      ]),
      row([p("<p><strong>Na agenda:</strong> webinar de UX para e-commerce, quinta às 19h.</p>", { align: "center", padding: [18, 32] })], { contentBackground: MAIL.band }),
      closing(),
    ],
  },
  {
    id: "tpl-case",
    name: "Lançamento de case",
    description: "Mostra um projeto entregue com resultado e depoimento",
    category: "newsletter",
    accent: "#BF5AF2",
    subject: "Case: como dobramos os agendamentos da Clínica Vitta",
    preheader: "Do diagnóstico ao app no ar em 9 semanas",
    rows: (sender, accent) => [
      brandBand(sender.name, accent),
      hero(accent, "Case", "Agendamentos online cresceram 112%", "Do diagnóstico ao app no ar em 9 semanas."),
      row([p("A Clínica Vitta perdia pacientes no telefone. Desenhamos um app de agendamento com lembretes automáticos e integração com a agenda da recepção.", { padding: [28, 32, 8] })]),
      columns([1, 1, 1], [figure("112%", "mais agendamentos", accent), figure("9", "semanas até o ar", accent), figure("50%", "fora do horário comercial", accent)]),
      quote("Hoje metade das consultas é marcada pelo app, fora do horário comercial.", "Dra. Paula Rezende, Clínica Vitta"),
      row([button("Ver o case completo", `${SITE}/cases/vitta`, accent, { align: "center", padding: [26, 32, 30] })]),
      closing(),
    ],
  },
  {
    id: "tpl-manutencao",
    name: "Oferta de manutenção",
    description: "Pacote de manutenção com condição especial e prazo",
    category: "oferta",
    accent: "#FF9F0A",
    subject: "Seu site em dia o ano inteiro, com 30% de desconto",
    preheader: "Condição válida até sexta para clientes do estúdio",
    rows: (sender, accent) => [
      brandBand(sender.name, accent),
      hero(accent, "Até sexta", "Manutenção sem susto, com 30% de desconto", "Atualizações de segurança, backup diário e relatório mensal num plano só."),
      row([h("O que entra no plano", { level: 2, size: 21, padding: [28, 32, 6] }), list(["Até 6 horas de ajustes por mês", "Monitoramento de queda 24 horas", "Relatório de velocidade e SEO"])]),
      row([
        {
          id: uid(),
          kind: "table",
          cells: [
            ["Plano", "De", "Por"],
            ["Mensal", "R$ 690", "R$ 483"],
            ["Anual", "R$ 6.900", "R$ 4.830"],
          ],
          header: true,
          headerBackground: MAIL.band,
          borderColor: MAIL.border,
          striped: false,
          size: 14,
          padding: pad(14, 32),
          background: "",
        },
        button("Quero o plano com desconto", `${SITE}/manutencao`, accent, { align: "center", fullWidth: true, padding: [10, 32, 10] }),
        p("Condição válida até sexta-feira para clientes ativos.", { size: 12, align: "center", color: MAIL.soft, padding: [4, 32, 28] }),
      ]),
      closing(),
    ],
  },
  {
    id: "tpl-depoimento",
    name: "Pedido de depoimento",
    description: "Pede uma avaliação curta depois da entrega do projeto",
    category: "relacionamento",
    accent: "#FF375F",
    subject: "{{primeiro_nome}}, como foi trabalhar com a gente?",
    preheader: "Leva dois minutos e ajuda muito o estúdio",
    rows: (sender, accent) => [
      brandBand(sender.name, accent),
      row([
        eyebrow("Projeto no ar", accent, { align: "center", padding: [34, 32, 2] }),
        h("Seu projeto está no ar", { align: "center", padding: [6, 32, 8] }),
        p("Foi muito bom construir isso com a {{empresa}}. Se puder contar em poucas linhas como foi a experiência, a sua opinião ajuda outras empresas a nos conhecerem.", { align: "center", padding: [4, 40, 8] }),
        button("Deixar o depoimento", `${SITE}/depoimento`, accent, { align: "center", padding: [18, 32, 8] }),
        p("Leva dois minutos.", { size: 12, align: "center", color: MAIL.soft, padding: [0, 32, 32] }),
      ]),
    ],
  },
  {
    id: "tpl-webinar",
    name: "Convite para webinar",
    description: "Convite com data, pauta e inscrição",
    category: "evento",
    accent: "#30B0C7",
    subject: "Webinar gratuito: UX que vende no e-commerce",
    preheader: "Quinta, 19h, ao vivo e com perguntas no fim",
    rows: (sender, accent) => [
      brandBand(sender.name, accent),
      hero(accent, "Webinar gratuito", "UX que vende no e-commerce", "Uma hora ao vivo com a nossa equipe de design."),
      columns([1, 1, 1], [figure("30/10", "quinta-feira", accent), figure("19h", "ao vivo e online", accent), figure("60 min", "com perguntas no fim", accent)], { contentBackground: MAIL.band }),
      row([
        h("O que você vai ver", { level: 2, size: 21, padding: [28, 32, 6] }),
        list(["Os padrões de checkout que mais converteram em 2026", "Como testar sem derrubar as vendas", "Gravação para todos os inscritos"]),
        button("Garantir a minha vaga", `${SITE}/webinar`, accent, { align: "center", padding: [20, 32, 30] }),
      ]),
      closing(),
    ],
  },
  {
    id: "tpl-simples",
    name: "E-mail simples",
    description: "Texto direto, sem imagem, como um e-mail pessoal",
    category: "simples",
    accent: "#5E5CE6",
    subject: "Uma novidade do estúdio",
    preheader: "",
    rows: (sender) => [row([p("Oi, {{primeiro_nome}}!", { padding: [32, 32, 6] }), p("Escreva aqui o seu recado."), p(`Um abraço,<br>Equipe ${sender.name}`, { padding: [6, 32, 32] })])],
  },
];

const docOf = (sender: EmailSender, accent: string, rows: Row[]): EmailDocument => ({ settings: { ...settingsFor(sender), linkColor: accent }, rows });

/** Os modelos prontos com o nome de quem envia nas faixas e no rodapé. */
export const emailModels = (sender: EmailSender): EmailTemplate[] => models.map(({ rows, ...model }) => ({ ...model, doc: docOf(sender, model.accent, rows(sender, model.accent)) }));
