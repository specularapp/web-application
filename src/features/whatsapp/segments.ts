import type { SegmentRules } from "./types";

/*
 * A regra do segmento aplicada a um cliente da base, num lugar só (2026-12-09): o WhatsApp lê o telefone dela e o
 * e-mail marketing lê o e-mail, mas quem entra é decidido aqui, para o mesmo segmento escolher as mesmas pessoas nos
 * dois canais.
 */

export type SegmentClient = { kind: string; tags: string[]; city: string | null; active: boolean; favorite: boolean };

export function clientMatchesRules(rules: SegmentRules, row: SegmentClient) {
  if (rules.source === "conversations") return false;
  if (rules.kinds.length > 0 && !rules.kinds.includes(row.kind as SegmentRules["kinds"][number])) return false;
  if (rules.tags.length > 0 && !rules.tags.some((tag) => row.tags.includes(tag))) return false;
  const city = rules.city.trim().toLocaleLowerCase("pt-BR");
  if (city && !(row.city ?? "").toLocaleLowerCase("pt-BR").includes(city)) return false;
  if (rules.activeOnly && !row.active) return false;
  if (rules.favoritesOnly && !row.favorite) return false;
  return true;
}
