import { brand } from "@/lib/brand";
import { portalIssues, VRSYNC_TYPES, RENT_GUARANTEES, vrsyncFeatures } from "@/lib/portals";
import { listPublicProperties, type PublicProperty } from "@/lib/public-properties";

/**
 * Feed no padrão VRSync, aceito por ZAP Imóveis, Viva Real e OLX (Grupo OLX, via Canal Pro).
 *   https://SEU-SITE/feed/vrsync.xml
 * Entram só imóveis ativos, com "Enviar para os portais" marcado e com a ficha completa
 * (a página do imóvel no CRM mostra o que falta).
 */

function esc(v: unknown) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

function cdata(v: unknown) {
  const s = String(v ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/]]>/g, "]]]]><![CDATA[>");
  return `<![CDATA[${s}]]>`;
}

function tag(name: string, value: unknown, attrs = "") {
  if (value == null || value === "") return "";
  return `<${name}${attrs}>${esc(value)}</${name}>`;
}

function money(name: string, value: number | null, attrs = "") {
  return value == null ? "" : `<${name} currency="BRL"${attrs}>${Math.round(value)}</${name}>`;
}

function propertyType(p: PublicProperty) {
  const t = VRSYNC_TYPES[p.type] ?? { usage: "R", value: "Apartment" };
  const commercial = t.usage === "C" || (t.usage === "RC" && p.usage === "comercial");
  return `${commercial ? "Commercial" : "Residential"} / ${t.value}`;
}

function usageType(p: PublicProperty) {
  if (p.usage === "misto") return "Residential / Commercial";
  return propertyType(p).startsWith("Commercial") ? "Commercial" : "Residential";
}

function transaction(p: PublicProperty) {
  return p.purpose === "venda" ? "For Sale" : p.purpose === "locacao" ? "For Rent" : "Sale/Rent";
}

function listing(p: PublicProperty, base: string) {
  const isLand = /Land Lot|Agricultural|Farm Ranch|Industrial/.test(propertyType(p));
  const living = p.area_useful ?? (isLand ? null : p.area_total);
  const features = vrsyncFeatures(p.features);
  const warranties = p.rent_guarantees
    .map((g) => RENT_GUARANTEES[g as keyof typeof RENT_GUARANTEES]?.vrsync)
    .filter(Boolean);
  const youtube = p.video_url && /youtu\.?be/.test(p.video_url) ? p.video_url : null;
  const street = p.street;

  return [
    "<Listing>",
    tag("ListingID", p.code),
    `<Title>${cdata(p.title.trim().slice(0, 100))}</Title>`,
    tag("TransactionType", transaction(p)),
    tag("PublicationType", "STANDARD"),
    tag("DetailViewUrl", `${base}/imovel/${p.slug}`),
    p.virtual_tour_url?.startsWith("https://") ? tag("VirtualTourLink", p.virtual_tour_url) : "",
    "<Media>",
    ...p.photos.slice(0, 50).map(
      (ph, i) => `<Item medium="image" caption="Foto ${i + 1}"${i === 0 ? ' primary="true"' : ""}>${esc(ph.url)}</Item>`,
    ),
    youtube ? `<Item medium="video">${esc(youtube)}</Item>` : "",
    "</Media>",
    "<Details>",
    tag("UsageType", usageType(p)),
    tag("PropertyType", propertyType(p)),
    `<Description>${cdata((p.description ?? "").trim().slice(0, 3000))}</Description>`,
    p.purpose !== "locacao" ? money("ListPrice", p.sale_price) : "",
    p.purpose !== "venda" ? money("RentalPrice", p.rent_price, ' period="Monthly"') : "",
    money("PropertyAdministrationFee", p.condo_fee),
    money("Iptu", p.iptu, ' period="Yearly"'),
    living ? `<LivingArea unit="square metres">${Math.round(living)}</LivingArea>` : "",
    p.area_total ? `<LotArea unit="square metres">${Math.round(p.area_total)}</LotArea>` : "",
    tag("Bedrooms", p.bedrooms),
    tag("Bathrooms", p.bathrooms),
    tag("Suites", p.suites),
    p.parking != null ? `<Garage type="Parking Space">${p.parking}</Garage>` : "",
    tag("YearBuilt", p.year_built),
    tag("Floors", p.building_floors),
    tag("UnitFloor", p.unit_floor),
    features.length ? `<Features>${features.map((f) => tag("Feature", f)).join("")}</Features>` : "",
    warranties.length ? `<Warranties>${warranties.map((w) => tag("Warranty", w)).join("")}</Warranties>` : "",
    "</Details>",
    `<Location displayAddress="${street ? "All" : "Neighborhood"}">`,
    '<Country abbreviation="BR">Brasil</Country>',
    `<State abbreviation="${esc(p.state?.toUpperCase())}">${esc(p.state?.toUpperCase())}</State>`,
    `<City>${cdata(p.city)}</City>`,
    `<Neighborhood>${cdata(p.neighborhood)}</Neighborhood>`,
    street ? `<Address>${cdata(street)}</Address>` : "",
    tag("StreetNumber", p.number),
    tag("PostalCode", p.zip?.replace(/\D/g, "")),
    tag("Latitude", p.latitude),
    tag("Longitude", p.longitude),
    "</Location>",
    contactInfo(base),
    "</Listing>",
  ].join("");
}

function contactInfo(base: string) {
  return [
    "<ContactInfo>",
    `<Name>${cdata(brand.name)}</Name>`,
    tag("Email", brand.email),
    tag("Website", base),
    tag("Logo", `${base}${brand.logo}`),
    `<OfficeName>${cdata(brand.name)}</OfficeName>`,
    tag("Telephone", brand.whatsapp),
    "</ContactInfo>",
  ].join("");
}

export async function GET(request: Request) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/$/, "");
  const properties = (await listPublicProperties()).filter(
    (p) => p.status === "ativo" && p.publish_portals && portalIssues(p).length === 0,
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ListingDataFeed xmlns="http://www.vivareal.com/schemas/1.0/VRSync" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.vivareal.com/schemas/1.0/VRSync http://xml.vivareal.com/vrsync.xsd">
<Header>
<Provider>${esc(brand.name)}</Provider>
${tag("Email", brand.email)}
<ContactName>${esc(brand.shortName)}</ContactName>
<PublishDate>${new Date().toISOString().slice(0, 19)}</PublishDate>
${tag("Telephone", brand.whatsapp)}
</Header>
<Listings>
${properties.map((p) => listing(p, base)).join("\n")}
</Listings>
</ListingDataFeed>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
