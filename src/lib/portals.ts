/**
 * Padrão dos portais (VRSync, usado por ZAP Imóveis, Viva Real e OLX).
 * Os nomes em português são os que aparecem na ficha; os valores em inglês são os que vão no XML.
 * Referência: https://developers.grupozap.com/feeds/vrsync/
 */

export type PropertyUsage = "residencial" | "comercial" | "misto";

export const USAGE_LABELS: Record<PropertyUsage, string> = {
  residencial: "Residencial",
  comercial: "Comercial",
  misto: "Residencial e comercial",
};

/** Tipo do CRM → tipo VRSync. "R" usa o prefixo Residential, "C" usa Commercial. */
export const VRSYNC_TYPES: Record<string, { usage: "R" | "C" | "RC"; value: string }> = {
  apartamento: { usage: "R", value: "Apartment" },
  studio: { usage: "R", value: "Studio" },
  kitnet: { usage: "R", value: "Kitnet" },
  flat: { usage: "R", value: "Flat" },
  cobertura: { usage: "R", value: "Penthouse" },
  casa: { usage: "R", value: "Home" },
  casa_condominio: { usage: "R", value: "Condo" },
  casa_vila: { usage: "R", value: "Village House" },
  sobrado: { usage: "R", value: "Sobrado" },
  terreno: { usage: "RC", value: "Land Lot" },
  lote_condominio: { usage: "R", value: "Land Lot" },
  chacara: { usage: "R", value: "Farm Ranch" },
  sitio_fazenda: { usage: "R", value: "Agricultural" },
  sala_comercial: { usage: "C", value: "Office" },
  consultorio: { usage: "C", value: "Consultorio" },
  andar_corporativo: { usage: "C", value: "Corporate Floor" },
  loja: { usage: "C", value: "Business" },
  imovel_comercial: { usage: "C", value: "Building" },
  galpao: { usage: "C", value: "Industrial" },
  predio: { usage: "C", value: "Edificio Comercial" },
  garagem: { usage: "C", value: "Garage" },
  hotel_pousada: { usage: "C", value: "Hotel" },
};

/** Tipos em que a medida principal é a área do terreno (e não pedem quartos/banheiros). */
export const LAND_TYPES = new Set(["terreno", "lote_condominio", "chacara", "sitio_fazenda", "galpao"]);
/** Tipos residenciais em que os portais exigem quartos e banheiros. */
export const NEEDS_ROOMS = new Set([
  "apartamento",
  "studio",
  "kitnet",
  "flat",
  "cobertura",
  "casa",
  "casa_condominio",
  "casa_vila",
  "sobrado",
]);
/** Tipos em que andar faz sentido. */
export const HAS_FLOOR = new Set([
  "apartamento",
  "studio",
  "kitnet",
  "flat",
  "cobertura",
  "sala_comercial",
  "consultorio",
  "andar_corporativo",
]);

export const RENT_GUARANTEES = {
  caucao: { label: "Caução (depósito)", vrsync: "SECURITY_DEPOSIT" },
  fiador: { label: "Fiador", vrsync: "GUARANTOR" },
  seguro_fianca: { label: "Seguro fiança", vrsync: "INSURANCE_GUARANTEE" },
  titulo_capitalizacao: { label: "Título de capitalização", vrsync: "CAPITALIZATION_BONDS" },
  carta_fianca: { label: "Carta fiança", vrsync: "GUARANTEE_LETTER" },
} as const;

