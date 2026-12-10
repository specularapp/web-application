import { z } from "zod";
import { MAX_TAGS } from "@/lib/tags";
import { catalogHues } from "./list-options";
import { catalogTagValues } from "./tags";
import type { CatalogKind } from "./summary";
import { catalogUnits, unitKind } from "./units";

export const catalogKinds = ["product", "service"] as const satisfies readonly CatalogKind[];
export { catalogUnits };

/* A lista de matizes mora em `list-options.ts`, junto de quem deriva a cor pelo nome do item: ela roda no
   cliente também, e este arquivo carrega o zod. Segue saindo daqui para quem já a importava. */
export { catalogHues };

/** Quantas entradas cada lista de texto da ficha aceita: entregáveis e pré-requisitos. */
export const MAX_LIST_ITEMS = 12;

/* Etiqueta segue o teto comum da casa, em `lib/tags.ts`. */
export { MAX_TAGS };

const int = z.number().int();
const days = int.min(1, "Informe o prazo em dias").max(730, "Prazo longo demais");

/**
 * O que a ficha de produto ou serviço aceita, na criação e na edição: é o mesmo formulário. Dinheiro em
 * centavos, como em todo lugar do produto; prazo e revisões só fazem sentido em serviço, estoque só em
 * produto, e o formulário manda nulo no que não se aplica.
 */
/**
 * O teto de cada campo de texto, num lugar só: é daqui que sai tanto a validação do servidor quanto o
 * `maxLength` do campo na tela (a pedido, 2026-09-10), então o campo para de aceitar no mesmo ponto em que o
 * zod recusaria, e uma descrição sem fim não chega a quebrar o cartão nem a ficha.
 */
export const catalogLimits = {
  name: 80,
  description: 400,
  category: 40,
  listItem: 80,
  notes: 1000,
  sku: 40,
  brand: 60,
  serviceCode: 20,
} as const;

/* Os códigos de produto e de serviço chegam como a pessoa digita ("7891234567895", "1234.56.78", "01.07") e são
   fechados aqui no formato que o banco confere. Vazio é nulo: os campos são opcionais, e o aplicativo antigo nem os
   manda. */
const optionalCode = (max: number, pattern: RegExp, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .refine((value) => value === "" || pattern.test(value), message)
    .default("");

const optionalDigits = (lengths: number[], message: string) =>
  z
    .string()
    .trim()
    .transform((value) => value.replace(/\D/g, ""))
    .refine((value) => value === "" || lengths.includes(value.length), message)
    .default("");

export const catalogFormSchema = z
  .object({
    /** Presente na edição; ausente na criação. */
    id: z.string().trim().min(1).optional(),
    kind: z.enum(catalogKinds),
    name: z.string().trim().min(2, "Informe o nome do item").max(catalogLimits.name, "Nome longo demais"),
    description: z.string().trim().min(10, "Descreva o item em uma ou duas frases").max(catalogLimits.description, "Descrição longa demais"),
    category: z.string().trim().min(2, "Informe a categoria").max(catalogLimits.category, "Categoria longa demais"),
    price: int.min(1, "Informe o preço"),
    unit: z.enum(catalogUnits),
    /** Custo direto estimado; nulo quando a equipe não mede. */
    cost: int.min(0).nullable(),
    /** Em pontos percentuais inteiros. */
    maxDiscount: int.min(0, "O desconto não pode ser negativo").max(100, "O desconto vai até 100%"),
    supportDays: int.min(0).max(3650, "Garantia longa demais").nullable(),
    duration: z.object({ min: days, max: days }).nullable(),
    revisions: int.min(0).max(20, "Revisões demais para uma entrega").nullable(),
    stock: z
      .object({
        quantity: int.min(0, "A quantidade não pode ser negativa"),
        capacity: int.min(1, "Informe quanto cabe quando está cheio"),
        minimum: int.min(0, "O aviso não pode ser negativo"),
      })
      .nullable(),
    deliverables: z.array(z.string().trim().min(1).max(catalogLimits.listItem, "Entregável longo demais")).max(MAX_LIST_ITEMS, `No máximo ${MAX_LIST_ITEMS} entregáveis`),
    requirements: z.array(z.string().trim().min(1).max(catalogLimits.listItem, "Pré-requisito longo demais")).max(MAX_LIST_ITEMS, `No máximo ${MAX_LIST_ITEMS} pré-requisitos`),
    /* Etiqueta é escolha da gama do domínio, e não texto livre (regra de `lib/tags.ts`): o leque só oferece
       essas, e o servidor recusa o resto, que é o que mantém nome e cor iguais em toda a base. */
    tags: z.array(z.enum(catalogTagValues, { message: "Escolha uma etiqueta da lista" })).max(MAX_TAGS, `No máximo ${MAX_TAGS} etiquetas`),
    notes: z.string().trim().max(catalogLimits.notes, "Anotação longa demais"),
    active: z.boolean(),
    sku: optionalCode(catalogLimits.sku, /^[0-9A-Za-z._/-]+$/, "O código tem só letras, números, ponto, traço e barra"),
    barcode: optionalDigits([8, 12, 13, 14], "O código de barras tem 8, 12, 13 ou 14 dígitos"),
    ncm: optionalDigits([8], "O NCM tem 8 dígitos"),
    brand: z.string().trim().max(catalogLimits.brand, "Marca longa demais").default(""),
    serviceCode: optionalCode(catalogLimits.serviceCode, /^[0-9A-Za-z./-]+$/, "O código tem só letras, números, ponto, traço e barra"),
  })
  .superRefine((data, ctx) => {
    if (unitKind(data.unit) !== data.kind) {
      ctx.addIssue({
        code: "custom",
        path: ["unit"],
        message: data.kind === "service" ? "Serviço é cobrado por projeto, hora ou mês" : "Produto é contado numa unidade física, como unidade, caixa ou metro",
      });
    }
    if (data.duration && data.duration.max < data.duration.min) {
      ctx.addIssue({ code: "custom", path: ["duration", "max"], message: "O prazo máximo não pode ser menor que o mínimo" });
    }
    if (data.stock && data.stock.minimum > data.stock.capacity) {
      ctx.addIssue({ code: "custom", path: ["stock", "minimum"], message: "O aviso passa do que cabe" });
    }
  });

export type CatalogFormInput = z.infer<typeof catalogFormSchema>;

/** Os itens marcados para excluir de uma vez: ao menos um, e não mais que uma página. */
export const catalogIdsSchema = z.array(z.string().trim().min(1)).min(1).max(100);
