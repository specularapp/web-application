import { z } from "zod";
import { catalogUnits } from "@/features/catalog/schemas";
import { quoteLayouts, type QuotePaymentMethod } from "./summary";

export const paymentMethodValues = ["pix", "transfer", "boleto", "card", "cash"] as const satisfies readonly QuotePaymentMethod[];

/** Quantas linhas um orçamento aceita. */
export const MAX_LINES = 30;

/**
 * O teto de cada campo de texto, num lugar só: é daqui que sai tanto a validação do servidor quanto o
 * `maxLength` do campo na tela, então o campo para de aceitar no mesmo ponto em que o zod recusaria (a
 * pedido, 2026-09-10: sem o teto no campo, um título de mil caracteres passava pela tela e só quebrava o
 * layout do documento e do cartão). Dois números para a mesma regra é como eles saem de sincronia.
 */
export const quoteLimits = {
  title: 120,
  lineName: 80,
  lineDescription: 240,
  notes: 1000,
} as const;

const int = z.number().int();
const isoDay = z.iso.date("Data inválida");

const lineSchema = z.object({
  id: z.string().trim().min(1),
  catalogItemId: z.string().trim().min(1).nullable(),
  name: z.string().trim().min(2, "Informe o nome do item").max(quoteLimits.lineName, "Nome longo demais"),
  description: z.string().trim().max(quoteLimits.lineDescription, "Descrição longa demais"),
  quantity: z.number().min(0.01, "Informe a quantidade").max(9999, "Quantidade alta demais"),
  unitPrice: int.min(1, "Informe o valor unitário"),
  unit: z.enum(catalogUnits),
  courtesy: z.enum(["no", "yes", "today"]),
});

/**
 * O que o editor de orçamento aceita, na criação e na edição: é o mesmo formulário. Dinheiro em centavos,
 * datas em `yyyy-MM-dd`. Ao menos uma linha, senão não há o que orçar; validade depois da emissão.
 */
export const quoteFormSchema = z
  .object({
    /** Presente na edição; ausente na criação. */
    id: z.string().trim().min(1).optional(),
    title: z.string().trim().min(3, "Dê um título ao orçamento").max(quoteLimits.title, "Título longo demais"),
    clientId: z.string().trim().min(1, "Escolha o cliente"),
    issuedAt: isoDay,
    validUntil: isoDay.nullable(),
    lines: z.array(lineSchema).min(1, "Adicione ao menos um item").max(MAX_LINES, `No máximo ${MAX_LINES} itens`),
    discount: z
      .object({
        kind: z.enum(["percent", "amount"]),
        value: int.min(1, "Informe o desconto"),
      })
      .nullable(),
    installments: int.min(1, "Ao menos uma parcela").max(24, "No máximo 24 parcelas"),
    paymentMethods: z.array(z.enum(paymentMethodValues)).min(1, "Escolha ao menos uma forma de pagamento"),
    cashDiscount: int.min(0, "O desconto não pode ser negativo").max(100, "O desconto vai até 100%"),
    /** O desenho do documento; sem ele o orçamento novo nasce no padrão e o que já existe fica como está. */
    layout: z.enum(quoteLayouts).optional(),
    notes: z.string().trim().max(quoteLimits.notes, "Observações longas demais"),
    /** Salvar como rascunho ou já marcar como enviado. */
    intent: z.enum(["draft", "send"]),
    /** A conversa de onde o orçamento foi gerado; o vínculo só existe na criação. */
    conversationId: z.uuid().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.validUntil && data.validUntil < data.issuedAt) {
      ctx.addIssue({ code: "custom", path: ["validUntil"], message: "A validade não pode ser antes da emissão" });
    }
    if (data.discount?.kind === "percent" && data.discount.value > 100) {
      ctx.addIssue({ code: "custom", path: ["discount", "value"], message: "O desconto vai até 100%" });
    }
  });

export type QuoteFormInput = z.infer<typeof quoteFormSchema>;

/** Quantas linhas o orçamento gerado de uma conversa aceita: é um orçamento rápido, e o completo mora no editor. */
export const MAX_CONVERSATION_LINES = 10;

const conversationQuantity = z.number().min(0.01, "Informe a quantidade").max(9999, "Quantidade alta demais");

/**
 * O orçamento gerado de dentro de uma conversa: o cliente, o título, os itens com a quantidade e por quantos dias
 * vale. O preço do item do catálogo não vem da tela: o servidor lê do catálogo. Só o item avulso traz o próprio valor.
 */
export const conversationQuoteSchema = z.object({
  conversationId: z.uuid().nullable(),
  clientId: z.string().trim().min(1, "Escolha o cliente"),
  title: z.string().trim().min(3, "Dê um título ao orçamento").max(quoteLimits.title, "Título longo demais"),
  /* Cada linha é um item do catálogo, pelo id, ou um item avulso, com nome e valor escritos na hora: é o que deixa
     quem ainda não montou o catálogo orçar de dentro da conversa. */
  lines: z
    .array(
      z.union([
        z.object({ catalogItemId: z.string().trim().min(1), quantity: conversationQuantity }),
        z.object({
          name: z.string().trim().min(2, "Informe o nome do item").max(quoteLimits.lineName, "Nome longo demais"),
          unitPrice: int.min(1, "Informe o valor do item").max(999_999_999_99, "Valor alto demais"),
          quantity: conversationQuantity,
        }),
      ]),
    )
    .min(1, "Adicione ao menos um item")
    .max(MAX_CONVERSATION_LINES, `No máximo ${MAX_CONVERSATION_LINES} itens`),
  /** Por quantos dias vale, a partir de hoje; nulo é sem validade. */
  validDays: z.number().int().min(1).max(365).nullable(),
});

export type ConversationQuoteInput = z.infer<typeof conversationQuoteSchema>;

/** A resposta do cliente pelo link público: o token e a decisão. */
export const quoteResponseSchema = z.object({
  token: z.string().regex(/^[0-9a-f]{64}$/),
  decision: z.enum(["approve", "decline"]),
});

export type QuoteResponseInput = z.infer<typeof quoteResponseSchema>;

/** Um orçamento apontado pela tela: uuid, porque é o que a tabela gera. */
export const quoteIdSchema = z.uuid();

/** Marcar a situação à mão pelo leque: só os três desfechos que a pessoa declara, e nunca "visto". */
export const quoteStatusSchema = z.object({ id: z.uuid(), status: z.enum(["sent", "approved", "declined"]) });

/** Os orçamentos marcados para excluir de uma vez: ao menos um, e não mais que uma página. */
export const quoteIdsSchema = z.array(z.uuid()).min(1).max(100);
