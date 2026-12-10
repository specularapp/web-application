/**
 * Os dados da empresa por trás da Specular, num lugar só: o rodapé dos e-mails, as páginas legais do site
 * público (privacidade, termos, exclusão de dados) e a apresentação. O que estiver vazio não aparece em lugar
 * nenhum, para nada de exemplo ir para produção. Módulo puro, sem Next, porque os scripts de e-mail também leem.
 */
export const company = {
  name: "Specular",
  tagline: "Seu negócio em um só lugar",
  description: "Gestão completa para freelancers e agências: CRM, orçamentos, contratos, cobrança, projetos e portfólio em um só lugar.",
  site: "https://www.specular.com.br",
  app: "https://app.specular.com.br",
  /** Atendimento e assuntos de privacidade (encarregado de dados, na LGPD). */
  support: "admin@specular.com.br",
  privacy: "admin@specular.com.br",
  /* Dados públicos da Receita, conferidos na consulta da Serasa em 2026-12-09 (a rua não aparece lá). */
  legalName: "64.163.848 ALEPH SILVA RAMOS - ME",
  document: "64.163.848/0001-14",
  address: "Paty do Alferes, RJ",
  /** Onde os dados ficam guardados, para a política de privacidade e a análise da Meta. */
  processors: [
    ["Vercel", "Hospedagem do sistema e entrega das páginas", "Estados Unidos"],
    ["Supabase", "Banco de dados, autenticação e arquivos", "Estados Unidos (Oregon)"],
    ["Upstash", "Cache e controle de acesso por tempo", "Estados Unidos"],
    ["Resend", "Envio de e-mails", "Brasil (São Paulo)"],
    ["Stripe", "Pagamento da assinatura", "Estados Unidos"],
    ["Cloudflare Turnstile", "Proteção contra robôs nos formulários", "Global"],
    ["OpenAI", "Recursos de inteligência artificial, quando usados", "Estados Unidos"],
    ["Meta", "Mensagens do WhatsApp e do Instagram conectados pela equipe", "Global"],
  ] as Array<[name: string, purpose: string, region: string]>,
  social: [] as Array<[label: string, url: string, icon: "instagram" | "linkedin"]>,
};

/** As linhas de identificação legal, já sem as vazias. */
export function companyLines() {
  return [company.legalName && `${company.name}, ${company.legalName}`, company.document && `CNPJ ${company.document}`, company.address].filter(Boolean) as string[];
}
