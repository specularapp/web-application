import {
  ArrowsClockwiseIcon,
  BooksIcon,
  BrainIcon,
  ChatsCircleIcon,
  ClockIcon,
  FlagIcon,
  HandshakeIcon,
  HeadsetIcon,
  HeartIcon,
  KanbanIcon,
  LightbulbIcon,
  LightningIcon,
  ListChecksIcon,
  MicrophoneIcon,
  TargetIcon,
  UsersThreeIcon,
  type Icon,
} from "@/components/ui/icon";

/**
 * O catálogo de habilidades do perfil (2026-12-06, a pedido: "habilidades precisa mapear tecnologias e soft skills,
 * cada uma com um ícone e logos reais, não só focado em programação, e sim em design etc., num contexto geral, mas sem
 * ser tão abrangente"). As ferramentas levam a logo real, de `public/brands/` (as que a casa já tinha) ou de
 * `public/brands/skills/` (baixadas do Simple Icons, CC0); as comportamentais levam um glifo. O que a pessoa escreve e
 * não está aqui continua valendo, só que com o glifo genérico.
 */
export type SkillKind = "tool" | "soft";

export type SkillArea = "design" | "dev" | "gestao" | "ia" | "soft";

export type Skill = {
  label: string;
  kind: SkillKind;
  area: SkillArea;
  /** A logo, pelo nome que o `BrandIcon` entende. */
  logo?: string;
  /** A logo de uma cor só (ou escura demais para o tema escuro), desenhada na cor do texto. */
  mono?: boolean;
  /** O glifo das comportamentais. */
  icon?: Icon;
  /** Outros jeitos de escrever a mesma coisa, para a busca e para reconhecer o que foi digitado. */
  aliases?: string[];
};

const tool = (area: Exclude<SkillArea, "soft">, label: string, logo: string, extra: Partial<Skill> = {}): Skill => ({ label, kind: "tool", area, logo, ...extra });
const soft = (label: string, icon: Icon, aliases: string[] = []): Skill => ({ label, kind: "soft", area: "soft", icon, aliases });

