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
};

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
  owner_name: string | null;
  owner_phone: string | null;
  owner_notes: string | null;
  loft_id: string | null;
  publish_meta: boolean;
  confirm_token: string;
  confirmed_at: string | null;
  confirm_requested_at: string | null;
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

export const PROPERTY_TYPES = [
  "apartamento",
  "casa",
  "casa_condominio",
  "sobrado",
  "kitnet",
  "cobertura",
  "terreno",
  "lote_condominio",
  "chacara",
  "sitio_fazenda",
  "sala_comercial",
  "loja",
  "galpao",
  "predio",
] as const;

export const PROPERTY_TYPE_LABELS: Record<string, string> = {
  apartamento: "Apartamento",
  casa: "Casa",
  casa_condominio: "Casa em condomínio",
  sobrado: "Sobrado",
  kitnet: "Kitnet / Studio",
  cobertura: "Cobertura",
  terreno: "Terreno",
  lote_condominio: "Lote em condomínio",
  chacara: "Chácara",
  sitio_fazenda: "Sítio / Fazenda",
  sala_comercial: "Sala comercial",
  loja: "Loja / Ponto comercial",
  galpao: "Galpão",
  predio: "Prédio",
};

export const PROPERTY_FEATURES = [
  "Piscina",
  "Churrasqueira",
  "Área gourmet",
  "Academia",
  "Salão de festas",
  "Playground",
  "Quadra esportiva",
  "Portaria 24h",
  "Elevador",
  "Varanda / sacada",
  "Ar-condicionado",
  "Armários planejados",
  "Cozinha americana",
  "Lavanderia",
  "Quintal",
  "Jardim",
  "Aquecimento solar",
  "Energia solar",
  "Mobiliado",
  "Aceita pet",
  "Aceita financiamento",
  "Aceita permuta",
  "Escritura OK",
];
