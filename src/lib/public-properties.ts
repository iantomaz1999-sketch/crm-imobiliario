import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Property } from "@/lib/types";

export type PublicProperty = Omit<
  Property,
  "owner_id" | "owner_name" | "owner_phone" | "owner_notes" | "loft_id" | "show_address" | "complement" | "created_at" | "confirm_token" | "confirmed_at" | "confirm_requested_at"
  | "registry_number"
  | "registry_office"
  | "iptu_number"
  | "keys_location"
  | "exclusive"
  | "authorization_until"
  | "commission_pct"
  | "owner_email"
>;

/** Imóvel público pelo endereço da página (cache de alguns minutos; o salvar limpa o cache). */
export async function getPublicProperty(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("imoveis-publicos", `imovel-${slug}`);
  const { data } = await createPublicClient()
    .from("public_properties")
    .select("*")
    .eq("slug", slug)
    .maybeSingle<PublicProperty>();
  return data;
}

export async function listPublicProperties() {
  "use cache";
  cacheLife("minutes");
  cacheTag("imoveis-publicos");
  const { data } = await createPublicClient()
    .from("public_properties")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(5000)
    .returns<PublicProperty[]>();
  return data ?? [];
}
