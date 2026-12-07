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

/** A Meta (WhatsApp e Instagram): sem as duas, a conexão de canal fica de pé, mas o webhook de chegada não confere. */
export function hasMeta() {
  return Boolean(process.env.META_APP_SECRET && process.env.META_VERIFY_TOKEN);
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
  ai: define(
    "OpenAI",
    z.object({
      OPENAI_API_KEY: z.string().startsWith("sk-"),
      OPENAI_MODEL: z.string().min(1).default("gpt-4o-mini"),
    }),
    () => ({ OPENAI_API_KEY: process.env.OPENAI_API_KEY, OPENAI_MODEL: process.env.OPENAI_MODEL }),
  ),
};
