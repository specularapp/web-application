import { z } from "zod";
import { slugify } from "@/lib/utils/slug";

export const organizationKindSchema = z.enum(["freelancer", "agency"]);
/* "tasks" é o cargo só de tarefas (2026-10-28): vê só as páginas de tarefa liberadas para ele. */
export const memberRoleSchema = z.enum(["owner", "admin", "member", "tasks"]);
export const invitableRoleSchema = z.enum(["admin", "member", "tasks"]);
export const organizationIndustrySchema = z.enum([
  "web_development",
  "mobile_development",
  "product_design",
  "brand_design",
  "design_and_development",
  "other",
]);

export type MemberRole = z.infer<typeof memberRoleSchema>;
export type InvitableRole = z.infer<typeof invitableRoleSchema>;
export type OrganizationIndustry = z.infer<typeof organizationIndustrySchema>;

/**
 * O teto de cada campo de texto da equipe, num lugar só: é daqui que sai a validação do servidor e o
 * `maxLength` do campo na tela (a pedido, 2026-09-10). O nome da equipe assina o documento do orçamento,
 * então um nome sem fim quebraria o cabeçalho da folha.
 */
export const organizationLimits = { name: 80, slug: 40, email: 120, city: 80, inviteName: 120, inviteEmail: 254 } as const;

export const organizationNameSchema = z.string().trim().min(2).max(organizationLimits.name);
export const organizationSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(organizationLimits.slug)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export const inviteNameSchema = z.string().trim().min(2).max(organizationLimits.inviteName);
export const inviteEmailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const inviteTokenSchema = z.string().regex(/^[0-9a-f]{64}$/);

export const logoContentTypeSchema = z.enum(["image/png", "image/jpeg", "image/webp"]);
export type LogoContentType = z.infer<typeof logoContentTypeSchema>;
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
export const LOGO_BUCKET = "organization-logos";

export const createOrganizationSchema = z.object({
  name: organizationNameSchema,
  slug: organizationSlugSchema,
  kind: organizationKindSchema,
});

// Quem digita "meusite.com" quer https://meusite.com, e exigir o protocolo só rende erro bobo.
export function normalizeWebsite(value: string | undefined | null) {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export const saveTeamSchema = z
  .object({
    organizationId: z.uuid().optional(),
    name: organizationNameSchema,
    industry: organizationIndustrySchema,
    website: z.string().trim().max(200).optional(),
    email: z.string().trim().toLowerCase().max(organizationLimits.email).optional(),
    phone: z.string().trim().regex(/^\d{10,11}$/).optional().or(z.literal("")),
    city: z.string().trim().max(organizationLimits.city).optional(),
    state: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).optional().or(z.literal("")),
  })
  .transform((value) => ({
    ...value,
    website: normalizeWebsite(value.website),
    email: value.email || null,
    phone: value.phone || null,
    city: value.city || null,
    state: value.state || null,
  }))
  .refine((value) => value.website === null || z.url().max(200).safeParse(value.website).success, {
    message: "Confira o endereço do site",
    path: ["website"],
  })
  .refine((value) => value.email === null || z.email().max(organizationLimits.email).safeParse(value.email).success, {
    message: "Confira o e-mail comercial",
    path: ["email"],
  });
export type SaveTeamInput = z.infer<typeof saveTeamSchema>;

export const createInviteSchema = z.object({
  organizationId: z.uuid(),
  email: inviteEmailSchema,
  name: inviteNameSchema,
  role: invitableRoleSchema,
});
export type CreateInviteInput = z.infer<typeof createInviteSchema>;

export const memberRoleChangeSchema = z.object({
  organizationId: z.uuid(),
  userId: z.uuid(),
  role: memberRoleSchema,
});

export const memberRemovalSchema = z.object({
  organizationId: z.uuid(),
  userId: z.uuid(),
});

export const inviteRemovalSchema = z.object({
  organizationId: z.uuid(),
  inviteId: z.uuid(),
});

export const inviteRoleChangeSchema = z.object({
  organizationId: z.uuid(),
  inviteId: z.uuid(),
  role: invitableRoleSchema,
});

/** `logo` é o ícone quadrado do avatar e do menu; `horizontal` é o símbolo com o nome, que os documentos levam. */
export const imageKindSchema = z.enum(["logo", "banner", "horizontal"]);
export type ImageKind = z.infer<typeof imageKindSchema>;

export const imageUploadSchema = z.object({
  organizationId: z.uuid(),
  contentType: logoContentTypeSchema,
  kind: imageKindSchema,
});

export const imageAttachSchema = z.object({
  organizationId: z.uuid(),
  path: z.string().trim().min(3).max(200),
  kind: imageKindSchema,
});

export const imageClearSchema = z.object({
  organizationId: z.uuid(),
  kind: imageKindSchema,
});

export const organizationIdSchema = z.object({ organizationId: z.uuid() });

/** Arquivar ou reabrir uma equipe: o mesmo caminho nos dois sentidos. */
export const archiveTeamSchema = z.object({ organizationId: z.uuid(), archived: z.boolean() });

// Acento vira letra simples antes do corte para "Ateliê Três" virar "atelie-tres", e não "atelie-tr-s".
/* `slugify` mudou para `lib/utils/slug.ts` e continua saindo daqui para quem já a importava do domínio.
   Componente de cliente importa direto de lá, senão leva o zod deste arquivo junto para o navegador. */
export { slugify };

// O endereço deixou de ser campo e sai do nome, então precisa nascer válido mesmo com nome curto
// ou só de símbolo. Sobra espaço para o sufixo que resolve nome repetido.
export function slugFromName(name: string) {
  const base = slugify(name, 34);
  if (base.length >= 3) return base;
  const suffix = Math.random().toString(36).slice(2, 6);
  return base ? `${base}-${suffix}` : `time-${suffix}`;
}

/** As notificações marcadas como lidas de uma vez: ao menos uma, e não mais que a lista que a tela carrega. */
export const notificationIdsSchema = z.array(z.uuid()).min(1).max(30);
