import type { CatalogKind, CatalogUnit } from "./summary";

/*
 * As unidades de cobrança e a fronteira entre produto e serviço (2026-12-10, a pedido: "venda tanto de produto quanto
 * serviço segmentado"). Serviço é cobrado por projeto, hora ou mês e não tem unidade física; produto é contado numa
 * unidade física. É a mesma regra do banco (`catalog_items_unit_by_kind` e o `item_kind` das linhas de venda), e mora
 * num módulo sem dependência porque o catálogo, os orçamentos e as janelas de venda, no cliente, leem daqui.
 */

export const serviceUnits = ["project", "hour", "month"] as const satisfies readonly CatalogUnit[];

export const productUnits = ["unit", "box", "pack", "kit", "roll", "meter", "square_meter", "kilogram"] as const satisfies readonly CatalogUnit[];

export const catalogUnits = [...serviceUnits, ...productUnits] as const satisfies readonly CatalogUnit[];

const serviceSet: ReadonlySet<CatalogUnit> = new Set(serviceUnits);

/** O tipo que a unidade diz: projeto, hora e mês são serviço; o resto é produto. */
export const unitKind = (unit: CatalogUnit): CatalogKind => (serviceSet.has(unit) ? "service" : "product");

export const unitsFor = (kind: CatalogKind): readonly CatalogUnit[] => (kind === "service" ? serviceUnits : productUnits);

/** A unidade que um item novo de cada tipo nasce usando. */
export const defaultUnit: Record<CatalogKind, CatalogUnit> = { product: "unit", service: "project" };

/** Para ler junto do preço: "R$ 1.200,00 por projeto". */
export const unitLabels: Record<CatalogUnit, string> = {
  project: "por projeto",
  hour: "por hora",
  month: "por mês",
  unit: "por unidade",
  box: "por caixa",
  pack: "por pacote",
  kit: "por kit",
  roll: "por rolo",
  meter: "por metro",
  square_meter: "por m²",
  kilogram: "por quilo",
};

/** Encurtada para caber na linha fina da tabela: "por projeto" vira "/projeto". */
export const unitShortLabels: Record<CatalogUnit, string> = {
  project: "/projeto",
  hour: "/hora",
  month: "/mês",
  unit: "/un.",
  box: "/cx.",
  pack: "/pct.",
  kit: "/kit",
  roll: "/rolo",
  meter: "/m",
  square_meter: "/m²",
  kilogram: "/kg",
};

/** O nome da unidade ao lado de uma quantidade: "3 caixa" lê mal, então é o rótulo do campo, e não do número. */
export const unitNouns: Record<CatalogUnit, string> = {
  project: "projeto",
  hour: "hora",
  month: "mês",
  unit: "unidade",
  box: "caixa",
  pack: "pacote",
  kit: "kit",
  roll: "rolo",
  meter: "metro",
  square_meter: "m²",
  kilogram: "quilo",
};

/** A quantidade com a unidade abreviada, para saldo e movimento: "48 un.", "12 cx.", "30 m²". */
export const unitQuantityLabels: Record<CatalogUnit, string> = {
  project: "projeto",
  hour: "h",
  month: "mês",
  unit: "un.",
  box: "cx.",
  pack: "pct.",
  kit: "kit",
  roll: "rolo",
  meter: "m",
  square_meter: "m²",
  kilogram: "kg",
};
