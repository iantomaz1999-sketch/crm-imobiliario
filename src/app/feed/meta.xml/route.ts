import { listPublicProperties, type PublicProperty } from "@/lib/public-properties";

/**
 * Feed de imóveis no formato de catálogo "Home Listings" da Meta.
 * Cadastre este endereço no Gerenciador de Comércio (Catálogo > Fontes de dados > Feed programado):
 *   https://SEU-SITE/feed/meta.xml
 * Inclui só imóveis ativos ou reservados com "Incluir no catálogo" marcado e com pelo menos 1 foto.
 */

const TYPE_MAP: Record<string, string> = {
  apartamento: "apartment",
  cobertura: "apartment",
  kitnet: "apartment",
  studio: "apartment",
  flat: "apartment",
  casa_vila: "house",
  casa: "house",
  sobrado: "townhouse",
  casa_condominio: "house",
  terreno: "land",
  lote_condominio: "land",
  chacara: "other",
  sitio_fazenda: "other",
  sala_comercial: "other",
  loja: "other",
  galpao: "other",
  predio: "other",
};

function esc(v: unknown) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // remove caracteres de controle inválidos em XML
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

function tag(name: string, value: unknown) {
  return value == null || value === "" ? "" : `<${name}>${esc(value)}</${name}>`;
}

function listing(p: PublicProperty, base: string, mode: "venda" | "locacao", suffix: string) {
  const price = mode === "venda" ? p.sale_price : p.rent_price;
  if (price == null || p.photos.length === 0) return "";
  const availability =
    p.status === "reservado" ? (mode === "venda" ? "sale_pending" : "off_market") : mode === "venda" ? "for_sale" : "for_rent";
  const addr1 = [p.street, p.number].filter(Boolean).join(", ") || p.neighborhood || p.city || "";
  const area = p.area_useful ?? p.area_total;

  return [
    "<listing>",
    tag("home_listing_id", `${p.code}${suffix}`),
    tag("name", p.title),
    tag("description", (p.description ?? p.title).slice(0, 5000)),
    tag("availability", availability),
    tag("listing_type", mode === "venda" ? "for_sale_by_agent" : "for_rent_by_agent"),
    tag("property_type", TYPE_MAP[p.type] ?? "other"),
    tag("price", `${price.toFixed(2)} BRL`),
    '<address format="simple">',
    `<component name="addr1">${esc(addr1)}</component>`,
    p.city ? `<component name="city">${esc(p.city)}</component>` : "",
    p.state ? `<component name="region">${esc(p.state)}</component>` : "",
    `<component name="country">Brazil</component>`,
    p.zip ? `<component name="postal_code">${esc(p.zip)}</component>` : "",
    "</address>",
    tag("latitude", p.latitude),
    tag("longitude", p.longitude),
    tag("neighborhood", p.neighborhood),
    tag("num_beds", p.bedrooms ?? 0),
    tag("num_baths", p.bathrooms),
    tag("num_rooms", p.bedrooms),
    area ? tag("area_size", Math.round(area)) : "",
    area ? tag("area_unit", "sq_m") : "",
    p.features.includes("Mobiliado") ? tag("furnish_type", "furnished") : "",
    p.features.includes("Aceita pet") ? tag("pet_policy", "all") : "",
    ...p.photos.slice(0, 20).map((ph) => `<image><url>${esc(ph.url)}</url></image>`),
    tag("url", `${base}/imovel/${p.slug}`),
    "</listing>",
  ].join("");
}

export async function GET(request: Request) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/$/, "");
  const properties = (await listPublicProperties()).filter((p) => p.publish_meta);

  const items = properties.flatMap((p) => {
    if (p.purpose === "venda_locacao") {
      return [listing(p, base, "venda", "-V"), listing(p, base, "locacao", "-L")];
    }
    return [listing(p, base, p.purpose === "locacao" ? "locacao" : "venda", "")];
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<listings>
<title>${esc(process.env.NEXT_PUBLIC_NOME_IMOBILIARIA ?? "Imóveis")}</title>
<link rel="self" href="${esc(`${base}/feed/meta.xml`)}"/>
${items.filter(Boolean).join("\n")}
</listings>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
