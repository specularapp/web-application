import type { Icon } from "@/components/ui/icon";
import {
  AddressBookIcon,
  ArrowCircleDownIcon,
  ArrowCircleUpIcon,
  ArrowsDownUpIcon,
  ArrowsLeftRightIcon,
  BankIcon,
  BriefcaseIcon,
  CalculatorIcon,
  DatabaseIcon,
  ShoppingCartIcon,
  SignatureIcon,
  ChartBarIcon,
  ChartLineUpIcon,
  ClipboardTextIcon,
  CodeIcon,
  ChatCircleTextIcon,
  CheckSquareOffsetIcon,
  ChatTextIcon,
  ChatsCircleIcon,
  CreditCardIcon,
  CurrencyCircleDollarIcon,
  EnvelopeSimpleIcon,
  FlowArrowIcon,
  FunnelIcon,
  GaugeIcon,
  GearSixIcon,
  GalleryIcon,
  GlobeIcon,
  HandCoinsIcon,
  HeadsetIcon,
  InstagramLogoIcon,
  LightningIcon,
  ListChecksIcon,
  MegaphoneIcon,
  PackageIcon,
  PaperPlaneTiltIcon,
  ReceiptIcon,
  SparkleIcon,
  SquaresFourIcon,
  StackIcon,
  TargetIcon,
  TrayIcon,
  TruckIcon,
  UserCircleIcon,
  UserIcon,
  UsersThreeIcon,
  BuildingsIcon,
  CalendarDotsIcon,
  WebhooksLogoIcon,
  WhatsappLogoIcon,
  WrenchIcon,
} from "@/components/ui/icon";
import type { Route } from "next";
import { tasksRoleAllows } from "@/features/organizations/tasks-role";

/** `locked`: página à vista no menu, com cadeado, mas que ainda não abre nem aparece na busca. */
export type NavLink = { label: string; href: Route; icon: Icon; locked?: boolean };

/** Entrada que abre para baixo, no próprio lugar, com as páginas dela penduradas no fio. O matiz é
 *  a cor com que a busca marca as páginas que moram aqui. */
export type NavFolder = {
  label: string;
  icon: Icon;
  hue: string;
  items: NavLink[];
  /**
   * A pasta abre também a árvore de um domínio abaixo das páginas fixas, e não só elas (2026-09-10, quando
   * Tarefas virou grupo): pasta, projeto e funil vêm do banco e têm endereço próprio, então não caberiam em
   * `items`, que é a lista fixa de rotas do menu. O menu pede o desenho a quem sabe montá-la, e a árvore
   * chega por prop, como as notificações e o aviso. Tarefas e funil de vendas usam a mesma peça.
   */
  tree?: "tarefas" | "funis";
  /**
   * A pasta troca o menu inteiro por uma camada só dela, com voltar, em vez de abrir no lugar (2026-12-06, a
   * pedido: "faça tarefas ser o único grupo que abre uma nova aba do menu lateral, para conseguirmos ver tudo").
   * É a árvore longa que pede a tela toda; as outras pastas seguem abrindo para baixo.
   */
  layer?: boolean;
  /** Pasta à vista no menu, com cadeado, mas que ainda não abre: as páginas dela ficam fora da busca. */
  locked?: boolean;
};

export type NavEntry = NavLink | NavFolder;

export type NavGroup = { title: string; icon: Icon; hue: string; entries: NavEntry[] };

export function isFolder(entry: NavEntry): entry is NavFolder {
  return "items" in entry;
}

const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * A página em vigor é a própria rota ou qualquer coisa abaixo dela: `/clientes/abc` é `/clientes`. Menos quando
 * outra página do menu é mais específica (2026-10-27, com as contas bancárias): `/financeiro/contas` é a página
 * das contas, e a visão geral em `/financeiro` não pode acender junto.
 */
