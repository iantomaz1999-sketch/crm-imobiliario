import { LAND_TYPES } from "@/lib/portals";
import { PROPERTY_TYPE_LABELS, type Owner, type Property } from "@/lib/types";
import { calculate, type AgeCriterion, type ComparableInput, type ExtraFactor, type Method, type Sanitize } from "./calc";
import type { AppraisalData } from "./fields";
import { CONSERVATION, suggestedLife, type Conservation } from "./tables";

export type AppraisalStatus = "proposta" | "vistoria" | "calculo" | "emitido" | "entregue" | "cancelado";
export type DocType = "ptam" | "laudo_pericial" | "parecer_assistente";

export type Appraisal = {
  id: string;
  number: string;
  property_id: string | null;
  owner_id: string | null;
  lead_id: string | null;
  status: AppraisalStatus;
  doc_type: DocType;
  purpose: "venda" | "locacao";
  data: AppraisalData;
  method: Method;
  offer_discount: number;
  age_criterion: AgeCriterion;
  sanitize: Sanitize;
  cub_standard: string | null;
  cub_month: string | null;
  cub_value: number | null;
  fund_item1: number;
  fund_item3: number;
  adopted_value: number | null;
  calculated_value: number | null;
  final_value: number | null;
  grade_fundamentacao: string | null;
  grade_precisao: string | null;
  fee: number | null;
  fee_paid: boolean;
  reference_date: string | null;
  issued_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AppraisalComparable = {
  id: string;
  appraisal_id: string;
  position: number;
  property_id: string | null;
  listing_id: string | null;
  address: string | null;
  neighborhood: string | null;
  type: string | null;
  area: number | null;
  land_area: number | null;
  built_area: number | null;
  age: number | null;
  conservation: Conservation | null;
  standard: string | null;
  topography: string | null;
  street_level: string | null;
  consistency: string | null;
  extra_factors: ExtraFactor[];
  price: number;
  nature: "oferta" | "transacao";
  ref_date: string | null;
  source: string | null;
  contact: string | null;
  link: string | null;
  has_photo: boolean;
  excluded: boolean;
  notes: string | null;
};

export type AppraiserProfile = {
  name: string | null;
  cpf: string | null;
  creci: string | null;
  cnai: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  education: string | null;
  experience: string | null;
  courses: string | null;
  works: string | null;
  initials: string;
  default_city: string;
};

export type ListingStatus = "novo" | "ativo" | "preco_caiu" | "preco_subiu" | "saiu_do_ar";
export type MarketListing = {
  id: string;
  purpose: "venda" | "locacao";
  city: string | null;
  neighborhood: string | null;
  type: string | null;
  area: number | null;
  land_area: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  parking: number | null;
  price: number | null;
  condo_fee: number | null;
  iptu: number | null;
  advertiser: string | null;
  contact: string | null;
  link: string | null;
  collected_at: string;
  status: ListingStatus;
  previous_price: number | null;
  notes: string | null;
};

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  novo: "Novo",
  ativo: "Ativo",
  preco_caiu: "Preço caiu",
  preco_subiu: "Preço subiu",
  saiu_do_ar: "Saiu do ar",
};

export const APPRAISAL_STATUS_LABELS: Record<AppraisalStatus, string> = {
  proposta: "Proposta",
  vistoria: "Vistoria",
  calculo: "Cálculo",
  emitido: "Emitido",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  ptam: "PTAM",
  laudo_pericial: "Laudo pericial judicial",
  parecer_assistente: "Parecer de assistente técnico",
};

export const METHOD_LABELS: Record<Method, string> = {
  direto: "Comparativo direto (referenciais do mesmo tipo)",
  terreno_mais_construcao: "Terreno pelos referenciais + construção pelo CUB (edificado com referenciais só de terreno)",
  terreno_de_edificados: "Terreno tirando a construção dos referenciais edificados (avaliando é terreno)",
};

export const AGE_LABELS: Record<AgeCriterion, string> = {
  diferenca: "Diferença de idades (Ross-Heidecke, método da apostila)",
  razao: "Razão (1 − K avaliando) ÷ (1 − K referencial), com as idades reais",
  nenhum: "Não homogeneizar por idade",
};

export const SANITIZE_LABELS: Record<Sanitize, string> = {
  media30: "Média ± 30%",
  chauvenet: "Critério de Chauvenet",
  nenhum: "Sem saneamento",
};

