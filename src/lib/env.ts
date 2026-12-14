import { z } from "zod";

type Reader = () => Record<string, string | undefined>;

function define<T extends z.ZodObject>(service: string, schema: T, read: Reader) {
  let cached: z.infer<T> | undefined;
  return (): z.infer<T> => {
    if (cached) return cached;
    const parsed = schema.safeParse(read());
    if (!parsed.success) {
      /* O recado não cita o `.env.local`: em produção as variáveis moram no painel da hospedagem, e mandar
         olhar um arquivo que não existe lá desviava quem foi corrigir. */
      const fields = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
      throw new Error(`Configuração inválida para ${service}: confira ${fields} no ambiente.`);
    }
    cached = parsed.data;
    return cached;
  };
}

export function isHomologation() {
  return process.env.NODE_ENV !== "production" || process.env.VERCEL_ENV === "preview";
}

export function hasTurnstile() {
  return Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

export function hasResend() {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL);
}

export function hasStripe() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);
}

/** A Meta (WhatsApp, Instagram e Messenger): sem as duas, a conexão de canal fica de pé, mas o webhook de chegada não confere. */
export function hasMeta() {
  return Boolean(process.env.META_APP_SECRET && process.env.META_VERIFY_TOKEN);
}

/** O canal tem o que o login da Meta pede neste ambiente: o app (e a configuração) da Meta, ou o app do Instagram. */
export function hasMetaLogin(channel: "whatsapp" | "instagram" | "messenger") {
  /* Instagram: o login unificado (app da Meta com configuração própria, 2026-12-09) ou o login do Instagram antigo. */
  /* Com a configuração, vale o app próprio do Instagram (META_INSTAGRAM_APP_*) ou o principal (META_APP_*). */
  if (channel === "instagram") return Boolean((process.env.META_INSTAGRAM_APP_ID && process.env.META_INSTAGRAM_APP_SECRET) || (process.env.META_INSTAGRAM_CONFIG_ID && process.env.META_APP_ID && process.env.META_APP_SECRET));
  const config = channel === "whatsapp" ? process.env.META_WHATSAPP_CONFIG_ID : process.env.META_MESSENGER_CONFIG_ID;
  return Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET && config);
}

/**
 * O app próprio do Instagram (2026-12-13): um app da Meta só do Instagram, separado do app do WhatsApp, com o login
 * unificado. Com ele o Instagram usa endereços dele (retorno do login, webhook, desautorização e exclusão de dados) e
 * nada do WhatsApp muda.
 */
export function hasInstagramApp() {
  return Boolean(process.env.META_INSTAGRAM_APP_ID && process.env.META_INSTAGRAM_APP_SECRET && process.env.META_INSTAGRAM_CONFIG_ID);
}

export function hasAi() {
  return Boolean(process.env.OPENAI_API_KEY);
}

/** As respostas de exemplo do assistente, para homologar a tela sem o provedor de IA. Só com `AI_MOCK=1`. */
export function isAiMock() {
  return process.env.AI_MOCK === "1";
}

