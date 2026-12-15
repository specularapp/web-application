import { z } from "zod";

/**
 * Os motivos de perda (2026-12-14, a pedido: "liste várias objeções comuns como motivo de perdido, e coloque
 * também um campo de outro"). A lista anda junto com o `check` de `opportunities.lost_reason`
 * (`db/migrations/crm/*_add_loss_reason.sql`): um código novo entra nos dois. A ordem é a da janela, das objeções
 * mais comuns às de desqualificação, com "Outro" no fim.
 */
export const lossReasonValues = [
  "price",
  "budget",
  "timing",
  "competitor",
  "other_system",
  "no_response",
  "deadline",
  "payment",
  "financing",
  "gave_up",
  "not_decider",
  "out_of_area",
  "no_fit",
  "researching",
  "invalid_contact",
  "other",
] as const;

export type LossReason = (typeof lossReasonValues)[number];

export const lossReasonLabels: Record<LossReason, string> = {
  price: "Achou o preço caro",
  budget: "Sem verba no momento",
  timing: "Não quer no momento",
  competitor: "Fechou com a concorrência",
  other_system: "Preferiu outro sistema construtivo",
  no_response: "Parou de responder",
  deadline: "Prazo não atende",
  payment: "Condição de pagamento não atende",
  financing: "Não conseguiu crédito ou financiamento",
  gave_up: "Desistiu da obra ou do projeto",
  not_decider: "Não é quem decide",
  out_of_area: "Fora da área de atendimento",
  no_fit: "Fora do perfil de cliente",
  researching: "Só estava pesquisando preço",
  invalid_contact: "Contato inválido ou duplicado",
  other: "Outro",
};

export const LOSS_NOTE_MAX = 500;

/** O motivo escolhido e o detalhe escrito: "Outro" pede o texto, os demais aceitam sem. */
export const lossSchema = z
  .object({
    lostReason: z.enum(lossReasonValues, { message: "Escolha o motivo" }),
    lostNote: z.string().trim().max(LOSS_NOTE_MAX, "Detalhe longo demais").default(""),
  })
  .refine((loss) => loss.lostReason !== "other" || loss.lostNote.length >= 3, { message: "Escreva o motivo", path: ["lostNote"] });

export type LossInput = z.infer<typeof lossSchema>;

/** Como o motivo aparece no cartão e na ficha: o rótulo da lista, ou o texto escrito quando é "Outro". */
export function lossLabel(loss: { reason: LossReason; note?: string }) {
  return loss.reason === "other" && loss.note ? loss.note : lossReasonLabels[loss.reason];
}
