import { plans, type PlanId } from "@/features/billing/plans";

/**
 * O texto do site público em português, o idioma da casa e o molde dos outros: `en.ts` e `es.ts` têm de ter
 * exatamente estas chaves, e o tipo `SiteText` cobra isso. Tudo o que está escrito é o que o sistema faz hoje;
 * nada de número de cliente nem depoimento, porque não há nenhum para mostrar ainda. Os planos vêm do catálogo
 * da cobrança, para o site nunca dizer um preço ou um recurso diferente do que a conta mostra.
 */
export const pt = {
  nav: {
    label: "Seções da página",
    items: { recursos: "Recursos", precos: "Preços", equipes: "Para equipes", modulos: "Módulos", fluxo: "Como funciona", sobre: "Sobre", cliente: "Para o seu cliente", comparar: "Comparativo" },
  },
  ui: {
    home: "Specular, início",
    start: "Começar grátis",
    login: "Entrar",
    contact: "Contato",
    language: "Idioma",
    preview: "Prévia do Specular",
    paidPlans: "Ver os planos pagos",
    popular: "Mais escolhido",
    perMonth: "por mês",
    yearly: "ou R$ {price} por mês no anual, {discount}% a menos",
    freeNote: "sem prazo e sem cartão",
    talk: "Fale conosco",
    alliancePlan: "Ver o plano Alliance",
    available: "Disponível",
    featured: "Em destaque",
    seeAll: "Ver tudo",
  },
  hero: {
    /* O aviso acima do título: a novidade mais recente do sistema, que leva até a parte da página que fala dela. */
    tag: "Novo",
    announcement: "Orçamento em quatro modelos de documento",
    title: ["Somos a", "Specular"],
    lead: "Organize vendas, cobrança, projetos e atendimento em um só lugar. O orçamento aprovado vira cobrança e pedido, o contrato puxa o valor dele e o pagamento entra no financeiro, sem redigitar nada. Gratuito para começar.",
  },
  network: {
    title: "Sua operação trabalha junta.",
    text: "Cada área tem a sua tela, e todas se falam. A venda avisa o financeiro, o financeiro libera o projeto, e o cliente acompanha tudo pelo link.",
    /* Os três fluxos que se montam na seção, como no n8n. Só passos do catálogo das automações que rodam hoje. */
    flows: [
      [
        { title: "Pagamento recebido", text: "Ao receber um pagamento" },
        { title: "Enviar no WhatsApp", text: "Recibo para o cliente" },
        { title: "Enviar e-mail", text: "Próximos passos" },
        { title: "Condição", text: "É a primeira parcela?" },
        { title: "Criar tarefa", text: "Começar o projeto" },
        { title: "Avisar a equipe", text: "Projeto liberado" },
      ],
      [
        { title: "Contrato assinado", text: "Ao assinar um contrato" },
        { title: "Enviar e-mail", text: "Boas-vindas ao cliente" },
        { title: "Condição", text: "Acima de R$ 5.000?" },
        { title: "Criar tarefa", text: "Reunião de início" },
        { title: "Aviso no sistema", text: "Contrato novo" },
        { title: "Avisar a equipe", text: "Cliente a bordo" },
      ],
      [
        { title: "Mensagem no WhatsApp", text: "Ao chegar uma mensagem" },
        { title: "Filtro", text: "Pede orçamento" },
        { title: "Enviar no WhatsApp", text: "Pedido recebido" },
        { title: "Criar tarefa", text: "Montar o orçamento" },
        { title: "Passar para humano", text: "Vendas assume" },
        { title: "Avisar a equipe", text: "Novo pedido" },
      ],
    ],
    yes: "Sim",
    no: "Não",
    cta: "Clique aqui",
    ctaLabel: "Criar a sua automação",
  },
  features: {
    title: "O que o Specular faz",
    text: "Um sistema para vender, cobrar, entregar e atender, sozinho ou com a equipe. No lugar de uma ferramenta para cada coisa.",
    cards: {
      inbox: { title: "WhatsApp e Instagram na mesma caixa", text: "A equipe atende pelos canais oficiais, passa a conversa adiante e tem a ficha do cliente ao lado." },
      modules: { title: "Um sistema no lugar de dez", text: "Funil, orçamentos, contratos, cobrança, financeiro, projetos, tarefas, estoque, automações e portfólio, já conversando entre si." },
      vault: { title: "Cada equipe vê só o que é seu", text: "Os dados são separados por equipe direto no banco. Cada documento tem o seu link, com um endereço longo que não dá para adivinhar." },
      team: { title: "A equipe inteira no mesmo lugar", text: "Convide pessoas, dê um papel a cada uma e trabalhem nos mesmos clientes, projetos e funis." },
        handoff: { title: "Do orçamento ao contrato, sem redigitar", text: "O contrato se liga ao orçamento aprovado e já vem com o valor dele, pronto para as duas partes assinarem. O orçamento tem quatro modelos de documento." },
      billing: { title: "Cobrança por Pix, boleto ou cartão", text: "A cobrança vai por link, à vista ou em parcelas. Com a baixa do pagamento, a entrada aparece no financeiro." },
    },
  },
  pricing: {
    eyebrow: "Gratuito para começar",
    title: "Preços",
    cycle: "Ciclo de cobrança",
    monthly: "Mensal",
    yearly: "Anual",
    plan: "Plano",
    planText: "Escolha o plano do tamanho da sua operação.",
    off: "−{discount}% no anual",
    included: "O que vem no plano",
    includedText: "O que o {plan} libera.",
    billedYearly: "por mês, cobrado anualmente",
    discount: "Desconto do anual ({discount}%)",
    yearTotal: "Total no ano",
    saving: "Economia no ano",
    total: "Total",
  },
  plans: Object.fromEntries(plans.map((plan) => [plan.id, { name: plan.name, features: plan.features }])) as Record<PlanId, { name: string; features: { label: string; note?: string }[] }>,
  teams: {
    title: ["Specular", "para equipes"],
    subtitle: "Agência, estúdio ou empresa, todo mundo no mesmo sistema.",
    text: "O plano Alliance inclui três membros e aceita mais. Cada pessoa entra com o seu papel e enxerga o que precisa para trabalhar.",
    cards: {
      roles: { tag: "Papéis e permissões", title: "Cada um no seu papel", text: "Dono, administrador e membro, cada um com o acesso certo a clientes, financeiro e configurações." },
      shared: { tag: "Trabalho em equipe", title: "Clientes e projetos de todos", text: "Funis, projetos e conversas compartilhados, com responsável em cada oportunidade e tarefa." },
      assign: { tag: "Responsável", title: "Cada conversa tem dono", text: "A conversa passa de uma pessoa para outra com o histórico inteiro, e todo mundo vê quem está cuidando de cada cliente." },
      portfolio: { tag: "Portfólio", title: "A vitrine do trabalho", text: "Os projetos das suas equipes que você escolher aparecem no seu portfólio público." },
    },
  },
  modules: {
    title: "Tudo o que vem dentro",
    text: "Doze módulos no mesmo sistema, com os mesmos clientes e os mesmos dados.",
    /* A linha do rodapé do painel do menu, curta para caber numa linha só, e os seis módulos que ele mostra. */
    menuNote: "Doze módulos, os mesmos clientes e dados.",
    menu: { funnel: "Oportunidades por etapa", quote: "Proposta com link e PDF", contract: "Assinatura das duas partes", charge: "Pix, boleto e cartão", projects: "Prazos, tarefas e equipe", inbox: "WhatsApp e Instagram" },
    /* Uma linha por módulo, na grade de "Tudo o que vem dentro". */
    texts: {
      funnel: "Oportunidades por etapa, com valor e responsável.",
      quote: "Proposta por link, com aprovação do cliente e PDF.",
      contract: "Modelos prontos e assinatura das duas partes pelo link.",
      charge: "Pix, boleto ou cartão, à vista ou em parcelas.",
      finance: "Entradas, saídas e contas, com o que falta receber.",
      inbox: "WhatsApp e Instagram na mesma caixa de entrada.",
      projects: "Etapas, prazos e o cliente acompanhando pelo link.",
      tasks: "Quadro por etapa, com responsável em cada tarefa.",
      stock: "Catálogo de produtos e serviços, com o estoque.",
      flows: "Fluxos que avisam a equipe quando algo acontece.",
      ai: "O SpeculAI, o assistente dentro do sistema.",
      portfolio: "A página pública com os projetos que você escolher.",
    },
    names: {
      funnel: "Funil de vendas",
      quote: "Orçamentos",
      contract: "Contratos",
      charge: "Cobrança",
      finance: "Financeiro",
      inbox: "Mensagens",
      projects: "Projetos",
      tasks: "Tarefas",
      stock: "Produtos e estoque",
      flows: "Automações",
      ai: "Inteligência artificial",
      portfolio: "Portfólio",
    },
  },
  closing: {
    title: "Comece pelo primeiro cliente",
    text: "Crie a conta em um minuto, monte o primeiro orçamento e mande por link. O primeiro passo é grátis e não pede cartão.",
  },
  footer: {
    statement: "Gestão completa para quem vende serviço ou produto: funil, orçamentos, contratos, cobrança, projetos e atendimento em um só lugar.",
    product: "Produto",
    explore: "Navegar",
    account: "Conta",
    company: "Empresa",
    signup: "Criar conta",
    privacy: "Privacidade",
    terms: "Termos de uso",
    deletion: "Exclusão de dados",
  },
  /* O que aparece escrito nas telas de demonstração. Nomes de pessoa e de empresa são os mesmos em todo idioma. */
  mocks: {
    quote: { name: "Site institucional", sent: "Enviado por link", open: "Ver orçamento", label: "Orçamento", items: [["Identidade digital", "R$ 2.800"], ["Site com portfólio", "R$ 7.800"], ["Blog e SEO", "R$ 2.200"]], total: "Total", value: "R$ 12.800,00" },
    contract: { name: "Contrato de prestação de serviços", open: "Ver contrato", label: "Contrato", signed: "Assinado pelas duas partes" },
    paid: { title: "Pagamento confirmado", detail: "Pix, hoje às 10:42", step: "Parcela 1 de 2", value: "R$ 6.400,00" },
    /* A moldura do aplicativo na prévia do herói: o menu lateral, a barra do topo e a coluna de conversas. */
    app: {
      plan: "Alliance",
      nav: { dashboard: "Painel", messages: "Mensagens", whatsapp: "WhatsApp", broadcasts: "Transmissões", segments: "Segmentos", templates: "Modelos", instagram: "Instagram", tasks: "Tarefas", projects: "Projetos", funnel: "Funil de vendas", commercial: "Comercial", records: "Cadastros", marketing: "Marketing", satisfaction: "Satisfação", finance: "Financeiro", stock: "Estoque", automation: "Automação e IA", automations: "Automações", ai: "Inteligência artificial" },
      windowOpen: "Janela aberta",
      /* A cena das tarefas: o quadro por etapa, com um cartão que anda de coluna. */
      tasks: {
        crumbs: ["Trabalho", "Tarefas", "Todas as tarefas"],
        action: "Nova",
        search: "Buscar tarefas",
        filters: "Filtros",
        add: "Adicionar tarefa",
        project: "Duarte Arquitetura",
        columns: ["Backlog", "A fazer", "Em andamento", "Em revisão"],
        priorities: { low: "Baixa", normal: "Normal", high: "Alta", urgent: "Urgente" },
        cards: [
          { title: "Fotos novas do portfólio", text: "Trocar as fotos dos três projetos mais recentes." },
          { title: "Ajustar o texto da página inicial", text: "Rever a chamada e os botões com a cliente." },
          { title: "Layout da página de serviços", text: "Desenhar a página com os pacotes e o formulário." },
          { title: "Formulário de contato", text: "Ligar o formulário à caixa de mensagens." },
          { title: "Blog e SEO", text: "Publicar os três primeiros artigos e revisar os títulos." },
          { title: "Identidade digital", text: "Logo, cores e tipografia para aprovar com a cliente." },
        ],
        dues: ["18 dez.", "20 dez.", "12 dez.", "14 dez.", "11 dez.", "10 dez."],
      },
      /* A cena dos fluxos: o editor de automação, com uma execução correndo de nó em nó. */
      flows: {
        crumbs: ["Gestão", "Automação e IA", "Automações"],
        action: "Testar",
        back: "Automações",
        name: "Boas-vindas ao cliente",
        status: "Ativa",
        saved: "Salvo",
        tabs: ["Editor", "Execuções"],
        /* Só passos do catálogo (`features/automations/catalog.ts`) que rodam hoje: o gatilho é um dos que o
           sistema dispara de verdade, e nenhum passo depende do relógio das automações, que ainda não está ligado. */
        nodes: [
          { title: "Contrato assinado", text: "Ao assinar um contrato" },
          { title: "Enviar no WhatsApp", text: "Para o cliente" },
          { title: "Criar tarefa", text: "Reunião de início, em 2 dias" },
          { title: "Aviso no sistema", text: "Para toda a equipe" },
          { title: "Enviar e-mail", text: "Para o cliente" },
          { title: "Avisar a equipe", text: "Contrato novo assinado" },
        ],
      },
      crumbs: ["Trabalho", "Mensagens", "WhatsApp"],
      search: "Buscar",
      broadcast: "Transmissão",
      searchChat: "Buscar conversa",
      filters: ["Todas", "Não lidas", "Aguardando"],
      today: "Hoje",
    },
    preview: {
      stage: "Proposta",
      group: "Conversas",
      deals: [
        { name: "Duarte Arquitetura", tag: "Proposta", text: "Marina: Pode mandar o orçamento.", time: "10:31" },
        { name: "Padaria Aurora", tag: "Contato", text: "Quer um cardápio digital novo.", time: "09:58" },
        { name: "Clínica Vitalis", tag: "Fechado", text: "Contrato assinado ontem.", time: "Ontem" },
        { name: "Loja Bloom", tag: "Cobrança", text: "Parcela 2 vence na sexta.", time: "Ontem" },
      ],
      messages: ["Oi! Preciso de um site novo para o escritório.", "Claro, Marina. Montei a proposta, segue o orçamento."],
      approved: "Marina aprovou o orçamento pelo link",
      composer: "Mensagem para Marina",
    },
    vault: { title: "Nesta equipe", rows: ["Clientes", "Orçamentos", "Contratos", "Financeiro"] },
  },
};

export type SiteText = typeof pt;
