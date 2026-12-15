import { brl } from "@/lib/format";
import { PROPERTY_TYPE_LABELS } from "@/lib/types";
import type { PublicProperty } from "@/lib/public-properties";

type Listable = Pick<
  PublicProperty,
  | "code"
  | "title"
  | "description"
  | "type"
  | "purpose"
  | "sale_price"
  | "rent_price"
  | "condo_fee"
  | "iptu"
  | "area_useful"
  | "area_total"
  | "bedrooms"
  | "suites"
  | "bathrooms"
  | "parking"
  | "neighborhood"
  | "city"
  | "state"
  | "features"
>;

/** Texto pronto para colar em anúncios (Marketplace, grupos, WhatsApp). */
export function listingText(p: Listable, url?: string, contact?: { name?: string; phone?: string }) {
  const lines: string[] = [];
  const place = [p.neighborhood, p.city && `${p.city}${p.state ? `/${p.state}` : ""}`].filter(Boolean).join(", ");
  lines.push(`🏡 ${p.title}`);
  if (place) lines.push(`📍 ${place}`);
  lines.push("");

  const specs = [
    p.area_useful && `📐 ${p.area_useful} m² de área útil`,
    p.area_total && p.area_total !== p.area_useful && `📐 ${p.area_total} m² de área total`,
    p.bedrooms != null && `🛏️ ${p.bedrooms} ${p.bedrooms === 1 ? "quarto" : "quartos"}${p.suites ? ` (${p.suites} ${p.suites === 1 ? "suíte" : "suítes"})` : ""}`,
    p.bathrooms != null && `🚿 ${p.bathrooms} ${p.bathrooms === 1 ? "banheiro" : "banheiros"}`,
    p.parking != null && `🚗 ${p.parking} ${p.parking === 1 ? "vaga" : "vagas"}`,
  ].filter(Boolean) as string[];
  lines.push(...specs);
  if (specs.length) lines.push("");

  if (p.description) {
    lines.push(p.description.trim());
    lines.push("");
  }
  if (p.features.length) {
    lines.push("✅ " + p.features.join(" · "));
    lines.push("");
  }

  if (p.purpose !== "locacao" && p.sale_price != null) lines.push(`💰 Venda: ${brl(p.sale_price)}`);
  if (p.purpose !== "venda" && p.rent_price != null) lines.push(`💰 Aluguel: ${brl(p.rent_price)}/mês`);
  if (p.condo_fee != null) lines.push(`Condomínio: ${brl(p.condo_fee)}/mês`);
  if (p.iptu != null) lines.push(`IPTU: ${brl(p.iptu)}/ano`);
  lines.push("");

  lines.push(`Cód. ${p.code} · ${PROPERTY_TYPE_LABELS[p.type] ?? p.type}`);
  if (url) lines.push(`Fotos e detalhes: ${url}`);
  if (contact?.phone) lines.push(`📲 ${contact.name ? `${contact.name} · ` : ""}${contact.phone}`);

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
