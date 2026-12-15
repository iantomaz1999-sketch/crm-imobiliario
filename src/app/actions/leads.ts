"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import type { ActivityType } from "@/lib/types";

function text(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function money(formData: FormData, key: string) {
  const v = text(formData, key);
  if (!v) return null;
  // Aceita "450.000,00", "450000" ou "450000.50"
  const normalized = v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v;
  const n = Number(normalized.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function leadFields(formData: FormData) {
  return {
    name: text(formData, "name") ?? "Sem nome",
    phone: text(formData, "phone"),
    email: text(formData, "email"),
    source: text(formData, "source"),
    interest: text(formData, "interest"),
    budget: money(formData, "budget"),
    notes: text(formData, "notes"),
    assigned_to: text(formData, "assigned_to"),
  };
}

export async function createLead(formData: FormData) {
  const { supabase, user } = await requireUser();
  const funnelId = text(formData, "funnel_id");
  const stageId = text(formData, "stage_id");
  if (!funnelId || !stageId) return;
  const { error } = await supabase.from("leads").insert({
    ...leadFields(formData),
    assigned_to: text(formData, "assigned_to") ?? user.id,
    funnel_id: funnelId,
    stage_id: stageId,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/funis/${funnelId}`);
}

export async function updateLead(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const stageId = text(formData, "stage_id");
  let move = {};
  if (stageId) {
    // O funil vem da etapa escolhida, assim o lead pode trocar de funil.
    const { data: stage } = await supabase
      .from("stages")
      .select("funnel_id")
      .eq("id", stageId)
      .single();
    if (stage) move = { stage_id: stageId, funnel_id: stage.funnel_id };
  }
  const { error } = await supabase
    .from("leads")
    .update({ ...leadFields(formData), ...move })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

/** Move um lead para outra etapa (arrastar no quadro ou trocar no celular). */
export async function moveLead(leadId: string, stageId: string) {
  const { supabase } = await requireUser();
  const { data: stage } = await supabase
    .from("stages")
    .select("funnel_id")
    .eq("id", stageId)
    .single();
  if (!stage) throw new Error("Etapa não encontrada");
  const { error } = await supabase
    .from("leads")
    .update({ stage_id: stageId, funnel_id: stage.funnel_id })
    .eq("id", leadId);
  if (error) throw new Error(error.message);
  revalidatePath(`/funis/${stage.funnel_id}`);
  revalidatePath(`/leads/${leadId}`);
}

export async function deleteLead(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  const funnelId = text(formData, "funnel_id");
  if (!id) return;
  await supabase.from("leads").delete().eq("id", id);
  revalidatePath("/", "layout");
  redirect(funnelId ? `/funis/${funnelId}` : "/");
}

export async function addActivity(formData: FormData) {
  const { supabase } = await requireUser();
  const leadId = text(formData, "lead_id");
  const content = text(formData, "content");
  if (!leadId || !content) return;
  const type = (text(formData, "type") ?? "nota") as ActivityType;
  const dueAt = text(formData, "due_at");
  await supabase.from("activities").insert({
    lead_id: leadId,
    type,
    content,
    due_at: dueAt ? new Date(dueAt).toISOString() : null,
    done: type !== "tarefa",
  });
  // Toca o lead para atualizar "última atividade"
  await supabase.from("leads").update({ updated_at: new Date().toISOString() }).eq("id", leadId);
  revalidatePath(`/leads/${leadId}`);
}

export async function toggleActivity(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  const leadId = text(formData, "lead_id");
  if (!id) return;
  await supabase.from("activities").update({ done: formData.get("done") === "true" }).eq("id", id);
  if (leadId) revalidatePath(`/leads/${leadId}`);
  revalidatePath("/tarefas");
}
