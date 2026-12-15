"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { sendWhatsappText, whatsappConfigured, WINDOW_MS } from "@/lib/whatsapp";

export type ReplyState = { ok?: boolean; error?: string } | undefined;

/** Responde pelo CRM a quem escreveu nas últimas 24 horas (gratuito dentro do limite mensal da Meta). */
export async function sendWhatsappReply(_prev: ReplyState, formData: FormData): Promise<ReplyState> {
  const { supabase, user } = await requireUser();
  const leadId = String(formData.get("lead_id") ?? "");
  const body = String(formData.get("body") ?? "").trim().slice(0, 4096);
  if (!leadId || !body) return { error: "Escreva a mensagem." };
  if (!whatsappConfigured()) return { error: "O WhatsApp ainda não está configurado (veja Integrações)." };

  const { data: last } = await supabase
    .from("whatsapp_messages")
    .select("wa_id, created_at")
    .eq("lead_id", leadId)
    .eq("direction", "in")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ wa_id: string; created_at: string }>();
  if (!last) return { error: "Este lead ainda não te escreveu pelo WhatsApp. Use o envio de 1 toque." };
  if (Date.now() - new Date(last.created_at).getTime() > WINDOW_MS) {
    return { error: "Passaram 24 horas da última mensagem do cliente. Use o envio de 1 toque." };
  }

  const sent = await sendWhatsappText(last.wa_id, body);
  if ("error" in sent) return { error: `O WhatsApp recusou: ${sent.error}` };

  await supabase.from("whatsapp_messages").insert({
    lead_id: leadId,
    wa_id: last.wa_id,
    direction: "out",
    body,
    wa_message_id: sent.id,
    status: "sent",
    sent_by: user.id,
  });
  revalidatePath(`/leads/${leadId}`);
  return { ok: true };
}
