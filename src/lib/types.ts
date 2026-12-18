export type StageKind = "open" | "won" | "lost";

export type Funnel = {
  id: string;
  name: string;
  segment: string | null;
  description: string | null;
  position: number;
  archived: boolean;
};

export type Stage = {
  id: string;
  funnel_id: string;
  name: string;
  color: string;
  position: number;
  kind: StageKind;
  followup_days: number;
  /** Ao entrar nesta etapa, o CRM pede o valor da comissão (ex.: Negociação). */
  asks_commission: boolean;
};

export type Profile = {
  id: string;
  full_name: string | null;
};

export type Lead = {
  id: string;
  funnel_id: string;
  stage_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  source: string | null;
  interest: string | null;
  budget: number | null;
  notes: string | null;
  assigned_to: string | null;
  loft_id: string | null;
  property_id: string | null;
  want_purpose: "venda" | "locacao" | null;
  want_types: string[];
  want_min_price: number | null;
  want_min_bedrooms: number | null;
  want_min_parking: number | null;
  want_neighborhoods: string[];
  want_city: string | null;
  external_id: string | null;
  birth_date: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  stage_changed_at: string;
};

export type ActivityType =
  | "nota"
  | "ligacao"
  | "whatsapp"
  | "email"
  | "visita"
  | "tarefa"
  | "mudanca_etapa";

export type Activity = {
  id: string;
  lead_id: string;
  type: ActivityType;
  content: string;
  due_at: string | null;
  done: boolean;
  created_at: string;
  /** Etapa em que o lead estava quando a atividade foi registrada. */
  stage_id: string | null;
};

/** Tipos que o corretor escolhe ao registrar um follow-up. */
export const FOLLOWUP_TYPES = ["ligacao", "whatsapp", "visita", "email", "nota"] as const satisfies readonly ActivityType[];

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  nota: "Nota",
  ligacao: "Ligação",
  whatsapp: "WhatsApp",
  email: "E-mail",
  visita: "Visita",
  tarefa: "Tarefa",
  mudanca_etapa: "Mudança de etapa",
};

export const LEAD_SOURCES = [
  "Indicação",
  "Instagram",
  "Facebook",
  "Marketplace",
  "Portal (ZAP/VivaReal/OLX)",
  "Site",
  "WhatsApp",
  "Loft",
  "Placa",
  "Outro",
];

export type PropertyStatus = "rascunho" | "ativo" | "reservado" | "vendido" | "alugado" | "inativo";
export type PropertyPurpose = "venda" | "locacao" | "venda_locacao";

export type Photo = { url: string; path: string };