export const skillCatalog: Skill[] = [
  // Design, vídeo e 3D
  tool("design", "Figma", "figma"),
  tool("design", "Photoshop", "adobephotoshop", { aliases: ["adobe photoshop", "ps"] }),
  tool("design", "Illustrator", "adobeillustrator", { aliases: ["adobe illustrator"] }),
  tool("design", "Adobe XD", "adobexd", { aliases: ["xd"] }),
  tool("design", "Premiere Pro", "adobepremierepro", { aliases: ["adobe premiere", "premiere"] }),
  tool("design", "After Effects", "after-effects", { aliases: ["adobe after effects", "ae"] }),
  tool("design", "Canva", "canva"),
  tool("design", "Framer", "skills/framer"),
  tool("design", "Sketch", "skills/sketch"),
  tool("design", "Blender", "skills/blender"),
  tool("design", "DaVinci Resolve", "skills/davinciresolve", { mono: true, aliases: ["davinci"] }),
  tool("design", "Lottie", "skills/lottiefiles", { aliases: ["lottiefiles"] }),
  tool("design", "Webflow", "webflow"),
  tool("design", "Inkscape", "skills/inkscape", { mono: true }),
  tool("design", "AutoCAD", "skills/autocad", { aliases: ["cad"] }),
  tool("design", "SketchUp", "skills/sketchup"),
  tool("design", "Rhino", "skills/rhinoceros", { aliases: ["rhinoceros"] }),
  // Desenvolvimento
  tool("dev", "HTML", "html5", { aliases: ["html5"] }),
  tool("dev", "CSS", "css", { aliases: ["css3"] }),
  tool("dev", "JavaScript", "javascript", { aliases: ["js"] }),
  tool("dev", "TypeScript", "typescript", { aliases: ["ts"] }),
  tool("dev", "React", "react", { aliases: ["reactjs", "react native"] }),
  tool("dev", "Next.js", "nextjs", { mono: true, aliases: ["next", "nextjs"] }),
  tool("dev", "Vue.js", "vuejs", { aliases: ["vue"] }),
  tool("dev", "Node.js", "nodejs", { aliases: ["node"] }),
  tool("dev", "Python", "python"),
  tool("dev", "PHP", "php"),
  tool("dev", "Java", "java"),
  tool("dev", "C#", "c#", { aliases: ["csharp", "c sharp"] }),
  tool("dev", ".NET", "skills/dotnet", { aliases: ["dotnet", "asp.net"] }),
  tool("dev", "Go", "skills/go", { aliases: ["golang"] }),
  tool("dev", "Rust", "skills/rust", { mono: true }),
  tool("dev", "Angular", "angular"),
  tool("dev", "Svelte", "skills/svelte"),
  tool("dev", "Astro", "skills/astro"),
  tool("dev", "Nuxt", "nuxtjs", { aliases: ["nuxtjs"] }),
  tool("dev", "Vite", "vitejs", { aliases: ["vitejs"] }),
  tool("dev", "Sass", "sass", { aliases: ["scss"] }),
  tool("dev", "Express", "express", { mono: true, aliases: ["expressjs"] }),
  tool("dev", "NestJS", "nestjs", { aliases: ["nest"] }),
  tool("dev", "Laravel", "skills/laravel"),
  tool("dev", "Django", "skills/django", { mono: true }),
  tool("dev", "FastAPI", "fastAPI"),
  tool("dev", "GraphQL", "skills/graphql"),
  tool("dev", "Prisma", "skills/prisma", { mono: true }),
  tool("dev", "Expo", "skills/expo", { mono: true }),
  tool("dev", "Tailwind CSS", "tailwindcss", { aliases: ["tailwind"] }),
  tool("dev", "Flutter", "flutter"),
  tool("dev", "Swift", "swift"),
  tool("dev", "Kotlin", "kotlin"),
  tool("dev", "Git", "git"),
  tool("dev", "GitHub", "networks/github", { mono: true }),
  tool("dev", "Docker", "docker"),
  tool("dev", "AWS", "aws", { mono: true, aliases: ["amazon web services"] }),
  tool("dev", "Vercel", "vercel", { mono: true }),
  tool("dev", "Supabase", "skills/supabase"),
  tool("dev", "Firebase", "firebase"),
  tool("dev", "PostgreSQL", "postgresSQL", { aliases: ["postgres", "sql"] }),
  tool("dev", "MySQL", "mySQL"),
  tool("dev", "MongoDB", "mongodb", { aliases: ["mongo"] }),
  tool("dev", "Redis", "redis"),
  tool("dev", "Kubernetes", "kubernetes", { aliases: ["k8s"] }),
  tool("dev", "Google Cloud", "googlecloud", { aliases: ["gcp"] }),
  tool("dev", "Cloudflare", "cloudflare"),
  tool("dev", "Android", "android"),
  tool("dev", "Jest", "jest"),
  tool("dev", "Postman", "skills/postman"),
  tool("dev", "Stripe", "skills/stripe"),
  tool("dev", "WordPress", "wordpress", { aliases: ["wp"] }),
  tool("dev", "Shopify", "skills/shopify"),
  tool("dev", "Wix", "skills/wix"),
  tool("dev", "Unity", "skills/unity", { mono: true }),
  tool("dev", "Three.js", "threejs", { mono: true, aliases: ["threejs"] }),
  // Marketing, gestão e produtividade
  tool("gestao", "Google Analytics", "skills/googleanalytics", { aliases: ["analytics", "ga4"] }),
  tool("gestao", "Google Ads", "skills/googleads", { aliases: ["ads"] }),
  tool("gestao", "Meta Ads", "skills/meta", { aliases: ["facebook ads", "instagram ads", "meta"] }),
  tool("gestao", "HubSpot", "skills/hubspot"),
  tool("gestao", "Notion", "skills/notion", { mono: true }),
  tool("gestao", "Trello", "skills/trello"),
  tool("gestao", "Jira", "skills/jira"),
  tool("gestao", "Asana", "skills/asana"),
  tool("gestao", "ClickUp", "skills/clickup"),
  tool("gestao", "Miro", "skills/miro", { mono: true }),
  tool("gestao", "Google Sheets", "skills/googlesheets", { aliases: ["planilhas", "sheets"] }),
  tool("gestao", "n8n", "skills/n8n"),
  tool("gestao", "Zapier", "skills/zapier"),
  tool("gestao", "Make", "skills/make", { aliases: ["integromat"] }),
  // Inteligência artificial
  tool("ia", "ChatGPT", "openai", { mono: true, aliases: ["openai", "gpt", "ia", "inteligência artificial"] }),
  tool("ia", "Claude", "skills/claude", { aliases: ["anthropic"] }),
  tool("ia", "Gemini", "skills/googlegemini", { aliases: ["google gemini", "bard"] }),
  tool("ia", "GitHub Copilot", "skills/githubcopilot", { mono: true, aliases: ["copilot"] }),
  tool("ia", "Cursor", "skills/cursor", { mono: true }),
  tool("ia", "Perplexity", "skills/perplexity"),
  tool("ia", "DeepSeek", "skills/deepseek"),
  tool("ia", "Mistral", "skills/mistralai", { aliases: ["mistral ai"] }),
  tool("ia", "Hugging Face", "skills/huggingface", { aliases: ["huggingface"] }),
  tool("ia", "Ollama", "skills/ollama", { mono: true }),
  tool("ia", "LangChain", "skills/langchain"),
  tool("ia", "ElevenLabs", "skills/elevenlabs", { mono: true, aliases: ["eleven labs"] }),
  // Comportamentais
  soft("Comunicação", ChatsCircleIcon),
  soft("Liderança", FlagIcon),
  soft("Trabalho em equipe", UsersThreeIcon, ["equipe", "colaboração"]),
  soft("Criatividade", LightbulbIcon),
  soft("Gestão de tempo", ClockIcon, ["prazos"]),
  soft("Resolução de problemas", LightningIcon, ["problemas"]),
  soft("Pensamento crítico", BrainIcon, ["análise", "pensamento analítico"]),
  soft("Negociação", HandshakeIcon, ["vendas"]),
  soft("Organização", ListChecksIcon),
  soft("Adaptabilidade", ArrowsClockwiseIcon, ["flexibilidade"]),
  soft("Empatia", HeartIcon),
  soft("Oratória", MicrophoneIcon, ["apresentação", "falar em público"]),
  soft("Atendimento ao cliente", HeadsetIcon, ["atendimento", "cliente"]),
  soft("Gestão de projetos", KanbanIcon, ["projetos", "scrum", "agile"]),
  soft("Foco em resultados", TargetIcon, ["resultados", "metas"]),
  soft("Storytelling", BooksIcon, ["narrativa"]),
];