export function isCurrent(pathname: string, href: string) {
  if (!under(pathname, href)) return false;
  if (pathname === href) return true;
  return !navHrefs().some((other) => other.length > href.length && other.startsWith(`${href}/`) && under(pathname, other));
}

const navHrefs = () => navGroups.flatMap((group) => group.entries.flatMap((entry) => (isFolder(entry) ? entry.items.map((item) => item.href as string) : [entry.href as string])));

/** Um degrau da rota que o topo mostra: o nome e o glifo com que o menu o desenha. */
export type NavCrumb = { label: string; icon: Icon };

/** Onde a página mora no menu: a rota até ela à esquerda do topo e o nome dela no meio. */
export type NavLocation = {
  /** O grupo do menu onde a página mora. */
  group: NavCrumb;
  /** A pasta, quando a página mora numa; a rota solta não tem. */
  folder?: NavCrumb;
  page: NavLink;
};

/**
 * Acha no menu onde a rota está, para o topo da página dizer a mesma coisa que o menu diz. Sai daqui, e
 * não de um mapa novo, porque `navGroups` já é a fonte única das rotas: página que nasce no menu ganha o
 * topo de graça, e página que não está lá não inventa um nome.
 *
 * Entre duas rotas que casam, ganha a mais específica: `/orcamentos/novo` é "Gerar orçamento", e não
 * "Acompanhar", que também casaria por prefixo.
 */
export function navLocation(pathname: string): NavLocation | null {
  const found: NavLocation[] = [];

  for (const group of navGroups) {
    const crumb: NavCrumb = { label: group.title, icon: group.icon };

    for (const entry of group.entries) {
      if (isFolder(entry)) {
        for (const item of entry.items) {
          if (isCurrent(pathname, item.href)) {
            found.push({ group: crumb, folder: { label: entry.label, icon: entry.icon }, page: item });
          }
        }
      } else if (isCurrent(pathname, entry.href)) {
        found.push({ group: crumb, page: entry });
      }
    }
  }

  return found.sort((a, b) => b.page.href.length - a.page.href.length)[0] ?? null;
}

/** Página do menu já achatada, com o nome de onde ela mora, para a busca mostrar o contexto. */
export type NavResult = NavLink & { section: string; hue: string };

/** Atalho da busca: o matiz é o mesmo modelo do Badge, um token de cor que a pílula tinge sozinha. */
export type NavHighlight = NavLink & { hue: string };

