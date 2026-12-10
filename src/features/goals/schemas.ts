import { z } from "zod";

const count = z.number().int("Use um número inteiro.").min(0, "A meta não pode ser negativa.").max(100000, "Meta grande demais.");

export const saveGoalsSchema = z.object({
  revenue: z.number().int().min(0, "A meta não pode ser negativa.").max(999999999999, "Meta grande demais."),
  newClients: count,
  approvedQuotes: count,
});

export type SaveGoalsInput = z.infer<typeof saveGoalsSchema>;
