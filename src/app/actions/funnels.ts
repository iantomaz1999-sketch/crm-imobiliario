"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import type { StageKind } from "@/lib/types";

function text(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function createFunnel(formData: FormData) {
  const { supabase } = await requireUser();
  const name = text(formData, "name");
  if (!name) return;
  const { count } = await supabase.from("funnels").select("id", { count: "exact", head: true });
  const { data: funnel, error } = await supabase
    .from("funnels")
    .insert({ name, segment: text(formData, "segment"), position: count ?? 0 })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await supabase.from("stages").insert([
    { funnel_id: funnel.id, name: "Novo lead", color: "#3b82f6", position: 0, kind: "open" },
    { funnel_id: funnel.id, name: "Em atendimento", color: "#f59e0b", position: 1, kind: "open" },
    { funnel_id: funnel.id, name: "Negociação", color: "#ec4899", position: 2, kind: "open", asks_commission: true },
    { funnel_id: funnel.id, name: "Ganho", color: "#16a34a", position: 3, kind: "won" },
    { funnel_id: funnel.id, name: "Perdido", color: "#64748b", position: 4, kind: "lost" },
  ]);
  refresh();
  redirect(`/configuracoes/funis/${funnel.id}`);
}

export async function updateFunnel(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  const name = text(formData, "name");
  if (!id || !name) return;
  await supabase
    .from("funnels")
    .update({
      name,
      segment: text(formData, "segment"),
      description: text(formData, "description"),
    })
    .eq("id", id);
  refresh();
}

export async function setFunnelArchived(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  await supabase
    .from("funnels")
    .update({ archived: formData.get("archived") === "true" })
    .eq("id", id);
  refresh();
}

export async function createStage(formData: FormData) {
  const { supabase } = await requireUser();
  const funnelId = text(formData, "funnel_id");
  const name = text(formData, "name");
  if (!funnelId || !name) return;
  const { data: stages } = await supabase
    .from("stages")
    .select("id, position, kind")
    .eq("funnel_id", funnelId)
    .order("position");
  // Novas etapas entram antes das etapas finais (ganho/perdido).
  const firstClosed = stages?.find((s) => s.kind !== "open");
  const position = firstClosed ? firstClosed.position : (stages?.length ?? 0);
  if (firstClosed && stages) {
    for (const s of stages.filter((s) => s.position >= position)) {
      await supabase.from("stages").update({ position: s.position + 1 }).eq("id", s.id);
    }
  }
  await supabase.from("stages").insert({
    funnel_id: funnelId,
    name,
    color: text(formData, "color") ?? "#64748b",
    position,
    kind: "open",
  });
  refresh();
}

export async function updateStage(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  const name = text(formData, "name");
  if (!id || !name) return;
  const kind = (text(formData, "kind") ?? "open") as StageKind;
  await supabase
    .from("stages")
    .update({
      name,
      color: text(formData, "color") ?? "#64748b",
      kind,
      followup_days: Math.max(1, parseInt(text(formData, "followup_days") ?? "3", 10) || 3),
      asks_commission: formData.get("asks_commission") === "on",
    })
    .eq("id", id);
  refresh();
}

export async function moveStage(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  const direction = text(formData, "direction");
  if (!id) return;
  const { data: stage } = await supabase.from("stages").select("funnel_id").eq("id", id).single();
  if (!stage) return;
  const { data: stages } = await supabase
    .from("stages")
    .select("id")
    .eq("funnel_id", stage.funnel_id)
    .order("position");
  if (!stages) return;
  const ids = stages.map((s) => s.id);
  const i = ids.indexOf(id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await Promise.all(
    ids.map((sid, position) => supabase.from("stages").update({ position }).eq("id", sid)),
  );
  refresh();
}

/** Move todos os leads de uma etapa (ou de um funil inteiro) para a etapa escolhida. */
async function moveLeadsTo(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  filter: { column: "stage_id" | "funnel_id"; value: string },
  targetStageId: string,
) {
  const { data: target } = await supabase.from("stages").select("funnel_id").eq("id", targetStageId).single();
  if (!target) throw new Error("Etapa de destino não encontrada.");
  const { error } = await supabase
    .from("leads")
    .update({ stage_id: targetStageId, funnel_id: target.funnel_id })
    .eq(filter.column, filter.value);
  if (error) throw new Error(error.message);
}

export async function deleteStage(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const moveTo = text(formData, "move_to");
  const { count } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("stage_id", id);
  if ((count ?? 0) > 0) {
    if (!moveTo || moveTo === id) throw new Error("Escolha para qual etapa mover os leads antes de excluir.");
    await moveLeadsTo(supabase, { column: "stage_id", value: id }, moveTo);
  }
  // Mensagens prontas desta etapa ficam sem etapa em vez de serem apagadas.
  await supabase.from("message_templates").update({ stage_id: null }).eq("stage_id", id);
  const { error } = await supabase.from("stages").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

/** Sobe ou desce um funil na lista (ordem do menu). */
export async function moveFunnel(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  const direction = text(formData, "direction");
  if (!id) return;
  const { data: funnels } = await supabase.from("funnels").select("id").order("position");
  if (!funnels) return;
  const ids = funnels.map((f) => f.id);
  const i = ids.indexOf(id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await Promise.all(ids.map((fid, position) => supabase.from("funnels").update({ position }).eq("id", fid)));
  refresh();
}

/**
 * Exclui um funil com suas etapas. Os leads vão para a etapa escolhida de outro funil,
 * ou são excluídos junto se o usuário marcar essa opção.
 */
export async function deleteFunnel(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const moveTo = text(formData, "move_to");
  const { count } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("funnel_id", id);
  if ((count ?? 0) > 0) {
    if (moveTo === "excluir") {
      const { error } = await supabase.from("leads").delete().eq("funnel_id", id);
      if (error) throw new Error(error.message);
    } else if (moveTo) {
      await moveLeadsTo(supabase, { column: "funnel_id", value: id }, moveTo);
    } else {
      throw new Error("Escolha para onde mover os leads deste funil antes de excluir.");
    }
  }
  // Mensagens prontas ligadas às etapas deste funil ficam sem etapa (não são apagadas).
  const { data: stageIds } = await supabase.from("stages").select("id").eq("funnel_id", id);
  if (stageIds?.length) {
    await supabase.from("message_templates").update({ stage_id: null }).in("stage_id", stageIds.map((s) => s.id));
  }
  const { error } = await supabase.from("funnels").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
  redirect("/configuracoes/funis");
}