/** Itens da ficha, agrupados, com o valor correspondente no VRSync (null = só aparece no site). */
export const FEATURE_GROUPS: { title: string; items: [label: string, vrsync: string | null][] }[] = [
  {
    title: "Do imóvel",
    items: [
      ["Varanda / sacada", "Balcony"],
      ["Varanda gourmet", "Gourmet Balcony"],
      ["Churrasqueira", "BBQ"],
      ["Área gourmet", "Gourmet Area"],
      ["Cozinha americana", "American Kitchen"],
      ["Cozinha gourmet", "Gourmet Kitchen"],
      ["Armários planejados", "Planned Furniture"],
      ["Armário embutido no quarto", "Bedroom Wardrobe"],
      ["Armário na cozinha", "Kitchen Cabinets"],
      ["Closet", "Closet"],
      ["Lavabo", "Lavabo"],
      ["Escritório", "Home Office"],
      ["Despensa", "Pantry"],
      ["Lavanderia", "Laundry"],
      ["Área de serviço", "Maid's Quarters"],
      ["Dependência de empregada", "Employee Dependency"],
      ["Banheiro de serviço", "Service Bathroom"],
      ["Quintal", "Backyard"],
      ["Jardim", "Garden Area"],
      ["Edícula", "Edicule"],
      ["Piscina privativa", "Private Pool"],
      ["Hidromassagem", "Whirlpool"],
      ["Lareira", "Fireplace"],
      ["Ar-condicionado", "Cooling"],
      ["Aquecimento solar", "Heating"],
      ["Aquecimento a gás", "Gas Shower"],
      ["Energia solar", "Solar Energy"],
      ["Mobiliado", "Furnished"],
      ["Ambientes integrados", "Integrated Environments"],
      ["Pé-direito alto", "High Ceiling Height"],
      ["Piso porcelanato", "Porcelain"],
      ["Piso laminado", "Laminated Floor"],
      ["Piso de madeira", "Wood Floor"],
      ["Gesso / sanca", "Sanca"],
      ["Imóvel de esquina", "Corner Property"],
      ["Vista panorâmica", "Panoramic View"],
      ["Aceita pet", "Pets Allowed"],
    ],
  },
  {
    title: "Condomínio e lazer",
    items: [
      ["Condomínio fechado", "Fenced Yard"],
      ["Piscina", "Pool"],
      ["Piscina aquecida", "Heated Pool"],
      ["Piscina infantil", "Childrens Pool"],
      ["Academia", "Gym"],
      ["Salão de festas", "Party Room"],
      ["Salão de jogos", "Game room"],
      ["Espaço gourmet", "Gourmet Area"],
      ["Playground", "Playground"],
      ["Brinquedoteca", "Toys Place"],
      ["Quadra poliesportiva", "Sports Court"],
      ["Quadra de tênis", "Tennis court"],
      ["Pista de cooper", "Jogging track"],
      ["Sauna", "Sauna"],
      ["Espaço pet", "Pet Space"],
      ["Bicicletário", "Bicycles Place"],
      ["Coworking", "Coworking"],
      ["Elevador", "Elevator"],
      ["Gerador", "Generator"],
      ["Estacionamento para visitantes", "Guest Parking"],
      ["Carregador de carro elétrico", "Electric Charger"],
      ["Acessibilidade", "Disabled Access"],
    ],
  },
  {
    title: "Segurança",
    items: [
      ["Portaria 24h", "Concierge 24h"],
      ["Vigilância / ronda", "Patrol"],
      ["Câmeras de segurança", "Security Camera"],
      ["Sistema de alarme", "Alarm System"],
      ["Interfone", "Intercom"],
      ["Portão eletrônico", "Electronic Gate"],
      ["Cerca elétrica", "Fence"],
    ],
  },
  {
    title: "Terreno e área rural",
    items: [
      ["Rua asfaltada", "Paved Street"],
      ["Poço artesiano", "Artesian Well"],
      ["Pomar", "Pomar"],
      ["Horta", "Vegetable Garden"],
      ["Casa de caseiro", "Caretaker House"],
      ["Curral", "Corral"],
      ["Pasto", "Pasture"],
      ["Lago", "Lake"],
      ["Escritura OK", null],
    ],
  },
];

const FEATURE_MAP = new Map(FEATURE_GROUPS.flatMap((g) => g.items));
// Nomes antigos da ficha
FEATURE_MAP.set("Quadra esportiva", "Sports Court");

export function vrsyncFeatures(features: string[]) {
  return [...new Set(features.map((f) => FEATURE_MAP.get(f)).filter((v): v is string => !!v))];
}

type Checkable = {
  status: string;
  purpose: string;
  type: string;
  title: string;
  description: string | null;
  sale_price: number | null;
  rent_price: number | null;
  area_useful: number | null;
  area_total: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  zip: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  photos: unknown[];
  publish_portals: boolean;
};

/** O que falta para ZAP, Viva Real e OLX aceitarem o anúncio. Lista vazia = pronto. */
export function portalIssues(p: Checkable): string[] {
  const issues: string[] = [];
  const title = p.title?.trim() ?? "";
  if (title.length < 10) issues.push("Título com pelo menos 10 letras");
  if ((p.description?.trim().length ?? 0) < 50) issues.push("Descrição com pelo menos 50 letras");
  if (p.photos.length < 5) issues.push(`Pelo menos 5 fotos (tem ${p.photos.length})`);
  if (p.purpose !== "locacao" && !p.sale_price) issues.push("Preço de venda");
  if (p.purpose !== "venda" && !p.rent_price) issues.push("Valor do aluguel");
  if (!p.zip?.replace(/\D/g, "")) issues.push("CEP");
  if (!p.neighborhood || !p.city || !p.state) issues.push("Bairro, cidade e UF");
  if (LAND_TYPES.has(p.type)) {
    if (!p.area_total) issues.push("Área total do terreno");
  } else if (!p.area_useful && !p.area_total) {
    issues.push("Área útil");
  }
  if (NEEDS_ROOMS.has(p.type)) {
    if (p.bedrooms == null && p.type !== "studio" && p.type !== "kitnet") issues.push("Número de quartos");
    if (p.bathrooms == null) issues.push("Número de banheiros");
  }
  return issues;
}
