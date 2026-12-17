"use server";

import { requireUser } from "@/lib/supabase/server";
import type { Owner } from "@/lib/types";

export type OwnerSummary = Pick<Owner, "id" | "name" | "phone" | "email" | "document">;

const COLUMNS = "id, name, phone, email, document";

/** Busca proprietários pelo nome, telefone, e-mail ou CPF/CNPJ. */
export async function searchOwners(query: string): Promise<OwnerSummary[]> {
  const { supabase } = await requireUser();
  const q = query.trim().replace(/[,()%*]/g, " ").trim();
  let req = supabase.from("owners").select(COLUMNS).order("name").limit(8);
  if (q) {
    const digits = q.replace(/\D/g, "");
    const filters = [`name.ilike.%${q}%`, `email.ilike.%${q}%`];
    if (digits.length >= 3) filters.push(`phone_digits.like.%${digits}%`, `document.ilike.%${digits}%`);
    if (digits) filters.push(`document.ilike.%${q}%`);
    req = req.or(filters.join(","));
  }
  const { data } = await req.returns<OwnerSummary[]>();
  return data ?? [];
}

export type CreateOwnerInput = {
  name: string;
  phone?: string;
  email?: string;
  document?: string;
  notes?: string;
  lead_id?: string;
};

export type CreateOwnerResult = { owner: OwnerSummary; existing?: boolean } | { error: string };

function clean(v: string | undefined) {
  const t = v?.trim();
  return t ? t : null;
}

/** Cadastra um proprietário na hora (direto do cadastro do imóvel). */
export async function createOwner(input: CreateOwnerInput): Promise<CreateOwnerResult> {
  const { supabase } = await requireUser();
  const name = clean(input.name);
  if (!name) return { error: "Informe o nome do proprietário." };
  const phone = clean(input.phone);
  const leadId = clean(input.lead_id);

  // Evita duplicar: mesmo lead da captação ou mesmo telefone já cadastrado
  if (leadId) {
    const { data } = await supabase.from("owners").select(COLUMNS).eq("lead_id", leadId).maybeSingle<OwnerSummary>();
    if (data) return { owner: data, existing: true };
  }
  const digits = phone?.replace(/\D/g, "") ?? "";
  if (digits.length >= 8) {
    const { data } = await supabase
      .from("owners")
      .select(COLUMNS)
      .like("phone_digits", `%${digits.slice(-8)}`)
      .limit(20)
      .returns<OwnerSummary[]>();
    const same = data?.find((o) => sameNumber(o.phone, digits));
    if (same) return { owner: same, existing: true };
  }

  const { data, error } = await supabase
    .from("owners")
    .insert({
      name,
      phone,
      email: clean(input.email),
      document: clean(input.document),
      notes: clean(input.notes),
      lead_id: leadId,
    })
    .select(COLUMNS)
    .single<OwnerSummary>();
  if (error) return { error: error.message };
  return { owner: data };
}

/** Compara telefones ignorando máscara, DDI 55 e o 9 extra. */
function sameNumber(a: string | null, digits: string) {
  const norm = (s: string) => s.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  const x = norm(a ?? "");
  const y = norm(digits);
  return x === y || (x.slice(-8) === y.slice(-8) && x.slice(0, 2) === y.slice(0, 2));
}