// Só rota que existe entra aqui: `href` é tipado por rota e link para página inventada nem compila.
// Todos os módulos liberados em 2026-12-06, a pedido: "libere todos os módulos o acesso, para irmos trabalhando 1
// a 1". O `locked` segue no tipo para quando um módulo precisar voltar a ficar à vista e fechado.
// O relatório da referência fica de fora até a página nascer; o calendário nasceu como Agenda em 2026-12-14.
export const navGroups: NavGroup[] = [
  {
    title: "Trabalho",
    icon: SquaresFourIcon,
    hue: "var(--sys-blue)",
    entries: [
      { label: "Painel", href: "/dashboard", icon: SquaresFourIcon },
      /* A agenda logo abaixo do Painel (2026-12-14, a pedido: "quero fazer um módulo de agenda"): é o que se abre
         de manhã para ver o dia, da pessoa por padrão e da equipe pelo filtro. */
      { label: "Agenda", href: "/agenda", icon: CalendarDotsIcon },
      /* Os canais de mensagem numa pasta só, logo abaixo do Painel (2026-12-06, a pedido: "crie um módulo de
         Instagram igual ao WhatsApp e coloque ambos em um grupo"): é onde se trabalha o dia inteiro. */
      {
        label: "Mensagens",
        icon: ChatsCircleIcon,
        hue: "var(--sys-green)",
        items: [
          { label: "WhatsApp", href: "/whatsapp", icon: WhatsappLogoIcon },
          /* O módulo do WhatsApp junto da caixa dele (2026-12-09, a pedido: "deixe tudo ligado a um módulo de forma
             organizada"): transmissões, os segmentos que elas usam e os modelos que a Meta aprova. */
          { label: "Transmissões", href: "/whatsapp/transmissoes", icon: MegaphoneIcon },
          { label: "Segmentos", href: "/whatsapp/segmentos", icon: UsersThreeIcon },
          { label: "Modelos", href: "/whatsapp/modelos", icon: ChatTextIcon },
          /* As respostas rápidas em página própria, como os modelos (2026-12-14, a pedido): valem para o WhatsApp e
             para o Instagram, e antes só se chegava a elas pelo raio do campo de uma conversa. */
          { label: "Respostas rápidas", href: "/whatsapp/respostas-rapidas", icon: LightningIcon },
          { label: "Instagram", href: "/instagram", icon: InstagramLogoIcon },
          /* Os comentários das publicações e das lives do Instagram, com resposta pública e privada (2026-12-13). */
          { label: "Comentários", href: "/instagram/comentarios", icon: ChatCircleTextIcon },
        ],
      },
      {
        label: "Tarefas",
        icon: ListChecksIcon,
        hue: "var(--sys-cyan)",
        tree: "tarefas",
        layer: true,
        items: [{ label: "Todas as tarefas", href: "/tarefas", icon: ListChecksIcon }],
      },
      {
        label: "Projetos",
        icon: BriefcaseIcon,
        hue: "var(--sys-indigo)",
        items: [
          { label: "Todos os projetos", href: "/projetos", icon: BriefcaseIcon },
          { label: "Aprovações", href: "/aprovacoes", icon: CheckSquareOffsetIcon },
        ],
      },
    ],
  },
  {
    /* O que se vende e como: o funil das oportunidades e o caminho do documento, do orçamento à nota
       (2026-12-06, a pedido: "faça ter orçamento, pedido e nota"). */
    title: "Vendas",
    icon: FunnelIcon,
    hue: "var(--sys-orange)",
    entries: [
      {
        label: "Funil de vendas",
        icon: FunnelIcon,
        hue: "var(--sys-teal)",
        tree: "funis",
        items: [{ label: "Todas as oportunidades", href: "/crm", icon: FunnelIcon }],
      },
      {
        label: "Comercial",
        icon: CalculatorIcon,
        hue: "var(--sys-orange)",
        items: [
          { label: "Orçamentos", href: "/orcamentos", icon: CalculatorIcon },
          { label: "Pedidos", href: "/pedidos", icon: ShoppingCartIcon },
          { label: "Notas fiscais", href: "/notas-fiscais", icon: ReceiptIcon },
          { label: "Contratos", href: "/contratos", icon: SignatureIcon },
        ],
      },
    ],
  },
  {
    /* A base que as outras áreas usam: quem compra, quem fornece e o que se vende. A pasta se chamava
       Clientes e guardava uma página Clientes, o que não dizia nada (2026-12-06, a pedido). */
    title: "Cadastros",
    icon: DatabaseIcon,
    hue: "var(--sys-teal)",
    entries: [
      {
        label: "Cadastros",
        icon: DatabaseIcon,
        hue: "var(--sys-teal)",
        items: [
          { label: "Clientes", href: "/clientes", icon: AddressBookIcon },
          { label: "Fornecedores", href: "/fornecedores", icon: TruckIcon },
          /* Produto e serviço em páginas próprias (2026-12-10, a pedido: "venda tanto de produto quanto serviço
             segmentado"): o catálogo único virou duas listas, cada uma com os campos e as colunas dela. */
          { label: "Produtos", href: "/produtos", icon: PackageIcon },
          { label: "Serviços", href: "/servicos", icon: WrenchIcon },
        ],
      },
    ],
  },
  {
    /* Falar com quem já é cliente ou pode ser: campanhas, formulários de captação e a satisfação. */
    title: "Relacionamento",
    icon: MegaphoneIcon,
    hue: "var(--sys-purple)",
    entries: [
      {
        label: "Marketing",
        icon: MegaphoneIcon,
        hue: "var(--sys-purple)",
        items: [
          { label: "E-mail marketing", href: "/marketing/email", icon: EnvelopeSimpleIcon },
          { label: "Fluxos", href: "/marketing/fluxos", icon: ChatsCircleIcon },
          { label: "Formulários", href: "/formularios", icon: ClipboardTextIcon },
        ],
      },
      {
        label: "Satisfação",
        icon: GaugeIcon,
        hue: "var(--sys-yellow)",
        items: [
          { label: "Resultados do NPS", href: "/nps/resultados", icon: ChartBarIcon },
          { label: "Pesquisas", href: "/nps/pesquisas", icon: ClipboardTextIcon },
          { label: "Disparos", href: "/nps/disparos", icon: LightningIcon },
          { label: "Envios", href: "/nps/envios", icon: PaperPlaneTiltIcon },
          { label: "Respostas", href: "/nps/respostas", icon: TrayIcon },
          { label: "Tratativas", href: "/nps/tratativas", icon: HeadsetIcon },
          { label: "Feedbacks", href: "/feedbacks", icon: ChatCircleTextIcon },
        ],
      },
    ],
  },
  {
    title: "Gestão",
    icon: CurrencyCircleDollarIcon,
    hue: "var(--sys-green)",
    entries: [
      /* Liberado em 2026-10-27, a pedido: "libere o financeiro, vamos começar a trabalhar nele". */
      {
        label: "Financeiro",
        icon: CurrencyCircleDollarIcon,
        hue: "var(--sys-green)",
        items: [
          { label: "Fluxo de caixa", href: "/financeiro", icon: ChartLineUpIcon },
          { label: "Contas a receber", href: "/financeiro/a-receber", icon: ArrowCircleDownIcon },
          { label: "Recebimentos", href: "/financeiro/recebimentos", icon: HandCoinsIcon },
          { label: "Contas a pagar", href: "/financeiro/a-pagar", icon: ArrowCircleUpIcon },
          { label: "Movimentações", href: "/financeiro/movimentacoes", icon: ArrowsDownUpIcon },
          { label: "Cobranças", href: "/cobrancas", icon: CreditCardIcon },
          { label: "Despesas", href: "/despesas", icon: ReceiptIcon },
          { label: "Contas bancárias", href: "/financeiro/contas", icon: BankIcon },
          { label: "Transferências", href: "/financeiro/transferencias", icon: ArrowsLeftRightIcon },
        ],
      },
      /* O estoque (2026-12-10, a pedido: "faça também a parte para controle de estoque"): os saldos com a reserva e o
         aviso de estoque baixo, e o histórico de entradas, saídas e ajustes. */
      {
        label: "Estoque",
        icon: StackIcon,
        hue: "var(--sys-brown)",
        items: [
          { label: "Saldos", href: "/estoque", icon: StackIcon },
          { label: "Movimentações", href: "/estoque/movimentacoes", icon: ArrowsDownUpIcon },
        ],
      },
      {
        label: "Automação e IA",
        icon: FlowArrowIcon,
        hue: "var(--sys-indigo)",
        items: [
          { label: "Automações", href: "/automacoes", icon: FlowArrowIcon },
          { label: "Inteligência artificial", href: "/ia", icon: SparkleIcon },
        ],
      },
    ],
  },
  {
    title: "Presença e equipe",
    icon: UserIcon,
    hue: "var(--sys-pink)",
    entries: [
      /* O portfólio solto, sem a pasta "Perfil profissional" (a pedido, 2026-12-06: "deixe portfólio sozinho, já que
         só tem ele no grupo, e mude o ícone dele"): currículo e conquistas saíram, e a pasta ficou com um item só. */
      { label: "Portfólio", href: "/portfolio", icon: GalleryIcon },
      /* Membros solto, sem a pasta "Equipe" (a pedido, 2026-12-07: "deixe membros fora de equipe, não tem
         necessidade"): a pasta só guardava ele. */
      { label: "Membros", href: "/configuracoes/equipe", icon: UsersThreeIcon },
      /* A página de metas (2026-12-14, a pedido): a meta do mês da equipe e de cada colaborador, com o faturado, a
         venda e a comissão de cada um. Ao lado de Membros, porque é de gente que ela fala. */
      { label: "Metas", href: "/metas", icon: TargetIcon },
    ],
  },
  {
    title: "Configurações",
    icon: GearSixIcon,
    hue: "var(--sys-gray)",
    entries: [
      {
        label: "Configurações",
        icon: GearSixIcon,
        hue: "var(--sys-gray)",
        items: [
          { label: "Conta", href: "/configuracoes", icon: UserCircleIcon },
          { label: "Equipe", href: "/configuracoes/perfil-da-equipe", icon: BuildingsIcon },
          { label: "Domínio", href: "/configuracoes/dominio", icon: GlobeIcon },
          { label: "Canais", href: "/configuracoes/integracoes/canais", icon: ChatsCircleIcon },
          { label: "Recebimentos", href: "/configuracoes/integracoes/recebimentos", icon: CurrencyCircleDollarIcon },
          { label: "Webhooks", href: "/configuracoes/integracoes/webhooks", icon: WebhooksLogoIcon },
          { label: "API", href: "/configuracoes/integracoes/api", icon: CodeIcon },
          { label: "Plano e assinatura", href: "/configuracoes/plano", icon: CreditCardIcon },
        ],
      },
    ],
  },
];

