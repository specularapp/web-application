import { z } from "zod";

export const portfolioProjectSchema = z.object({ id: z.uuid("Projeto inválido"), shown: z.boolean() });

/** O endereço público da pessoa: `/p/<slug>`. Mesmo formato do slug de equipe, que o banco também confere. */
export const portfolioSlugSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "O endereço precisa de ao menos 3 caracteres")
    .max(40, "Endereço longo demais")
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Só letras minúsculas, números e hifens"),
});