const num = (v: unknown) => {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const str = (v: unknown) => (v == null || v === "" ? null : String(v));

export const dataNum = (d: AppraisalData, k: string) => num(d[k]);
export const dataStr = (d: AppraisalData, k: string) => str(d[k]);

export function isLandAppraisal(a: Pick<Appraisal, "data" | "method">, propertyType?: string | null) {
  if (a.method === "terreno_de_edificados") return true;
  const t = String(a.data.imovel_tipo_crm ?? propertyType ?? "");
  return LAND_TYPES.has(t) || /terreno|lote/i.test(String(a.data.imovel_tipo ?? ""));
}

/** Área do avaliando usada no cálculo, conforme "Área usada no cálculo". */
export function subjectArea(a: Pick<Appraisal, "data" | "method">) {
  const d = a.data;
  if (a.method !== "direto") return dataNum(d, "area_terreno");
  const base = dataStr(d, "area_base");
  const pick = {
    construida: dataNum(d, "area_construida"),
    privativa: dataNum(d, "area_privativa"),
    terreno: dataNum(d, "area_terreno"),
    total: dataNum(d, "area_total"),
  };
  if (base && base in pick) return pick[base as keyof typeof pick];
  return pick.privativa ?? pick.construida ?? pick.terreno ?? pick.total;
}

export function subjectAge(d: AppraisalData) {
  return dataNum(d, "idade_real") ?? dataNum(d, "idade_aparente");
}

export function lifeOf(a: Pick<Appraisal, "data">) {
  return dataNum(a.data, "vida_util") ?? suggestedLife(dataStr(a.data, "imovel_tipo_crm"), dataStr(a.data, "padrao_construtivo"));
}

const cons = (v: unknown) => (CONSERVATION as readonly string[]).includes(String(v)) ? (String(v) as Conservation) : null;

export function compLabel(c: AppraisalComparable, i: number) {
  return `R${i + 1}`;
}

export function runCalculation(a: Appraisal, comps: AppraisalComparable[]) {
  const d = a.data;
  const inputs: ComparableInput[] = comps.map((c, i) => ({
    id: c.id,
    label: compLabel(c, i),
    area: num(c.area),
    landArea: num(c.land_area),
    builtArea: num(c.built_area),
    age: num(c.age),
    conservation: cons(c.conservation),
    topography: c.topography,
    streetLevel: c.street_level,
    consistency: c.consistency,
    extraFactors: Array.isArray(c.extra_factors) ? c.extra_factors : [],
    price: Number(c.price),
    nature: c.nature,
    excluded: c.excluded,
  }));
  return calculate(
    {
      isLand: isLandAppraisal(a),
      area: subjectArea(a),
      builtArea: dataNum(d, "area_construida"),
      age: subjectAge(d),
      conservation: cons(d.conservacao_heidecke),
      life: lifeOf(a),
      topography: dataStr(d, "topografia"),
      streetLevel: dataStr(d, "nivel_rua"),
      consistency: dataStr(d, "consistencia"),
    },
    inputs,
    {
      method: a.method,
      offerDiscount: Number(a.offer_discount),
      ageCriterion: a.age_criterion,
      sanitize: a.sanitize,
      cubValue: num(a.cub_value),
      fundItem1: a.fund_item1,
      fundItem3: a.fund_item3,
      adoptedValue: num(a.adopted_value),
    },
  );
}

const APARTMENT_TYPES = new Set(["apartamento", "cobertura", "studio", "kitnet", "flat", "sala_comercial", "consultorio"]);

/** Caracterização inicial a partir do cadastro do imóvel e do proprietário. */
export function prefillFromProperty(
  p: Property | null,
  owner: Pick<Owner, "name" | "document"> | null,
  profile: Pick<AppraiserProfile, "default_city"> | null,
): AppraisalData {
  const d: AppraisalData = { local_emissao: profile?.default_city ?? "São José do Rio Preto/SP", end_uf: "SP" };
  if (owner) {
    d.solicitante_nome = owner.name;
    d.solicitante_cpf_cnpj = owner.document;
    d.proprietario_nome = owner.name;
  }
  if (!p) return d;
  const isLand = LAND_TYPES.has(p.type);
  const isUnit = APARTMENT_TYPES.has(p.type);
  const year = new Date().getFullYear();
  Object.assign(d, {
    imovel_tipo_crm: p.type,
    imovel_tipo: (PROPERTY_TYPE_LABELS[p.type] ?? p.type).toLowerCase(),
    imovel_uso: p.usage,
    end_logradouro: p.street,
    end_numero: p.number,
    end_complemento: p.complement,
    end_bairro: p.neighborhood,
    end_municipio: p.city,
    end_uf: p.state ?? "SP",
    end_cep: p.zip,
    coordenadas: p.latitude != null && p.longitude != null ? `${p.latitude}, ${p.longitude}` : null,
    matricula_numero: p.registry_number,
    matricula_cartorio: p.registry_office,
    inscricao_iptu: p.iptu_number,
    dormitorios: p.bedrooms,
    suites: p.suites,
    banheiros: p.bathrooms,
    vagas: p.parking,
    idade_real: p.year_built ? Math.max(0, year - p.year_built) : null,
    proprietario_nome: d.proprietario_nome ?? p.owner_name,
    solicitante_nome: d.solicitante_nome ?? p.owner_name,
  });
  if (isLand) {
    d.area_terreno = p.area_total ?? p.area_useful;
    d.area_base = "terreno";
  } else if (isUnit) {
    d.area_privativa = p.area_useful;
    d.area_total = p.area_total;
    d.area_base = "privativa";
  } else {
    d.area_construida = p.area_useful;
    d.area_terreno = p.area_total;
    d.area_base = "construida";
  }
  for (const k of Object.keys(d)) if (d[k] == null || d[k] === "") delete d[k];
  return d;
}

/** Endereço do avaliando em uma linha. */
export function subjectAddress(d: AppraisalData) {
  const s = (k: string) => dataStr(d, k);
  const street = [s("end_logradouro"), s("end_numero") && `nº ${s("end_numero")}`, s("end_complemento")].filter(Boolean).join(", ");
  return [street, s("end_bairro"), [s("end_municipio"), s("end_uf")].filter(Boolean).join("/")].filter(Boolean).join(" — ");
}
