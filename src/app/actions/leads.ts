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

/** "2026-12-20T14:30" digitado no horário de Brasília → ISO. */
function brDateTime(v: string | null) {
  if (!v) return null;
  const d = new Date(`${v}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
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

export type MoveResult = {
  /** A etapa de destino pede a comissão e o lead ainda não tem comissão informada. */
  askCommission: boolean;
  suggestedValue: number | null;
  suggestedPct: number | null;
  kind: "venda" | "locacao";
};

/** Move um lead para outra etapa (arrastar no quadro, trocar no celular ou mudar de funil). */
export async function moveLead(leadId: string, stageId: string): Promise<MoveResult> {
  const { supabase } = await requireUser();
  const { data: stage } = await supabase
    .from("stages")
    .select("funnel_id, asks_commission, funnels(segment)")
    .eq("id", stageId)
    .single<{ funnel_id: string; asks_commission: boolean; funnels: { segment: string | null } | null }>();
  if (!stage) throw new Error("Etapa não encontrada");
  const { data: lead, error } = await supabase
    .from("leads")
    .update({ stage_id: stageId, funnel_id: stage.funnel_id })
    .eq("id", leadId)
    .select("property_id, funnel_id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/funis/[id]", "page");
  revalidatePath(`/leads/${leadId}`);

  const kind = stage.funnels?.segment === "locacao" ? "locacao" : "venda";
  const result: MoveResult = { askCommission: false, suggestedValue: null, suggestedPct: null, kind };
  if (!stage.asks_commission) return result;
  const { data: deal } = await supabase
    .from("deals")
    .select("commission_pct, commission_value")
    .eq("lead_id", leadId)
    .eq("status", "em_andamento")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (deal && (deal.commission_pct != null || deal.commission_value != null)) return result;
  result.askCommission = true;
  result.suggestedPct = kind === "locacao" ? 100 : 6;
  if (lead?.property_id) {
    const { data: p } = await supabase
      .from("properties")
      .select("sale_price, rent_price, commission_pct")
      .eq("id", lead.property_id)
      .maybeSingle();
    if (p) {
      result.suggestedValue = kind === "locacao" ? p.rent_price : p.sale_price;
      result.suggestedPct = p.commission_pct ?? result.suggestedPct;
    }
  }
  return result;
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

/**
 * Registra um follow-up (andamento) no caminho do lead: o que aconteceu, quando,
 * e opcionalmente o próximo contato, que vira uma tarefa com lembrete no painel.
 */
export async function addFollowup(formData: FormData) {
  const { supabase } = await requireUser();
  const leadId = text(formData, "lead_id");
  const content = text(formData, "content");
  if (!leadId || !content) return;
  const allowed = ["ligacao", "whatsapp", "visita", "email", "nota"];
  const typeIn = text(formData, "type") ?? "nota";
  const type = allowed.includes(typeIn) ? typeIn : "nota";
  const happenedAt = brDateTime(text(formData, "happened_at"));
  const rows: Record<string, unknown>[] = [
    { lead_id: leadId, type, content, done: true, ...(happenedAt ? { created_at: happenedAt } : {}) },
  ];
  const nextAt = brDateTime(text(formData, "next_at"));
  if (nextAt) {
    rows.push({
      lead_id: leadId,
      type: "tarefa",
      content: `Próximo contato: ${text(formData, "next_note") ?? "retornar ao cliente"}`,
      due_at: nextAt,
      done: false,
    });
  }
  const { data: created, error } = await supabase.from("activities").insert(rows).select("id, type");
  if (error) throw new Error(error.message);
  const task = created?.find((a) => a.type === "tarefa");
  if (task) after(() => pushTask(supabase, task.id));
  await supabase.from("leads").update({ updated_at: new Date().toISOString() }).eq("id", leadId);
  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/funis/[id]", "page");
  revalidatePath("/tarefas");
  revalidatePath("/");
}

export type TimelineItem = { id: string; type: ActivityType; content: string; created_at: string; due_at: string | null; done: boolean; stage_id: string | null };

export type LeadPanelData = {
  items: TimelineItem[];
  deal: { id: string; value: number | null; commission_pct: number | null; commission_value: number | null } | null;
};

/** Histórico e negócio em andamento do lead, para o card expandido do funil. */
export async function getLeadPanel(leadId: string): Promise<LeadPanelData> {
  const { supabase } = await requireUser();
  const [{ data: items }, { data: deal }] = await Promise.all([
    supabase
      .from("activities")
      .select("id, type, content, created_at, due_at, done, stage_id")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false })
      .limit(100)
      .returns<TimelineItem[]>(),
    supabase
      .from("deals")
      .select("id, value, commission_pct, commission_value")
      .eq("lead_id", leadId)
      .eq("status", "em_andamento")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<NonNullable<LeadPanelData["deal"]>>(),
  ]);
  return { items: items ?? [], deal: deal ?? null };
}

/** Conclui ou reabre uma tarefa direto do card (sem recarregar a página do lead). */
export async function setTaskDone(id: string, done: boolean) {
  const { supabase } = await requireUser();
  await supabase.from("activities").update({ done }).eq("id", id);
  after(() => pushTask(supabase, id));
  revalidatePath("/funis/[id]", "page");
  revalidatePath("/tarefas");
  revalidatePath("/");
}
