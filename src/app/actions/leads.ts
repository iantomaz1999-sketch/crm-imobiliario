"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { pushTask } from "@/lib/agenda-sync";
import { requireUser } from "@/lib/supabase/server";
import type { ActivityType } from "@/lib/types";
import { parseMoney } from "@/lib/format";

function text(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function money(formData: FormData, key: string) {
  return parseMoney(text(formData, key));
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
    property_id: text(formData, "property_id"),
    ...(formData.has("birth_date") ? { birth_date: text(formData, "birth_date") } : {}),
    ...searchFields(formData),
  };
}

function list(formData: FormData, key: string) {
  return (text(formData, key) ?? "")
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function int(formData: FormData, key: string) {
  const n = parseInt(text(formData, key) ?? "", 10);
  return Number.isFinite(n) ? n : null;
}

/** O que o lead procura (só vem do formulário completo do lead). */
function searchFields(formData: FormData) {
  if (!formData.has("want_purpose")) return {};
  const purpose = text(formData, "want_purpose");
  return {
    want_purpose: purpose === "venda" || purpose === "locacao" ? purpose : null,
    want_types: formData.getAll("want_types").map(String),
    want_min_price: money(formData, "want_min_price"),
    want_min_bedrooms: int(formData, "want_min_bedrooms"),
    want_min_parking: int(formData, "want_min_parking"),
    want_neighborhoods: list(formData, "want_neighborhoods"),
    want_city: text(formData, "want_city"),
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
  // A data digitada é no horário de Brasília (o servidor roda em UTC)
  const due = dueAt ? new Date(/([zZ]|[+-]\d{2}:\d{2})$/.test(dueAt) ? dueAt : `${dueAt.length === 16 ? `${dueAt}:00` : dueAt}-03:00`) : null;
  const { data: created } = await supabase
    .from("activities")
    .insert({
      lead_id: leadId,
      type,
      content,
      due_at: due && !Number.isNaN(due.getTime()) ? due.toISOString() : null,
      done: type !== "tarefa",
    })
    .select("id, due_at")
    .single();
  if (created?.due_at && type === "tarefa") after(() => pushTask(supabase, created.id));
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
  after(() => pushTask(supabase, id));
  if (leadId) revalidatePath(`/leads/${leadId}`);
  revalidatePath("/tarefas");
}
