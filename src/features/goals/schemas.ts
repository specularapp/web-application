import { z } from "zod";
import { MAX_COMMISSION_TIERS, commissionBaseValues } from "./summary";

const count = z.number().int("Use um número inteiro.").min(0, "A meta não pode ser negativa.").max(100000, "Meta grande demais.");

/* A porcentagem em centésimos de ponto percentual: de 0 a 100,00%. */
const rate = z.number().int("Porcentagem inválida.").min(0, "A porcentagem não pode ser negativa.").max(10000, "A porcentagem vai até 100%.");

/** A regra de comissão: sobre o quê, a porcentagem de partida e os níveis, cada um começando acima do anterior. */
export const commissionSchema = z
  .object({
    base: z.enum(commissionBaseValues),
    rate,
    tiers: z
      .array(z.object({ from: z.number().int().min(1, "Informe a partir de quanto o nível vale.").max(999999999999, "Valor alto demais."), rate }))
      .max(MAX_COMMISSION_TIERS, `No máximo ${MAX_COMMISSION_TIERS} níveis.`),
  })
  .refine((plan) => plan.tiers.every((tier, index) => index === 0 || tier.from > plan.tiers[index - 1].from), { path: ["tiers"], message: "Cada nível começa acima do anterior." });

const targets = {
  revenue: z.number().int().min(0, "A meta não pode ser negativa.").max(999999999999, "Meta grande demais."),
  newClients: count,
  approvedQuotes: count,
};

/** As metas da equipe. A comissão é opcional para o aplicativo que ainda não manda: ausente, não mexe na regra. */
export const saveGoalsSchema = z.object({ ...targets, commission: commissionSchema.optional() });

export type SaveGoalsInput = z.infer<typeof saveGoalsSchema>;

/** As metas dos colaboradores, salvas de uma vez: os três alvos de cada pessoa. */
export const saveMemberGoalsSchema = z.object({
  /* A comissão de cada um: uma regra própria, nula para seguir a da equipe, ou ausente para não mexer. */
  members: z
    .array(z.object({ ...targets, userId: z.uuid(), commission: commissionSchema.nullable().optional() }))
    .min(1, "Nenhuma meta para salvar.")
    .max(200, "Gente demais de uma vez."),
});

export type SaveMemberGoalsInput = z.infer<typeof saveMemberGoalsSchema>;