export type Property = {
  id: string;
  code: string;
  slug: string;
  status: PropertyStatus;
  purpose: PropertyPurpose;
  type: string;
  title: string;
  description: string | null;
  sale_price: number | null;
  rent_price: number | null;
  condo_fee: number | null;
  iptu: number | null;
  area_useful: number | null;
  area_total: number | null;
  bedrooms: number | null;
  suites: number | null;
  bathrooms: number | null;
  parking: number | null;
  zip: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
  show_address: boolean;
  features: string[];
  photos: Photo[];
  video_url: string | null;
  owner_id: string | null;
  owner_name: string | null;
  owner_phone: string | null;
  owner_notes: string | null;
  loft_id: string | null;
  publish_meta: boolean;
  usage: "residencial" | "comercial" | "misto";
  unit_floor: number | null;
  building_floors: number | null;
  year_built: number | null;
  virtual_tour_url: string | null;
  rent_guarantees: string[];
  accepts_financing: boolean | null;
  accepts_exchange: boolean | null;
  registry_number: string | null;
  registry_office: string | null;
  iptu_number: string | null;
  keys_location: string | null;
  exclusive: boolean;
  authorization_until: string | null;
  commission_pct: number | null;
  owner_email: string | null;
  publish_portals: boolean;
  confirm_token: string;
  confirmed_at: string | null;
  confirm_requested_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Owner = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  document: string | null;
  notes: string | null;
  lead_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ConfirmationAnswer = "disponivel" | "vendido" | "alugado" | "indisponivel" | "corrigir";

export type PropertyConfirmation = {
  id: string;
  property_id: string;
  answer: ConfirmationAnswer;
  new_sale_price: number | null;
  new_rent_price: number | null;
  note: string | null;
  created_at: string;
  seen: boolean;
};

export const CONFIRMATION_LABELS: Record<ConfirmationAnswer, string> = {
  disponivel: "Confirmou: disponível e dados corretos",
  vendido: "Informou: já foi vendido",
  alugado: "Informou: já foi alugado",
  indisponivel: "Informou: não está mais disponível",
  corrigir: "Pediu correção",
};

/** Dias sem confirmação do proprietário para o imóvel entrar no alerta. */
export const CONFIRM_EVERY_DAYS = 30;

export const PROPERTY_STATUS_LABELS: Record<PropertyStatus, string> = {
  rascunho: "Rascunho",
  ativo: "Ativo",
  reservado: "Reservado",
  vendido: "Vendido",
  alugado: "Alugado",
  inativo: "Inativo",
};

export const PROPERTY_PURPOSE_LABELS: Record<PropertyPurpose, string> = {
  venda: "Venda",
  locacao: "Locação",
  venda_locacao: "Venda e locação",
};

/** Tipos de imóvel, na mesma divisão usada por ZAP, Viva Real e OLX. */
export const PROPERTY_TYPE_GROUPS: { title: string; types: [string, string][] }[] = [
  {
    title: "Residencial",
    types: [
      ["apartamento", "Apartamento"],
      ["cobertura", "Cobertura"],
      ["studio", "Studio"],
      ["kitnet", "Kitnet"],
      ["flat", "Flat"],
      ["casa", "Casa"],
      ["casa_condominio", "Casa em condomínio"],
      ["sobrado", "Sobrado"],
      ["casa_vila", "Casa de vila"],
      ["lote_condominio", "Lote em condomínio"],
      ["chacara", "Chácara"],
      ["sitio_fazenda", "Sítio / Fazenda"],
    ],
  },
  {
    title: "Comercial",
    types: [
      ["sala_comercial", "Sala / Conjunto comercial"],
      ["consultorio", "Consultório"],
      ["loja", "Loja / Ponto comercial"],
      ["imovel_comercial", "Casa / Imóvel comercial"],
      ["andar_corporativo", "Andar / Laje corporativa"],
      ["galpao", "Galpão / Depósito"],
      ["predio", "Prédio inteiro"],
      ["garagem", "Garagem / Box"],
      ["hotel_pousada", "Hotel / Pousada"],
    ],
  },
  { title: "Terreno", types: [["terreno", "Terreno / Lote"]] },
];

export const PROPERTY_TYPES = PROPERTY_TYPE_GROUPS.flatMap((g) => g.types.map(([k]) => k));

export const PROPERTY_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  PROPERTY_TYPE_GROUPS.flatMap((g) => g.types),
);

export type MessageTemplate = {
  id: string;
  name: string;
  body: string;
  stage_id: string | null;
  position: number;
};

export type VisitStatus = "agendada" | "realizada" | "cancelada" | "nao_compareceu";

export type Visit = {
  id: string;
  lead_id: string;
  property_id: string | null;
  scheduled_at: string;
  status: VisitStatus;
  interest: "alto" | "medio" | "baixo" | null;
  feedback: string | null;
  confirmed_at: string | null;
  created_at: string;
};

export const VISIT_STATUS_LABELS: Record<VisitStatus, string> = {
  agendada: "Agendada",
  realizada: "Realizada",
  cancelada: "Cancelada",
  nao_compareceu: "Cliente não foi",
};

export const VISIT_INTEREST_LABELS = { alto: "Gostou muito", medio: "Talvez", baixo: "Não gostou" } as const;

export type DealStatus = "em_andamento" | "fechado" | "cancelado";
export type DealDocument = { name: string; done: boolean };

export type Deal = {
  id: string;
  lead_id: string | null;
  property_id: string | null;
  kind: "venda" | "locacao";
  status: DealStatus;
  value: number | null;
  commission_pct: number | null;
  commission_value: number | null;
  commission_received: number;
  commission_due_date: string | null;
  closed_at: string | null;
  documents: DealDocument[];
  contract: Record<string, string>;
  notes: string | null;
  created_at: string;
};

export const DEAL_STATUS_LABELS: Record<DealStatus, string> = {
  em_andamento: "Em andamento",
  fechado: "Fechado",
  cancelado: "Cancelado",
};

export type Goal = { month: string; commission_target: number | null; deals_target: number | null };

/** Comissão do negócio: o valor informado ou a porcentagem sobre o valor. */
export function dealCommission(d: Pick<Deal, "commission_value" | "commission_pct" | "value">) {
  if (d.commission_value != null) return d.commission_value;
  if (d.commission_pct != null && d.value != null) return Math.round(d.value * d.commission_pct) / 100;
  return 0;
}
