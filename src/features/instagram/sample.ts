import { conversation, fromContact, fromTeam, sampleQuickReplies, sampleStages, sampleTeam } from "@/features/inbox/sample-kit";
import type { InboxConversation, InboxSample } from "@/features/inbox/types";

/*
 * Dados de exemplo das mensagens diretas do Instagram enquanto a integração não existe. No Instagram quem começa é
 * sempre o contato (resposta a story, comentário que virou conversa, anúncio de mensagem), então não há modelos e
 * toda conversa já nasce com a mensagem dele.
 */

const story = (id: string) => ({ id, text: "Respondeu ao seu story", author: "agent" as const, kind: "image" as const });

export function buildInstagramSample(now: Date): InboxSample {
  const base = now.getTime();

  const conversations: InboxConversation[] = [
    conversation(base, {
      id: "ig-julia",
      status: "aberta",
      assigneeId: "u-ana",
      unread: 2,
      pinned: false,
      starred: true,
      contact: {
        id: "ig-p-julia",
        name: "Júlia Martins",
        username: "juliamartins.arq",
        company: "Martins Arquitetura",
        role: "Arquiteta",
        city: "Curitiba, PR",
        tags: ["Lead quente", "Site"],
        source: "instagram",
        origin: { campaign: "Story do portfólio", utmSource: "instagram", utmMedium: "story", device: "iPhone", location: "Curitiba, PR" },
        stage: "conversa",
        createdDaysAgo: 2,
      },
      messages: [
        fromContact(2900, "Que lindo esse site! Vocês fazem para escritório pequeno?", { replyTo: story("ig-julia-story") }),
        fromTeam(2880, "Oi, Júlia! Fazemos sim, a maior parte dos nossos clientes é escritório pequeno. Quer que eu te mostre alguns?", "Ana Ribeiro"),
        fromContact(2875, "Quero!"),
        fromTeam(2860, "Separei três parecidos com o que você faz 👇", "Ana Ribeiro", "read", { kind: "image", attachment: { name: "portfolio-arquitetura.jpg", size: 640_000 } }),
        fromContact(18, "Adorei o segundo. Quanto fica mais ou menos?"),
        fromContact(17, "E em quanto tempo fica pronto?"),
      ],
    }),
    conversation(base, {
      id: "ig-pedro",
      status: "aberta",
      assigneeId: null,
      unread: 1,
      pinned: false,
      starred: false,
      waitingMinutes: 40,
      contact: {
        id: "ig-p-pedro",
        name: "Pedro Alves",
        username: "cafe.donapedra",
        company: "Café Dona Pedra",
        city: "Belo Horizonte, MG",
        tags: [],
        source: "anuncio",
        origin: { campaign: "Cardápio digital", ad: "Reels cardápio", utmSource: "instagram", utmMedium: "cpc", device: "Android", location: "Belo Horizonte, MG" },
        stage: "novo",
        createdDaysAgo: 0,
      },
      messages: [fromContact(40, "Vi o anúncio do cardápio digital. Funciona com QR code na mesa?")],
    }),
    conversation(base, {
      id: "ig-larissa",
      status: "aguardando",
      assigneeId: "u-bruno",
      unread: 0,
      pinned: true,
      starred: false,
      contact: {
        id: "ig-p-larissa",
        name: "Larissa Prado",
        username: "larissaprado.doces",
        company: "Larissa Prado Doces",
        city: "Campinas, SP",
        tags: ["Identidade visual", "Orçamento enviado"],
        source: "instagram",
        origin: { campaign: "Post de identidade visual", utmSource: "instagram", utmMedium: "comentario" },
        stage: "proposta",
        createdDaysAgo: 6,
      },
      messages: [
        fromContact(8300, "Comentei no post de vocês, queria saber da identidade visual"),
        fromTeam(8250, "Oi, Larissa! Vi seu comentário. Me conta da sua marca: já tem logo ou começamos do zero?", "Bruno Lima"),
        fromContact(8200, "Do zero! Hoje uso só o nome escrito"),
        fromTeam(1500, "Te mandei a proposta por e-mail com três caminhos de estilo. Qualquer dúvida, me chama aqui.", "Bruno Lima", "read"),
        fromContact(1440, "Recebi! Vou olhar com calma no fim de semana"),
        fromTeam(1420, "Combinado! 😊", "Bruno Lima", "read"),
      ],
    }),
    conversation(base, {
      id: "ig-marcos",
      status: "aberta",
      assigneeId: "u-carla",
      unread: 0,
      pinned: false,
      starred: false,
      contact: {
        id: "ig-p-marcos",
        name: "Marcos Teixeira",
        username: "marcos.tx",
        city: "Porto Alegre, RS",
        tags: ["Cliente", "Suporte"],
        source: "organico",
        stage: "fechado",
        createdDaysAgo: 120,
      },
      messages: [
        fromContact(95, "Oi! O formulário de contato do site parou de enviar e-mail"),
        fromTeam(80, "Oi, Marcos! Já estou olhando. Você lembra desde quando?", "Carla Mendes"),
        fromContact(75, "Desde ontem, acho"),
        fromTeam(10, "Achei: o provedor de e-mail trocou a senha de envio. Já corrigi, pode testar?", "Carla Mendes", "delivered"),
      ],
    }),
    conversation(base, {
      id: "ig-bianca",
      status: "aberta",
      assigneeId: null,
      unread: 0,
      pinned: false,
      starred: false,
      contact: {
        id: "ig-p-bianca",
        name: "Bianca Rocha",
        username: "biancarocha.studio",
        company: "Studio Rocha",
        tags: ["Parceiro"],
        source: "instagram",
        stage: "conversa",
        createdDaysAgo: 15,
      },
      messages: [
        fromContact(4300, "Oi! Sou fotógrafa e queria propor uma parceria: eu indico vocês e vocês me indicam"),
        fromTeam(4250, "Oi, Bianca! Adoramos a ideia. Podemos marcar uma chamada para conversar?", "Ana Ribeiro"),
        fromContact(3100, "Pode ser! Semana que vem fica melhor para mim"),
      ],
    }),
    conversation(base, {
      id: "ig-thiago",
      status: "resolvida",
      assigneeId: "u-diego",
      unread: 0,
      pinned: false,
      starred: false,
      contact: {
        id: "ig-p-thiago",
        name: "Thiago Ramos",
        username: "thiagoramos.dev",
        city: "Recife, PE",
        tags: ["Lead frio"],
        source: "instagram",
        stage: "novo",
        createdDaysAgo: 30,
      },
      messages: [
        fromContact(30000, "Vocês contratam freelancer de front-end?"),
        fromTeam(29900, "Oi, Thiago! No momento não, mas guardamos o seu perfil para as próximas vagas.", "Diego Souza"),
        fromContact(29800, "Valeu!"),
      ],
    }),
  ];

  return { now: now.toISOString(), me: "u-ana", team: sampleTeam, conversations, templates: [], quickReplies: sampleQuickReplies, stages: sampleStages };
}
