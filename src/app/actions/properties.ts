"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { parseMoney } from "@/lib/format";
import type { Photo, PropertyPurpose, PropertyStatus } from "@/lib/types";

function text(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function int(formData: FormData, key: string) {
  const v = text(formData, key);
  if (v == null) return null;
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

function num(formData: FormData, key: string) {
  const v = text(formData, key);
  if (v == null) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function tri(formData: FormData, key: string) {
  const v = text(formData, key);
  return v === "sim" ? true : v === "nao" ? false : null;
}

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function parsePhotos(formData: FormData): Photo[] {
  try {
    const raw = JSON.parse(String(formData.get("photos") ?? "[]"));
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((p) => p && typeof p.url === "string" && typeof p.path === "string")
      .map((p) => ({ url: p.url, path: p.path }));
  } catch {
    return [];
  }
}

export type SavePropertyState = { error?: string } | undefined;

export async function saveProperty(
  _prev: SavePropertyState,
  formData: FormData,
): Promise<SavePropertyState> {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  const title = text(formData, "title");
  if (!title) return { error: "Informe o título do anúncio." };

  const code = text(formData, "code");
  const fields = {
    code,
    status: (text(formData, "status") ?? "rascunho") as PropertyStatus,
    purpose: (text(formData, "purpose") ?? "venda") as PropertyPurpose,
    type: text(formData, "type") ?? "apartamento",
    title,
    description: text(formData, "description"),
    sale_price: parseMoney(text(formData, "sale_price")),
    rent_price: parseMoney(text(formData, "rent_price")),
    condo_fee: parseMoney(text(formData, "condo_fee")),
    iptu: parseMoney(text(formData, "iptu")),
    area_useful: num(formData, "area_useful"),
    area_total: num(formData, "area_total"),
    bedrooms: int(formData, "bedrooms"),
    suites: int(formData, "suites"),
    bathrooms: int(formData, "bathrooms"),
    parking: int(formData, "parking"),
    zip: text(formData, "zip"),
    street: text(formData, "street"),
    number: text(formData, "number"),
    complement: text(formData, "complement"),
    neighborhood: text(formData, "neighborhood"),
    city: text(formData, "city"),
    state: text(formData, "state")?.toUpperCase() ?? null,
    latitude: num(formData, "latitude"),
    longitude: num(formData, "longitude"),
    show_address: formData.get("show_address") === "on",
    features: formData.getAll("features").map(String),
    photos: parsePhotos(formData),
    video_url: text(formData, "video_url"),
    owner_notes: text(formData, "owner_notes"),
    publish_meta: formData.get("publish_meta") === "on",
    publish_portals: formData.get("publish_portals") === "on",
    usage: (["residencial", "comercial", "misto"].includes(text(formData, "usage") ?? "")
      ? text(formData, "usage")
      : "residencial") as "residencial" | "comercial" | "misto",
    unit_floor: int(formData, "unit_floor"),
    building_floors: int(formData, "building_floors"),
    year_built: int(formData, "year_built"),
    virtual_tour_url: text(formData, "virtual_tour_url"),
    rent_guarantees: formData.getAll("rent_guarantees").map(String),
    accepts_financing: tri(formData, "accepts_financing"),
    accepts_exchange: tri(formData, "accepts_exchange"),
    registry_number: text(formData, "registry_number"),
    registry_office: text(formData, "registry_office"),
    iptu_number: text(formData, "iptu_number"),
    keys_location: text(formData, "keys_location"),
    exclusive: formData.get("exclusive") === "on",
    authorization_until: text(formData, "authorization_until"),
    commission_pct: num(formData, "commission_pct"),
  };

  // Proprietário vinculado: o imóvel guarda o id e uma cópia do nome e contato,
  // que as mensagens, a agenda e a confirmação pelo WhatsApp já usam.
  const ownerId = text(formData, "owner_id");
  let owner = { owner_id: null as string | null, owner_name: null as string | null, owner_phone: null as string | null, owner_email: null as string | null };
  if (ownerId) {
    const { data: o } = await supabase
      .from("owners")
      .select("id, name, phone, email")
      .eq("id", ownerId)
      .maybeSingle<{ id: string; name: string; phone: string | null; email: string | null }>();
    if (!o) return { error: "Proprietário não encontrado. Escolha de novo ou cadastre." };
    owner = { owner_id: o.id, owner_name: o.name, owner_phone: o.phone, owner_email: o.email };
  }
  const row = { ...fields, ...owner };

  if (fields.status === "ativo" && fields.photos.length === 0) {
    return { error: "Para ativar o anúncio, adicione pelo menos uma foto." };
  }

  let savedId = id;
  if (id) {
    const { error } = await supabase.from("properties").update(row).eq("id", id);
    if (error) return { error: error.message };
  } else {
    const { data, error } = await supabase
      .from("properties")
      .insert(row)
      .select("id, code")
      .single();
    if (error) return { error: error.message };
    savedId = data.id;
    // Endereço amigável: "apartamento-3-quartos-centro-im0007"
    const slug = slugify(
      [fields.type, fields.bedrooms ? `${fields.bedrooms}-quartos` : "", fields.neighborhood, data.code]
        .filter(Boolean)
        .join(" "),
    );
    await supabase.from("properties").update({ slug }).eq("id", data.id);
  }

  updateTag("imoveis-publicos");
  revalidatePath("/imoveis");
  revalidatePath(`/imoveis/${savedId}`);
  redirect(`/imoveis/${savedId}?salvo=1`);
}

export async function deleteProperty(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const { data: property } = await supabase
    .from("properties")
    .select("photos")
    .eq("id", id)
    .single<{ photos: Photo[] }>();
  if (property?.photos?.length) {
    await supabase.storage.from("imoveis").remove(property.photos.map((p) => p.path));
  }
  await supabase.from("properties").delete().eq("id", id);
  updateTag("imoveis-publicos");
  revalidatePath("/imoveis");
  redirect("/imoveis");
}