export const skillAreaLabels: Record<SkillArea, string> = {
  design: "Design, vídeo e 3D",
  dev: "Desenvolvimento",
  gestao: "Marketing e gestão",
  ia: "Inteligência artificial",
  soft: "Comportamentais",
};

/** O texto sem acento, sem maiúscula e sem pontuação, para comparar "Next.js" com "nextjs" e "Liderança" com "lideranca". */
export function skillKey(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9+#]/g, "");
}

const byKey = new Map<string, Skill>();
for (const skill of skillCatalog) {
  for (const name of [skill.label, ...(skill.aliases ?? [])]) {
    const key = skillKey(name);
    if (key && !byKey.has(key)) byKey.set(key, skill);
  }
}

/** A habilidade do catálogo pelo nome ou por um apelido exato; fora dele, nada. */
export function skillOf(name: string): Skill | undefined {
  return byKey.get(skillKey(name));
}

/** As do catálogo que batem com o que está sendo digitado, as que começam pelo texto primeiro. */
export function searchSkills(query: string, taken: string[], limit = 8): Skill[] {
  const key = skillKey(query);
  const takenKeys = new Set(taken.map(skillKey));
  const free = skillCatalog.filter((skill) => !takenKeys.has(skillKey(skill.label)));
  if (!key) return [];
  const names = (skill: Skill) => [skill.label, ...(skill.aliases ?? [])].map(skillKey);
  const exact = free.filter((skill) => names(skill).includes(key));
  const starts = free.filter((skill) => !exact.includes(skill) && names(skill).some((name) => name.startsWith(key)));
  const contains = free.filter((skill) => !exact.includes(skill) && !starts.includes(skill) && names(skill).some((name) => name.includes(key)));
  return [...exact, ...starts, ...contains].slice(0, limit);
}
