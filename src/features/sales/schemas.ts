import { z } from "zod";
import { catalogUnits } from "@/features/catalog/units";

/**
 * O zod da venda: o que chega das janelas de pedido, entrega, nota, conciliação, devolução e recebimento é entrada de
 * usuário e é fechado aqui, no servidor. A regra que depende do banco (saldo do pedido, estoque, limite de crédito,
 * parcela em aberto) fica nas funções do banco, que travam as linhas e respondem com o recado.
 */

export const salesLimits = {
  title: 120,
  notes: 2000,
  lines: 100,
  installments: 48,
  /** R$ 10.000.000,00 em centavos por linha: acima disso é erro de digitação. */
  unitPrice: 1_000_000_000,
  quantity: 1_000_000,
  reason: 300,
} as const;

const idSchema = z.uuid();
const dateSchema = z.iso.date("Informe uma data válida");
const money = z.number().int().min(0, "Valor inválido").max(999_999_999_999, "Confira o valor");
const quantity = z.number().positive("A quantidade precisa ser maior que zero").max(salesLimits.quantity, "Confira a quantidade");

export const paymentMethodValues = ["pix", "transfer", "boleto", "card", "cash"] as const;
export const invoiceKindValues = ["nfse", "nfe"] as const;
/* Serviço por projeto, hora ou mês; produto numa unidade física. A unidade decide a nota em que a linha pode ir. */
export const unitValues = catalogUnits;

const freeLine = z.object({
  catalogItemId: idSchema.nullable(),
  name: z.string().trim().min(1, "Dê um nome ao item").max(120, "O nome do item está longo demais"),
  description: z.string().trim().max(300, "A descrição do item está longa demais"),
  unit: z.enum(unitValues),
  quantity,
  unitPrice: money.max(salesLimits.unitPrice, "Confira o preço"),
});

export const saveOrderSchema = z.object({
  id: idSchema.nullable(),
  title: z.string().trim().min(2, "Dê um título ao pedido").max(salesLimits.title, "O título está longo demais"),
  clientId: idSchema,
  deliveryDate: dateSchema.nullable(),
  discount: money,
  installments: z.number().int().min(1).max(salesLimits.installments, `Até ${salesLimits.installments} parcelas`),
  paymentMethod: z.enum(paymentMethodValues),
  notes: z.string().trim().max(salesLimits.notes, "As observações estão longas demais"),
  lines: z.array(freeLine).min(1, "O pedido precisa de ao menos um item").max(salesLimits.lines, "Itens demais num pedido só"),
});

export const quoteToOrderSchema = z.object({ quoteId: idSchema });

export const orderStepSchema = z.object({
  id: idSchema,
  operation: z.enum(["start", "pause", "close", "reopen", "cancel"]),
  reason: z.string().trim().max(salesLimits.reason, "O motivo está longo demais").optional(),
});

const copiedLines = z
  .array(z.object({ lineId: idSchema, quantity: z.number().min(0).max(salesLimits.quantity) }))
  .max(salesLimits.lines)
  .refine((lines) => lines.some((line) => line.quantity > 0), "Escolha ao menos um item");

export const createDeliverySchema = z.object({
  orderId: idSchema,
  deliveredOn: dateSchema,
  note: z.string().trim().max(300, "A observação está longa demais"),
  lines: copiedLines,
});

export const idOnlySchema = z.object({ id: idSchema });

const invoiceBase = {
  kind: z.enum(invoiceKindValues),
  issuedOn: dateSchema,
  firstDueDate: dateSchema,
  installments: z.number().int().min(1).max(salesLimits.installments, `Até ${salesLimits.installments} parcelas`),
  paymentMethod: z.enum(paymentMethodValues),
  accountId: idSchema.nullable(),
  categoryId: idSchema.nullable(),
  notes: z.string().trim().max(salesLimits.notes, "As observações estão longas demais"),
};

/** A nota do pedido copia linhas dele; a avulsa traz as próprias e escolhe o cliente. */
export const createInvoiceSchema = z
  .discriminatedUnion("source", [
    z.object({ source: z.literal("order"), orderId: idSchema, lines: copiedLines, ...invoiceBase }),
    z.object({
      source: z.literal("free"),
      clientId: idSchema,
      title: z.string().trim().min(2, "Dê um título à nota").max(salesLimits.title, "O título está longo demais"),
      discount: money,
      lines: z.array(freeLine).min(1, "A nota precisa de ao menos um item").max(salesLimits.lines, "Itens demais numa nota só"),
      ...invoiceBase,
    }),
  ])
  .refine((value) => value.firstDueDate >= value.issuedOn, { path: ["firstDueDate"], message: "O vencimento não pode ser antes da emissão" });

const digits = (max: number, message: string) =>
  z
    .string()
    .trim()
    .transform((value) => value.replace(/\D/g, ""))
    .refine((value) => value.length <= max, message);

export const reconcileInvoiceSchema = z.object({
  id: idSchema,
  fiscalNumber: digits(15, "O número tem no máximo 15 dígitos").refine((value) => value.length > 0, "Informe o número da nota"),
  fiscalSeries: z.string().trim().max(5, "A série tem no máximo 5 caracteres").regex(/^[0-9A-Za-z]*$/, "A série tem só letras e números"),
  accessKey: digits(44, "A chave tem 44 dígitos").refine((value) => value.length === 0 || value.length === 44, "A chave tem 44 dígitos"),
  verificationCode: z.string().trim().max(60, "O código está longo demais"),
  protocol: z.string().trim().max(60, "O protocolo está longo demais"),
  authorizedAt: dateSchema,
});

export const reasonSchema = z.object({
  id: idSchema,
  reason: z.string().trim().min(2, "Diga o motivo").max(salesLimits.reason, "O motivo está longo demais"),
});

export const createCreditNoteSchema = z.object({
  invoiceId: idSchema,
  issuedOn: dateSchema,
  reason: z.string().trim().min(2, "Diga o motivo da devolução").max(salesLimits.reason, "O motivo está longo demais"),
  returnStock: z.boolean(),
  lines: copiedLines,
});

export type SaveOrderInput = z.infer<typeof saveOrderSchema>;
export type OrderStepInput = z.infer<typeof orderStepSchema>;
export type CreateDeliveryInput = z.infer<typeof createDeliverySchema>;
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type ReconcileInvoiceInput = z.infer<typeof reconcileInvoiceSchema>;
export type CreateCreditNoteInput = z.infer<typeof createCreditNoteSchema>;
