"use server";

import { createPublicClient, withRpcKey } from "@/lib/supabase/public";

export type PublicLeadState = { ok?: boolean; error?: string } | undefined;

/** Formulário "quero ser chamado" da página pública do imóvel: o lead cai direto no funil. */
export async function submitPublicLead(_prev: PublicLeadState, formData: FormData): Promise<PublicLeadState> {
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  if (get("site")) return { ok: true }; // campo-isca contra robôs
  const name = get("name").slice(0, 120);
  const phone = get("phone").slice(0, 30);
  if (!name || phone.replace(/\D/g, "").length < 10) {
    return { error: "Informe seu nome e um WhatsApp com DDD." };
  }
  const { error } = await createPublicClient().rpc("capture_lead", withRpcKey({
    p_name: name,
    p_phone: phone,
    p_email: get("email").slice(0, 200) || null,
    p_message: get("message").slice(0, 2000) || null,
    p_source: "Site",
    p_property_code: get("code") || null,
    p_transaction: null,
    p_external_id: null,
  }));
  if (error) return { error: "Não foi possível enviar agora. Tente pelo WhatsApp." };
  return { ok: true };
}
