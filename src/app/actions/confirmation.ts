"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";
import { requireUser } from "@/lib/supabase/server";
import { parseMoney } from "@/lib/format";
import type { ConfirmationAnswer } from "@/lib/types";

const ANSWERS: ConfirmationAnswer[] = ["disponivel", "vendido", "alugado", "indisponivel", "corrigir"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Resposta do proprietário na página pública /confirmar/[token]. */
export async function submitConfirmation(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const answer = String(formData.get("answer") ?? "") as ConfirmationAnswer;
  if (!UUID.test(token) || !ANSWERS.includes(answer)) redirect("/vitrine");

  const note = String(formData.get("note") ?? "").trim() || null;
  const newSale = answer === "corrigir" ? parseMoney(String(formData.get("new_sale_price") ?? "")) : null;
  const newRent = answer === "corrigir" ? parseMoney(String(formData.get("new_rent_price") ?? "")) : null;

  const { data, error } = await createPublicClient().rpc("submit_property_confirmation", {
    p_token: token,
    p_answer: answer,
    p_new_sale_price: newSale,
    p_new_rent_price: newRent,
    p_note: note,
  });
  if (error || !data) redirect(`/confirmar/${token}?erro=1`);

  // Status ou preço podem ter mudado: atualiza portal e feed na hora.
  updateTag("imoveis-publicos");
  redirect(`/confirmar/${token}?ok=${answer}`);
}

/** Registra que a equipe pediu a confirmação (o envio em si é pelo WhatsApp). */
export async function markConfirmationRequested(propertyId: string) {
  const { supabase } = await requireUser();
  await supabase
    .from("properties")
    .update({ confirm_requested_at: new Date().toISOString() })
    .eq("id", propertyId);
  revalidatePath("/");
  revalidatePath(`/imoveis/${propertyId}`);
}

export async function markConfirmationsSeen(formData: FormData) {
  const { supabase } = await requireUser();
  const ids = formData.getAll("id").map(String).filter((id) => UUID.test(id));
  if (ids.length) await supabase.from("property_confirmations").update({ seen: true }).in("id", ids);
  revalidatePath("/");
}
