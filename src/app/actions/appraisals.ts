"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { parseMoney } from "@/lib/format";
import { areaOf } from "@/lib/valuation";
import { PROPERTY_TYPE_LABELS, type Owner, type Property } from "@/lib/types";
import { ALL_FIELDS, NUMBER_FIELDS, type AppraisalData, type Quesito } from "@/lib/ptam/fields";
import {
  prefillFromProperty,
  runCalculation,
  type Appraisal,
  type AppraisalComparable,
  type AppraiserProfile,
  type MarketListing,
} from "@/lib/ptam/model";

function text(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** Número digitado com vírgula ou ponto decimal ("120,5" ou "120.5"). */
function dec(v: string | null) {
  if (v == null) return null;
  const s = v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v;
  const n = Number(s.replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) && s.replace(/[^\d]/g, "") !== "" ? n : null;
}
const num = (formData: FormData, key: string) => dec(text(formData, key));
const money = (formData: FormData, key: string) => parseMoney(text(formData, key));

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

function back(id: string, tab: string, extra = "") {
  revalidatePath(`/avaliacoes/${id}`);
  revalidatePath("/avaliacoes");
  redirect(`/avaliacoes/${id}?aba=${tab}${extra}`);
}

// ---------- Avaliação ----------

export async function createAppraisal(formData: FormData) {
  const { supabase } = await requireUser();
  const propertyId = text(formData, "property_id");
  const [{ data: property }, { data: profile }] = await Promise.all([
    propertyId
      ? supabase.from("properties").select("*").eq("id", propertyId).maybeSingle<Property>()
      : Promise.resolve({ data: null }),
    supabase.from("appraiser_profile").select("*").eq("id", 1).maybeSingle<AppraiserProfile>(),
  ]);
  const { data: owner } = property?.owner_id
    ? await supabase.from("owners").select("name, document").eq("id", property.owner_id).maybeSingle<Pick<Owner, "name" | "document">>()
    : { data: null };
  const purposeIn = text(formData, "purpose");
  const purpose = purposeIn === "locacao" || (!purposeIn && property?.purpose === "locacao") ? "locacao" : "venda";
  const docType = text(formData, "doc_type") ?? "ptam";
  const { data: number, error: numErr } = await supabase.rpc("next_appraisal_number");
  if (numErr) throw new Error(numErr.message);

  const data = prefillFromProperty(property, owner, profile);
  if (docType !== "ptam") data.objetivo = "Ação judicial";
  const { data: created, error } = await supabase
    .from("appraisals")
    .insert({
      number,
      property_id: property?.id ?? null,
      owner_id: property?.owner_id ?? null,
      purpose,
      doc_type: docType,
      data,
    })
    .select("id")
    .single<{ id: string }>();
  if (error) throw new Error(error.message);
  revalidatePath("/avaliacoes");
  if (property) revalidatePath(`/imoveis/${property.id}`);
  redirect(`/avaliacoes/${created.id}?aba=dados`);
}

/** Salva a caracterização (aba Dados). */
export async function saveAppraisalData(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const { data: current } = await supabase.from("appraisals").select("data").eq("id", id).single<Pick<Appraisal, "data">>();
  const data: AppraisalData = { ...(current?.data ?? {}) };
  for (const f of ALL_FIELDS) {
    if (!formData.has(f.key)) continue;
    const v = text(formData, f.key);
    if (v == null) delete data[f.key];
    else data[f.key] = NUMBER_FIELDS.has(f.key) ? (dec(v) ?? v) : v;
  }
  // Quesitos (laudo e parecer)
  if (formData.has("q_count")) {
    const n = Number(formData.get("q_count"));
    const quesitos: Quesito[] = [];
    for (let i = 0; i < n; i++) {
      const pergunta = text(formData, `q_pergunta_${i}`);
      if (!pergunta) continue;
      quesitos.push({
        origem: text(formData, `q_origem_${i}`) ?? "Juízo",
        numero: text(formData, `q_numero_${i}`) ?? String(quesitos.length + 1),
        pergunta,
        resposta: text(formData, `q_resposta_${i}`) ?? "",
      });
    }
    data.quesitos = quesitos;
  }
  const fields: Record<string, unknown> = { data, updated_at: new Date().toISOString() };
  for (const k of ["status", "doc_type", "purpose", "number"]) {
    const v = text(formData, k);
    if (v) fields[k] = v;
  }
  if (formData.has("fee")) fields.fee = money(formData, "fee");
  if (formData.has("fee_paid_present")) fields.fee_paid = formData.get("fee_paid") === "on";
  for (const k of ["reference_date", "delivered_at"]) if (formData.has(k)) fields[k] = text(formData, k);
  const { error } = await supabase.from("appraisals").update(fields).eq("id", id);
  if (error) throw new Error(error.message);
  back(id, text(formData, "aba") ?? "dados", "&salvo=1");
}

/** Salva os parâmetros do cálculo (aba Cálculo). */
export async function saveAppraisalParams(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const fields: Record<string, unknown> = {
    method: text(formData, "method") ?? "direto",
    offer_discount: num(formData, "offer_discount") ?? 0,
    age_criterion: text(formData, "age_criterion") ?? "diferenca",
    sanitize: text(formData, "sanitize") ?? "media30",
    cub_standard: text(formData, "cub_standard"),
    cub_month: text(formData, "cub_month"),
    cub_value: num(formData, "cub_value"),
    fund_item1: Number(text(formData, "fund_item1") ?? 2),
    fund_item3: Number(text(formData, "fund_item3") ?? 2),
    adopted_value: money(formData, "adopted_value"),
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("appraisals").update(fields).eq("id", id);
  if (error) throw new Error(error.message);
  back(id, "calculo", "&salvo=1");
}

/** Emite: grava o resultado do cálculo e muda a situação para Emitido. */
export async function issueAppraisal(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const [{ data: a }, { data: comps }] = await Promise.all([
    supabase.from("appraisals").select("*").eq("id", id).single<Appraisal>(),
    supabase.from("appraisal_comparables").select("*").eq("appraisal_id", id).order("position").returns<AppraisalComparable[]>(),
  ]);
  if (!a) return;
  const r = runCalculation(a, comps ?? []);
  const { error } = await supabase
    .from("appraisals")
    .update({
      status: a.status === "entregue" ? "entregue" : "emitido",
      calculated_value: r.calculated,
      final_value: r.adopted,
      grade_fundamentacao: r.fund.grade,
      grade_precisao: r.precision,
      issued_at: a.issued_at ?? today(),
      reference_date: a.reference_date ?? (typeof a.data.vistoria_data === "string" ? a.data.vistoria_data : today()),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  if (a.property_id) revalidatePath(`/imoveis/${a.property_id}`);
  revalidatePath(`/avaliacoes/${id}/documento`);
  redirect(`/avaliacoes/${id}/documento`);
}

export async function deleteAppraisal(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const { error } = await supabase.from("appraisals").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/avaliacoes");
  redirect("/avaliacoes");
}

/** Usa o valor adotado como preço do imóvel no cadastro. */
export async function applyValueToProperty(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const { data: a } = await supabase.from("appraisals").select("*").eq("id", id).single<Appraisal>();
  if (!a?.property_id) return;
  const { data: comps } = await supabase
    .from("appraisal_comparables")
    .select("*")
    .eq("appraisal_id", id)
    .returns<AppraisalComparable[]>();
  const value = a.final_value ?? runCalculation(a, comps ?? []).adopted;
  if (!value) return;
  const { error } = await supabase
    .from("properties")
    .update(a.purpose === "locacao" ? { rent_price: value } : { sale_price: value })
    .eq("id", a.property_id);
  if (error) throw new Error(error.message);
  revalidatePath(`/imoveis/${a.property_id}`);
  back(id, "calculo", "&preco=1");
}

// ---------- Referenciais (amostra) ----------

async function nextPosition(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], appraisalId: string) {
  const { data } = await supabase
    .from("appraisal_comparables")
    .select("position")
    .eq("appraisal_id", appraisalId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle<{ position: number }>();
  return (data?.position ?? -1) + 1;
}

function comparableFields(formData: FormData) {
  const extra: { name: string; subject: number; comp: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const name = text(formData, `xf_name_${i}`);
    const s = num(formData, `xf_subject_${i}`);
    const c = num(formData, `xf_comp_${i}`);
    if (name && s && c) extra.push({ name, subject: s, comp: c });
  }
  return {
    address: text(formData, "address"),
    neighborhood: text(formData, "neighborhood"),
    type: text(formData, "type"),
    area: num(formData, "area"),
    land_area: num(formData, "land_area"),
    built_area: num(formData, "built_area"),
    age: num(formData, "age"),
    conservation: text(formData, "conservation"),
    standard: text(formData, "standard"),
    topography: text(formData, "topography"),
    street_level: text(formData, "street_level"),
    consistency: text(formData, "consistency"),
    extra_factors: extra,
    price: money(formData, "price") ?? 0,
    nature: text(formData, "nature") === "transacao" ? "transacao" : "oferta",
    ref_date: text(formData, "ref_date"),
    source: text(formData, "source"),
    contact: text(formData, "contact"),
    link: text(formData, "link"),
    has_photo: formData.get("has_photo") === "on",
    notes: text(formData, "notes"),
  };
}

export async function saveComparable(formData: FormData) {
  const { supabase } = await requireUser();
  const appraisalId = text(formData, "appraisal_id");
  if (!appraisalId) return;
  const id = text(formData, "id");
  const fields = comparableFields(formData);
  if (!fields.price) back(appraisalId, "amostra", "&erro=preco");
  const { error } = id
    ? await supabase.from("appraisal_comparables").update(fields).eq("id", id)
    : await supabase
        .from("appraisal_comparables")
        .insert({ ...fields, appraisal_id: appraisalId, position: await nextPosition(supabase, appraisalId) });
  if (error) throw new Error(error.message);
  back(appraisalId, "amostra");
}

export async function toggleComparable(formData: FormData) {
  const { supabase } = await requireUser();
  const appraisalId = text(formData, "appraisal_id");
  const id = text(formData, "id");
  if (!appraisalId || !id) return;
  await supabase.from("appraisal_comparables").update({ excluded: formData.get("excluded") === "1" }).eq("id", id);
  back(appraisalId, text(formData, "aba") ?? "amostra");
}

export async function deleteComparable(formData: FormData) {
  const { supabase } = await requireUser();
  const appraisalId = text(formData, "appraisal_id");
  const id = text(formData, "id");
  if (!appraisalId || !id) return;
  await supabase.from("appraisal_comparables").delete().eq("id", id);
  back(appraisalId, "amostra");
}

/** Adiciona à amostra imóveis da carteira marcados na lista de sugestões. */
export async function addComparablesFromProperties(formData: FormData) {
  const { supabase } = await requireUser();
  const appraisalId = text(formData, "appraisal_id");
  const ids = formData.getAll("property_ids").map(String).filter(Boolean);
  if (!appraisalId || !ids.length) return appraisalId ? back(appraisalId, "amostra") : undefined;
  const [{ data: a }, { data: props }] = await Promise.all([
    supabase.from("appraisals").select("purpose").eq("id", appraisalId).single<Pick<Appraisal, "purpose">>(),
    supabase.from("properties").select("*").in("id", ids).returns<Property[]>(),
  ]);
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const year = new Date().getFullYear();
  let pos = await nextPosition(supabase, appraisalId);
  const rows = (props ?? [])
    .map((p) => {
      const price = a?.purpose === "locacao" ? p.rent_price : p.sale_price;
      if (!price) return null;
      const closed = p.status === "vendido" || p.status === "alugado";
      return {
        appraisal_id: appraisalId,
        position: pos++,
        property_id: p.id,
        address: [p.street, p.number].filter(Boolean).join(", ") || null,
        neighborhood: p.neighborhood,
        type: PROPERTY_TYPE_LABELS[p.type] ?? p.type,
        area: areaOf(p),
        land_area: p.area_total,
        built_area: p.area_useful,
        age: p.year_built ? Math.max(0, year - p.year_built) : null,
        price,
        nature: closed ? "transacao" : "oferta",
        ref_date: p.updated_at.slice(0, 10),
        source: `Carteira ${p.code}`,
        contact: p.owner_name,
        link: site && p.status === "ativo" ? `${site}/imovel/${p.slug}` : null,
        has_photo: (p.photos?.length ?? 0) > 0,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);
  if (rows.length) {
    const { error } = await supabase.from("appraisal_comparables").insert(rows);
    if (error) throw new Error(error.message);
  }
  back(appraisalId, "amostra");
}

/** Adiciona à amostra anúncios da pesquisa de mercado. */
export async function addComparablesFromListings(formData: FormData) {
  const { supabase } = await requireUser();
  const appraisalId = text(formData, "appraisal_id");
  const ids = formData.getAll("listing_ids").map(String).filter(Boolean);
  if (!appraisalId || !ids.length) return appraisalId ? back(appraisalId, "amostra") : undefined;
  const { data: listings } = await supabase.from("market_listings").select("*").in("id", ids).returns<MarketListing[]>();
  let pos = await nextPosition(supabase, appraisalId);
  const rows = (listings ?? [])
    .filter((l) => l.price)
    .map((l) => ({
      appraisal_id: appraisalId,
      position: pos++,
      listing_id: l.id,
      address: null,
      neighborhood: l.neighborhood,
      type: l.type,
      area: l.area,
      land_area: l.land_area,
      price: l.price,
      nature: "oferta",
      ref_date: l.collected_at,
      source: l.advertiser,
      contact: l.contact,
      link: l.link,
      notes: [l.bedrooms != null && `${l.bedrooms} quarto(s)`, l.parking != null && `${l.parking} vaga(s)`].filter(Boolean).join(", ") || null,
    }));
  if (rows.length) {
    const { error } = await supabase.from("appraisal_comparables").insert(rows);
    if (error) throw new Error(error.message);
  }
  back(appraisalId, "amostra");
}

// ---------- Pesquisa de mercado ----------

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9$/]+/g, " ").trim();

const HEADER_MAP: [RegExp, keyof MarketListing][] = [
  [/^cidade|municipio/, "city"],
  [/^bairro|condominio \/|^bairro condominio/, "neighborhood"],
  [/^tipo/, "type"],
  [/^area terreno|^terreno/, "land_area"],
  [/^area/, "area"],
  [/^quartos|^dorm/, "bedrooms"],
  [/^banheiros/, "bathrooms"],
  [/^vagas/, "parking"],
  [/^preco|^valor|^aluguel/, "price"],
  [/^condominio/, "condo_fee"],
  [/^iptu/, "iptu"],
  [/^anunciante|imobiliaria/, "advertiser"],
  [/^contato/, "contact"],
  [/link|portal|url/, "link"],
  [/^data/, "collected_at"],
  [/^status|situacao/, "status"],
  [/^observ/, "notes"],
];

function splitLine(line: string, sep: string) {
  if (sep === "\t") return line.split("\t");
  const out: string[] = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q;
    } else if (ch === sep && !q) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out;
}

function brDate(v: string) {
  const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null;
}

function listingStatus(v: string): MarketListing["status"] {
  const s = norm(v);
  if (s.includes("caiu")) return "preco_caiu";
  if (s.includes("subiu")) return "preco_subiu";
  if (s.includes("saiu")) return "saiu_do_ar";
  if (s.includes("novo")) return "novo";
  return "ativo";
}

/** Importa anúncios colados da planilha "Imóveis à venda — Rio Preto e região" (com a linha de cabeçalho). */
export async function importListings(formData: FormData) {
  const { supabase } = await requireUser();
  const raw = String(formData.get("rows") ?? "").replace(/\r/g, "");
  const purpose = text(formData, "purpose") === "locacao" ? "locacao" : "venda";
  const lines = raw.split("\n").filter((l) => l.trim());
  if (lines.length < 2) redirect("/mercado?erro=vazio");
  const sep = lines[0].includes("\t") ? "\t" : lines[0].split(";").length > lines[0].split(",").length ? ";" : ",";
  const headers = splitLine(lines[0], sep).map((h) => {
    const n = norm(h);
    if (n.includes("r$/m") || n.includes("m2") && n.includes("r$")) return null; // R$/m² é sempre calculado
    return HEADER_MAP.find(([re]) => re.test(n))?.[1] ?? null;
  });
  if (!headers.some((h) => h === "price")) redirect("/mercado?erro=cabecalho");

  const rows = lines.slice(1).map((line) => {
    const cells = splitLine(line, sep);
    const r: Record<string, unknown> = { purpose };
    headers.forEach((h, i) => {
      const v = (cells[i] ?? "").trim();
      if (!h || !v || r[h] != null) return;
      if (["area", "land_area", "price", "condo_fee", "iptu"].includes(h)) r[h] = parseMoney(v.replace(/m²|m2/gi, ""));
      else if (["bedrooms", "bathrooms", "parking"].includes(h)) r[h] = parseInt(v, 10) || null;
      else if (h === "collected_at") r[h] = brDate(v);
      else if (h === "status") r[h] = listingStatus(v);
      else if (h === "link") r[h] = /^https?:\/\//.test(v) ? v : null;
      else r[h] = v;
    });
    if (!r.collected_at) delete r.collected_at;
    return r;
  }).filter((r) => r.price);

  const withLink = rows.filter((r) => r.link);
  const noLink = rows.filter((r) => !r.link);
  // Anúncio que já estava (mesmo link): atualiza preço e marca se caiu ou subiu
  if (withLink.length) {
    const { data: existing } = await supabase
      .from("market_listings")
      .select("link, price")
      .in("link", withLink.map((r) => r.link as string))
      .returns<Pick<MarketListing, "link" | "price">[]>();
    const before = new Map((existing ?? []).map((e) => [e.link, e.price]));
    for (const r of withLink) {
      const old = before.get(r.link as string);
      if (old != null && r.price !== old) {
        r.previous_price = old;
        r.status = (r.price as number) < old ? "preco_caiu" : "preco_subiu";
      }
      r.updated_at = new Date().toISOString();
    }
    const { error } = await supabase.from("market_listings").upsert(withLink, { onConflict: "link" });
    if (error) redirect(`/mercado?erro=${encodeURIComponent(error.message)}`);
  }
  if (noLink.length) {
    const { error } = await supabase.from("market_listings").insert(noLink);
    if (error) redirect(`/mercado?erro=${encodeURIComponent(error.message)}`);
  }
  revalidatePath("/mercado");
  redirect(`/mercado?importados=${rows.length}`);
}

export async function saveListing(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  const fields = {
    purpose: text(formData, "purpose") === "locacao" ? "locacao" : "venda",
    city: text(formData, "city"),
    neighborhood: text(formData, "neighborhood"),
    type: text(formData, "type"),
    area: num(formData, "area"),
    land_area: num(formData, "land_area"),
    bedrooms: num(formData, "bedrooms"),
    bathrooms: num(formData, "bathrooms"),
    parking: num(formData, "parking"),
    price: money(formData, "price"),
    advertiser: text(formData, "advertiser"),
    contact: text(formData, "contact"),
    link: text(formData, "link"),
    notes: text(formData, "notes"),
    status: (text(formData, "status") ?? "ativo") as MarketListing["status"],
    updated_at: new Date().toISOString(),
  };
  const { error } = id
    ? await supabase.from("market_listings").update(fields).eq("id", id)
    : await supabase.from("market_listings").insert(fields);
  if (error) redirect(`/mercado?erro=${encodeURIComponent(error.message)}`);
  revalidatePath("/mercado");
  redirect("/mercado?salvo=1");
}

export async function deleteListing(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (id) await supabase.from("market_listings").delete().eq("id", id);
  revalidatePath("/mercado");
  redirect("/mercado");
}

// ---------- Avaliador ----------

export async function saveAppraiser(formData: FormData) {
  const { supabase } = await requireUser();
  const keys = ["name", "cpf", "creci", "cnai", "address", "phone", "email", "education", "experience", "courses", "works"];
  const fields: Record<string, unknown> = { id: 1, updated_at: new Date().toISOString() };
  for (const k of keys) fields[k] = text(formData, k);
  fields.initials = (text(formData, "initials") ?? "IT").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6) || "IT";
  fields.default_city = text(formData, "default_city") ?? "São José do Rio Preto/SP";
  const { error } = await supabase.from("appraiser_profile").upsert(fields);
  if (error) throw new Error(error.message);
  revalidatePath("/configuracoes/avaliador");
  redirect("/configuracoes/avaliador?salvo=1");
}
