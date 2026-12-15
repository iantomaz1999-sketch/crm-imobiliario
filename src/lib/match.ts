import type { Lead, Property } from "@/lib/types";

type MatchProperty = Pick<
  Property,
  "purpose" | "type" | "sale_price" | "rent_price" | "bedrooms" | "parking" | "neighborhood" | "city"
>;
type MatchLead = Pick<
  Lead,
  | "want_purpose"
  | "want_types"
  | "want_min_price"
  | "budget"
  | "want_min_bedrooms"
  | "want_min_parking"
  | "want_neighborhoods"
  | "want_city"
>;

const norm = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** O lead preencheu alguma coisa do que procura? */
export function hasSearch(l: MatchLead) {
  return !!(
    l.want_purpose ||
    l.want_types.length ||
    l.budget ||
    l.want_min_price ||
    l.want_min_bedrooms ||
    l.want_neighborhoods.length ||
    l.want_city
  );
}

/**
 * O imóvel atende o que o lead procura? Devolve null quando não atende,
 * ou os motivos do encaixe. O orçamento aceita até 10% acima.
 */
export function matchReasons(p: MatchProperty, l: MatchLead): string[] | null {
  if (!hasSearch(l)) return null;
  const reasons: string[] = [];
  const purpose = l.want_purpose ?? (p.purpose === "locacao" ? "locacao" : "venda");
  if (purpose === "venda" && p.purpose === "locacao") return null;
  if (purpose === "locacao" && p.purpose === "venda") return null;
  const price = purpose === "locacao" ? p.rent_price : p.sale_price;

  if (l.want_types.length) {
    if (!l.want_types.includes(p.type)) return null;
    reasons.push("tipo");
  }
  if (l.budget) {
    if (price == null || price > l.budget * 1.1) return null;
    reasons.push("preço");
  }
  if (l.want_min_price && price != null && price < l.want_min_price) return null;
  if (l.want_min_bedrooms) {
    if ((p.bedrooms ?? 0) < l.want_min_bedrooms) return null;
    reasons.push("quartos");
  }
  if (l.want_min_parking) {
    if ((p.parking ?? 0) < l.want_min_parking) return null;
    reasons.push("vagas");
  }
  if (l.want_city) {
    if (norm(p.city) !== norm(l.want_city)) return null;
  }
  if (l.want_neighborhoods.length) {
    if (!l.want_neighborhoods.some((n) => norm(n) === norm(p.neighborhood))) return null;
    reasons.push("bairro");
  }
  return reasons;
}
