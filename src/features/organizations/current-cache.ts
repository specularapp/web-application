import "server-only";
import { getRedis } from "@/lib/redis/client";

/**
 * A equipe em uso de cada pessoa, guardada em Redis (2026-10-25, varredura de velocidade).
 *
 * Toda página e toda Server Action resolvem a equipe antes de ler qualquer coisa, e essa leitura do perfil é
 * uma ida ao banco: de onde a equipe trabalha até o Supabase em us-west-2 são uns 300ms, pagos em série antes
 * de cada consulta de verdade. No Redis a mesma resposta volta em uns 13ms.
 *
 * Só guarda equipe que existe: quem ainda não tem nenhuma continua indo ao banco, para o time recém-criado
 * aparecer na hora. Quem troca, cria, arquiva ou aceita convite derruba a própria chave; quem é removido por
 * outra pessoa ou perde a equipe arquivada por outra pessoa fica com o valor velho até o prazo vencer, e a RLS
 * continua recusando o que não for mais dela.
 */
const TTL_SECONDS = 120;
/* A chave mudou de nome quando o papel entrou junto (2026-12-09): o valor antigo era só o id da equipe, e ler ele
   como o formato novo daria papel vazio. Com o nome novo, o antigo vence sozinho no prazo. */
const keyOf = (userId: string) => `sp:current-membership:${userId}`;

/** A equipe em uso e o papel da pessoa nela. */
export type Membership = { organizationId: string; role: string | null };

function redisOrNull() {
  try {
    return getRedis();
  } catch {
    return null;
  }
}

/**
 * A equipe em uso e o papel nela, numa leitura só do Redis (2026-12-09, a pedido de deixar o login e as telas mais
 * rápidos). Antes o papel ia ao banco em toda página, depois da equipe e antes de qualquer outra consulta: era uma
 * viagem a mais em série. Trocar o papel de alguém derruba a chave dessa pessoa, e a RLS segue recusando o que o
 * papel novo não permite enquanto isso.
 */
export async function rememberedMembership(userId: string, load: () => Promise<Membership | null>): Promise<Membership | null> {
  const redis = redisOrNull();
  if (redis) {
    try {
      const hit = await redis.get(keyOf(userId));
      if (hit) return JSON.parse(hit) as Membership;
    } catch {
      return load();
    }
  }

  const membership = await load();
  if (redis && membership) {
    await redis.set(keyOf(userId), JSON.stringify(membership), "EX", TTL_SECONDS).catch(() => undefined);
  }
  return membership;
}

export async function forgetOrganization(...userIds: string[]) {
  const redis = redisOrNull();
  if (!redis || userIds.length === 0) return;
  await redis.del(...userIds.map(keyOf)).catch(() => undefined);
}