export const env = {
  supabase: define(
    "Supabase",
    z.object({
      NEXT_PUBLIC_SUPABASE_URL: z.url(),
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    }),
    () => ({
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    }),
  ),
  supabaseAdmin: define(
    "Supabase (chave secreta)",
    z.object({ SUPABASE_SECRET_KEY: z.string().min(1) }),
    () => ({ SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }),
  ),
  share: define(
    "Links públicos",
    z.object({ SHARE_LINK_SECRET: z.string().min(32) }),
    () => ({ SHARE_LINK_SECRET: process.env.SHARE_LINK_SECRET }),
  ),
  redis: define(
    "Redis",
    z.object({ REDIS_URL: z.url() }),
    () => ({ REDIS_URL: process.env.REDIS_URL }),
  ),
  resend: define(
    "Resend",
    z.object({
      RESEND_API_KEY: z.string().startsWith("re_"),
      RESEND_FROM_EMAIL: z.string().min(1),
    }),
    () => ({
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
    }),
  ),
  /** O relógio da Vercel chama `/api/cron/agenda` com este segredo no cabeçalho `Authorization`. */
  cron: define(
    "Relógio (cron)",
    z.object({ CRON_SECRET: z.string().min(16) }),
    () => ({ CRON_SECRET: process.env.CRON_SECRET }),
  ),
  resendWebhook: define(
    "Resend (webhook)",
    z.object({ RESEND_WEBHOOK_SECRET: z.string().startsWith("whsec_") }),
    () => ({ RESEND_WEBHOOK_SECRET: process.env.RESEND_WEBHOOK_SECRET }),
  ),
  stripe: define(
    "Stripe",
    z.object({ STRIPE_SECRET_KEY: z.string().startsWith("sk_") }),
    () => ({ STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY }),
  ),
  stripeWebhook: define(
    "Stripe (webhook)",
    z.object({ STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_") }),
    () => ({ STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET }),
  ),
  stripePublic: define(
    "Stripe (chave pública)",
    z.object({ NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().startsWith("pk_") }),
    () => ({ NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY }),
  ),
  turnstile: define(
    "Turnstile (chave secreta)",
    z.object({ TURNSTILE_SECRET_KEY: z.string().min(1) }),
    () => ({ TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY }),
  ),
  turnstilePublic: define(
    "Turnstile (chave pública)",
    z.object({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1) }),
    () => ({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY }),
  ),
  n8n: define(
    "n8n",
    z.object({
      N8N_WEBHOOK_URL: z.url(),
      N8N_WEBHOOK_SECRET: z.string().min(32),
    }),
    () => ({
      N8N_WEBHOOK_URL: process.env.N8N_WEBHOOK_URL,
      N8N_WEBHOOK_SECRET: process.env.N8N_WEBHOOK_SECRET,
    }),
  ),
  meta: define(
    "Meta (WhatsApp e Instagram)",
    z.object({
      META_APP_SECRET: z.string().min(16),
      META_VERIFY_TOKEN: z.string().min(16),
    }),
    () => ({ META_APP_SECRET: process.env.META_APP_SECRET, META_VERIFY_TOKEN: process.env.META_VERIFY_TOKEN }),
  ),
  /* Tudo opcional: cada canal confere o que precisa por `hasMetaLogin`, e a versão da Graph API tem padrão. */
  metaLogin: define(
    "Login da Meta",
    z.object({
      META_APP_ID: z.string().regex(/^[0-9]{5,30}$/).optional(),
      META_APP_SECRET: z.string().min(16).optional(),
      META_WHATSAPP_CONFIG_ID: z.string().regex(/^[0-9]{5,30}$/).optional(),
      META_MESSENGER_CONFIG_ID: z.string().regex(/^[0-9]{5,30}$/).optional(),
      META_INSTAGRAM_CONFIG_ID: z.string().regex(/^[0-9]{5,30}$/).optional(),
      META_INSTAGRAM_APP_ID: z.string().regex(/^[0-9]{5,30}$/).optional(),
      META_INSTAGRAM_APP_SECRET: z.string().min(16).optional(),
      /* O token de verificação do webhook do app do Instagram (`/api/webhooks/instagram`). */
      META_INSTAGRAM_VERIFY_TOKEN: z.string().min(16).optional(),
      META_GRAPH_VERSION: z.string().regex(/^v[0-9]{2}\.0$/).default("v27.0"),
    }),
    () => {
      const read = (name: string) => process.env[name] || undefined;
      return {
        META_APP_ID: read("META_APP_ID"),
        META_APP_SECRET: read("META_APP_SECRET"),
        META_WHATSAPP_CONFIG_ID: read("META_WHATSAPP_CONFIG_ID"),
        META_MESSENGER_CONFIG_ID: read("META_MESSENGER_CONFIG_ID"),
        META_INSTAGRAM_CONFIG_ID: read("META_INSTAGRAM_CONFIG_ID"),
        META_INSTAGRAM_APP_ID: read("META_INSTAGRAM_APP_ID"),
        META_INSTAGRAM_APP_SECRET: read("META_INSTAGRAM_APP_SECRET"),
        META_INSTAGRAM_VERIFY_TOKEN: read("META_INSTAGRAM_VERIFY_TOKEN"),
        META_GRAPH_VERSION: read("META_GRAPH_VERSION"),
      };
    },
  ),
  ai: define(
    "OpenAI",
    z.object({
      OPENAI_API_KEY: z.string().startsWith("sk-"),
      OPENAI_MODEL: z.string().min(1).default("gpt-4o-mini"),
    }),
    () => ({ OPENAI_API_KEY: process.env.OPENAI_API_KEY, OPENAI_MODEL: process.env.OPENAI_MODEL }),
  ),
};
