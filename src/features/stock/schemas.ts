import { z } from "zod";
import { operationReasons } from "./types";

/**
 * O zod do estoque: a entrada, a saída e o ajuste que chegam da janela ou do aplicativo são fechados aqui, no servidor.
 * A regra que depende do banco (o produto controla estoque, a saída não passa do saldo, a contagem difere do saldo, o
 * fornecedor é da equipe) fica em `register_stock_movement`, que trava o item e responde com o recado.
 */

export const stockLimits = {
  quantity: 1_000_000,
  note: 300,
  document: 40,
  /** R$ 10.000.000,00 em centavos por unidade: acima disso é erro de digitação. */
  unitCost: 1_000_000_000,
} as const;

const idSchema = z.uuid();
const note = z.string().trim().max(stockLimits.note, "A observação está longa demais");
const quantity = z.number().int("A quantidade é inteira").min(1, "A quantidade precisa ser maior que zero").max(stockLimits.quantity, "Confira a quantidade");

const requireNote = <T extends { reason: string; note: string }>(value: T, ctx: z.RefinementCtx) => {
  if (value.reason === "other" && value.note === "") ctx.addIssue({ code: "custom", path: ["note"], message: "Diga na observação o que aconteceu" });
};

export const stockMovementSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("entry"),
      itemId: idSchema,
      quantity,
      reason: z.enum(operationReasons.entry, { message: "Escolha o motivo" }),
      supplierId: idSchema.nullable(),
      unitCost: z.number().int().min(0, "Confira o custo").max(stockLimits.unitCost, "Confira o custo").nullable(),
      documentNumber: z.string().trim().max(stockLimits.document, "O documento está longo demais"),
      note,
    })
    .superRefine(requireNote),
  z
    .object({
      kind: z.literal("exit"),
      itemId: idSchema,
      quantity,
      reason: z.enum(operationReasons.exit, { message: "Escolha o motivo" }),
      note,
    })
    .superRefine(requireNote),
  z
    .object({
      kind: z.literal("adjustment"),
      itemId: idSchema,
      counted: z.number().int("A contagem é inteira").min(0, "A contagem não pode ser negativa").max(stockLimits.quantity, "Confira a contagem"),
      reason: z.enum(operationReasons.adjustment, { message: "Escolha o motivo" }),
      note,
    })
    .superRefine(requireNote),
]);

export type StockMovementInput = z.infer<typeof stockMovementSchema>;

export const stockHistorySchema = z.object({ itemId: idSchema });
