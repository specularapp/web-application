import "server-only";
import { getRedis } from "@/lib/redis/client";

export type RateLimitRule = { limit: number; windowSeconds: number };

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
};

export const rateLimitRules = {
  auth: { limit: 10, windowSeconds: 60 },
  authTotal: { limit: 30, windowSeconds: 60 },
  authEmail: { limit: 5, windowSeconds: 900 },
  action: { limit: 120, windowSeconds: 60 },
  // Cobrança cria cliente, assinatura e intenção de pagamento no Stripe: o teto de 120 por minuto
  // das ações comuns é frouxo demais para uma chamada que sai para fora e mexe em dinheiro.
  billing: { limit: 20, windowSeconds: 60 },
  ai: { limit: 20, windowSeconds: 60 },
  publicLink: { limit: 30, windowSeconds: 60 },
  // Responder um formulário pode criar ou atualizar um cliente. O limite menor reduz envios repetidos sem
  // atrapalhar quem corrige uma resposta e tenta novamente.
  publicForm: { limit: 8, windowSeconds: 900 },
  // O endereço de webhook de uma automação (2026-12-06): cada chamada roda um fluxo inteiro, então o teto é por
  // endereço, e não só por origem, para um integrador barulhento não derrubar a automação de ninguém.
  automationWebhook: { limit: 60, windowSeconds: 60 },
  // A Meta manda em rajada quando a conversa esquenta; o teto existe para um corpo forjado em massa não rodar fluxo.
  metaWebhook: { limit: 600, windowSeconds: 60 },
  // A volta do login da Meta é pública (o navegador chega sem passar pelo proxy): poucas por minuto bastam para
  // quem conecta um canal, e o teto segura quem tenta adivinhar um `state`.
  metaOAuth: { limit: 20, windowSeconds: 60 },
  // A chave de API traz o próprio teto por minuto (2026-10-29); este é só o padrão de quem não passa a regra.
  apiKey: { limit: 60, windowSeconds: 60 },
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitScope = keyof typeof rateLimitRules;

const slidingWindow = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
local start = now - window

redis.call('ZREMRANGEBYSCORE', key, '-inf', start)
local used = redis.call('ZCARD', key)

if used >= limit then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  local retry = window
  if oldest[2] then
    retry = math.ceil((tonumber(oldest[2]) + window - now) / 1000)
  end
  if retry < 1 then retry = 1 end
  return { 0, 0, retry }
end

redis.call('ZADD', key, now, member)
redis.call('PEXPIRE', key, window)
return { 1, limit - used - 1, 0 }
`;

const windowCount = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
return redis.call('ZCARD', key)
`;

function allow(rule: RateLimitRule): RateLimitResult {
  return { allowed: true, limit: rule.limit, remaining: rule.limit - 1, retryAfterSeconds: 0 };
}

export async function peekRateLimit(scope: RateLimitScope, identifier: string): Promise<boolean> {
  const rule = rateLimitRules[scope];
  try {
    const used = await getRedis().eval(
      windowCount,
      1,
      `ratelimit:${scope}:${identifier}`,
      Date.now().toString(),
      (rule.windowSeconds * 1000).toString(),
    );
    return Number(used) < rule.limit;
  } catch {
    return true;
  }
}

export async function checkRateLimit(
  scope: RateLimitScope,
  identifier: string,
  requestId: string,
  rule: RateLimitRule = rateLimitRules[scope],
): Promise<RateLimitResult> {
  const key = `ratelimit:${scope}:${identifier}`;
  const windowMs = rule.windowSeconds * 1000;

  try {
    const raw = await getRedis().eval(
      slidingWindow,
      1,
      key,
      Date.now().toString(),
      windowMs.toString(),
      rule.limit.toString(),
      requestId,
    );

    const [allowed, remaining, retryAfterSeconds] = raw as [number, number, number];
    return {
      allowed: allowed === 1,
      limit: rule.limit,
      remaining,
      retryAfterSeconds,
    };
  } catch {
    return allow(rule);
  }
}

export function clientIp(headers: Headers) {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip") ?? "desconhecido";
}

export function rateLimitHeaders(result: RateLimitResult) {
  const headers: Record<string, string> = {
    "RateLimit-Limit": result.limit.toString(),
    "RateLimit-Remaining": result.remaining.toString(),
  };
  if (!result.allowed) headers["Retry-After"] = result.retryAfterSeconds.toString();
  return headers;
}
