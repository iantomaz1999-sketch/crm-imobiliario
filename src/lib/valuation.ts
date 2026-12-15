import { quartiles } from "@/lib/finance";
import { LAND_TYPES } from "@/lib/portals";
import { PROPERTY_TYPE_GROUPS, type Property } from "@/lib/types";

export type ValuationProperty = Pick<
  Property,
  | "id"
  | "code"
  | "title"
  | "status"
  | "purpose"
  | "type"
  | "sale_price"
  | "rent_price"
  | "area_useful"
  | "area_total"
  | "bedrooms"
  | "parking"
  | "neighborhood"
  | "city"
  | "updated_at"
>;

export type Comparable = { p: ValuationProperty; price: number; area: number; perM2: number };

export type Valuation = {
  purpose: "venda" | "locacao";
  scope: string; // "no bairro X" ou "em Cidade"
  sameType: boolean;
  comps: Comparable[];
  perM2: { p25: number; median: number; p75: number };
  area: number | null;
  suggested: { low: number; mid: number; high: number } | null;
};

const norm = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

const groupOf = (type: string) => PROPERTY_TYPE_GROUPS.find((g) => g.types.some(([k]) => k === type))?.title ?? "";

/** Área usada na comparação: útil para construções, total para terrenos. */
export function areaOf(p: Pick<Property, "type" | "area_useful" | "area_total">) {
  const a = LAND_TYPES.has(p.type) ? (p.area_total ?? p.area_useful) : (p.area_useful ?? p.area_total);
  return a && a > 0 ? a : null;
}

const priceOf = (p: ValuationProperty, purpose: "venda" | "locacao") => (purpose === "locacao" ? p.rent_price : p.sale_price);

/**
 * Compara o imóvel com outros do próprio CRM (ativos, reservados, vendidos ou alugados)
 * pelo preço por m². Procura primeiro no mesmo bairro e tipo; se houver menos de 3,
 * abre para tipos parecidos e depois para a cidade inteira.
 */
export function valuate(subject: ValuationProperty, all: ValuationProperty[], purpose: "venda" | "locacao"): Valuation | null {
  const usable = all
    .filter((p) => p.id !== subject.id && p.status !== "rascunho" && p.status !== "inativo")
    .filter((p) => (purpose === "venda" ? p.purpose !== "locacao" : p.purpose !== "venda"))
    .map((p) => {
      const price = priceOf(p, purpose);
      const area = areaOf(p);
      return price && area ? { p, price, area, perM2: price / area } : null;
    })
    .filter((c): c is Comparable => c !== null)
    .filter((c) => !subject.city || norm(c.p.city) === norm(subject.city));

  const sameHood = (c: Comparable) => !!subject.neighborhood && norm(c.p.neighborhood) === norm(subject.neighborhood);
  const sameType = (c: Comparable) => c.p.type === subject.type;
  const sameGroup = (c: Comparable) => groupOf(c.p.type) === groupOf(subject.type);
  const tries: [string, boolean, (c: Comparable) => boolean][] = [
    [`no bairro ${subject.neighborhood}`, true, (c) => sameHood(c) && sameType(c)],
    [`no bairro ${subject.neighborhood}`, false, (c) => sameHood(c) && sameGroup(c)],
    [`em ${subject.city ?? "toda a base"}`, true, sameType],
    [`em ${subject.city ?? "toda a base"}`, false, sameGroup],
  ];
  let picked: Comparable[] = [];
  let scope = "";
  let typeMatch = true;
  for (const [s, t, f] of tries) {
    const found = usable.filter(f);
    if (found.length >= 3 || (found.length > picked.length && s.startsWith("em"))) {
      picked = found;
      scope = s;
      typeMatch = t;
      if (found.length >= 3) break;
    }
  }
  if (!picked.length) return null;
  // Os mais parecidos em área primeiro
  const area = areaOf(subject);
  picked.sort((a, b) => (area ? Math.abs(a.area - area) - Math.abs(b.area - area) : a.perM2 - b.perM2));
  const comps = picked.slice(0, 15);
  const perM2 = quartiles(comps.map((c) => c.perM2));
  return {
    purpose,
    scope,
    sameType: typeMatch,
    comps,
    perM2,
    area,
    suggested: area ? { low: perM2.p25 * area, mid: perM2.median * area, high: perM2.p75 * area } : null,
  };
}