// Pasta some no achatado: quem procura digita o nome da página, e não o da gaveta onde ela mora. O
// nome da gaveta vira contexto na segunda linha, senão "Acompanhar" e "Visão geral" não dizem nada
// fora do menu.
export function navLinks(): NavResult[] {
  return navGroups.flatMap((group) =>
    group.entries.flatMap((entry) =>
      isFolder(entry)
        ? entry.locked
          ? []
          : entry.items.filter((item) => !item.locked).map((item) => ({ ...item, section: entry.label, hue: entry.hue }))
        : entry.locked
          ? []
          : [{ ...entry, section: group.title, hue: group.hue }],
    ),
  );
}

/** Atalhos em pílula na busca: o punhado de páginas que se abre todo dia, com rótulo próprio,
 *  porque dentro da pasta elas se chamam "Acompanhar" ou "Visão geral". Cada uma tem matiz fixo,
 *  para a pessoa achar pela cor antes de ler. */
export const navHighlights: NavHighlight[] = [
  { label: "Tarefas", href: "/tarefas", icon: ListChecksIcon, hue: "var(--sys-cyan)" },
  { label: "Oportunidades", href: "/crm", icon: FunnelIcon, hue: "var(--sys-cyan)" },
  { label: "Clientes", href: "/clientes", icon: AddressBookIcon, hue: "var(--sys-teal)" },
  { label: "Orçamentos", href: "/orcamentos", icon: CalculatorIcon, hue: "var(--sys-orange)" },
  { label: "Contratos", href: "/contratos", icon: SignatureIcon, hue: "var(--sys-purple)" },
];

/**
 * O menu do cargo só de tarefas (2026-10-28): a pasta Tarefas, com a árvore do que foi liberado, e as
 * configurações da própria conta. O resto do produto nem aparece, porque o servidor devolveria a pessoa às tarefas.
 */
export function tasksRoleNav(): NavGroup[] {
  return navGroups
    .map((group) => ({
      ...group,
      entries: group.entries.flatMap((entry): NavEntry[] => {
        if (!isFolder(entry)) return tasksRoleAllows(entry.href) ? [entry] : [];
        if (entry.tree === "tarefas") return [entry];
        const items = entry.items.filter((item) => tasksRoleAllows(item.href));
        return items.length > 0 && !entry.tree ? [{ ...entry, items }] : [];
      }),
    }))
    .filter((group) => group.entries.length > 0);
}
