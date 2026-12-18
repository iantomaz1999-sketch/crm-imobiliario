"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { pushVisit, removeFromICloud } from "@/lib/agenda-sync";
import { requireUser } from "@/lib/supabase/server";
import { parseMoney } from "@/lib/format";
import type { DealDocument } from "@/lib/types";

function text(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function num(formData: FormData, key: string) {
  return parseMoney(text(formData, key));
}

/** "2026-12-20T14:30" digitado no horário de Brasília → ISO. */
function brDateTime(v: string | null) {
  if (!v) return null;
  const d = new Date(`${v}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// ---------- WhatsApp ----------

/** Registra no histórico do lead que uma mensagem foi enviada (o envio em si abre o WhatsApp). */
export async function logWhatsapp(leadId: string, message: string) {
  const { supabase } = await requireUser();
  await supabase.from("activities").insert({
    lead_id: leadId,
    type: "whatsapp",
    content: message.length > 300 ? `${message.slice(0, 300)}...` : message,
    done: true,
  });
  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/");
}

// ---------- Visitas ----------

export async function scheduleVisit(formData: FormData) {
  const { supabase } = await requireUser();
  const leadId = text(formData, "lead_id");
  const at = brDateTime(text(formData, "scheduled_at"));
  if (!leadId || !at) return;
  const propertyId = text(formData, "property_id");
  const { data: created, error } = await supabase
    .from("visits")
    .insert({ lead_id: leadId, property_id: propertyId, scheduled_at: at })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  // Manda para a agenda do iPhone depois de responder (não atrasa a tela)
  after(() => pushVisit(supabase, created.id));
  const when = new Date(at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
  await supabase.from("activities").insert({ lead_id: leadId, type: "visita", content: `Visita agendada para ${when}`, done: true });
  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/agenda");
  revalidatePath("/");
  if (formData.get("back") === "agenda") redirect("/agenda");
}

export async function updateVisit(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const status = text(formData, "status");
  const fields: Record<string, unknown> = {};
  if (status) fields.status = status;
  if (formData.has("feedback")) fields.feedback = text(formData, "feedback");
  if (formData.has("interest")) fields.interest = text(formData, "interest");
  const at = brDateTime(text(formData, "scheduled_at"));
  if (at) fields.scheduled_at = at;
  const { data: visit, error } = await supabase
    .from("visits")
    .update(fields)
    .eq("id", id)
    .select("lead_id, property_id, status, feedback, interest")
    .single();
  if (error) throw new Error(error.message);
  after(() => pushVisit(supabase, id));
  if (visit && (fields.feedback || fields.interest || status === "realizada")) {
    const interest = { alto: "gostou muito", medio: "talvez", baixo: "não gostou" }[visit.interest as string];
    await supabase.from("activities").insert({
      lead_id: visit.lead_id,
      type: "visita",
      content: ["Visita realizada", interest && `cliente ${interest}`, visit.feedback].filter(Boolean).join(" · "),
      done: true,
    });
  }
  revalidatePath("/agenda");
  revalidatePath("/");
  if (visit) revalidatePath(`/leads/${visit.lead_id}`);
}

/** Marca (ou desmarca) que o cliente confirmou presença na visita. */
export async function confirmVisit(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const confirmed = formData.get("confirmed") === "1";
  const { data: visit } = await supabase
    .from("visits")
    .update({ confirmed_at: confirmed ? new Date().toISOString() : null })
    .eq("id", id)
    .select("lead_id")
    .single();
  after(() => pushVisit(supabase, id));
  if (visit && confirmed) {
    await supabase.from("activities").insert({ lead_id: visit.lead_id, type: "visita", content: "Cliente confirmou presença na visita", done: true });
  }
  revalidatePath("/agenda");
  revalidatePath("/");
  if (visit) revalidatePath(`/leads/${visit.lead_id}`);
}

export async function deleteVisit(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const { data: visit } = await supabase.from("visits").select("icloud_href").eq("id", id).maybeSingle();
  await supabase.from("visits").delete().eq("id", id);
  if (visit?.icloud_href) after(() => removeFromICloud(supabase, visit.icloud_href));
  revalidatePath("/agenda");
  revalidatePath("/", "layout");
}

// ---------- Modelos de mensagem ----------

export async function saveTemplate(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  const fields = {
    name: text(formData, "name") ?? "Mensagem",
    body: text(formData, "body") ?? "",
    stage_id: text(formData, "stage_id"),
  };
  if (!fields.body) return;
  if (id) await supabase.from("message_templates").update(fields).eq("id", id);
  else await supabase.from("message_templates").insert(fields);
  revalidatePath("/configuracoes/mensagens");
}

export async function deleteTemplate(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (id) await supabase.from("message_templates").delete().eq("id", id);
  revalidatePath("/configuracoes/mensagens");
}

// ---------- Negócios ----------

const DEFAULT_DOCS = {
  venda: [
    "RG/CNH e CPF do comprador",
    "Certidão de estado civil do comprador",
    "Comprovante de renda e residência do comprador",
    "RG/CNH e CPF do vendedor",
    "Matrícula atualizada do imóvel",
    "Certidões negativas do vendedor",
    "IPTU sem débitos",
    "Proposta assinada",
    "Contrato de compra e venda assinado",
    "Escritura / registro",
  ],
  locacao: [
    "RG/CNH e CPF do inquilino",
    "Comprovante de renda do inquilino",
    "Comprovante de residência do inquilino",
    "Documentos da garantia (fiador, seguro ou caução)",
    "Ficha cadastral aprovada",
    "Vistoria de entrada",
    "Contrato de locação assinado",
    "Chaves entregues",
  ],
};

export async function createDeal(formData: FormData) {
  const { supabase } = await requireUser();
  const kind = text(formData, "kind") === "locacao" ? "locacao" : "venda";
  const leadId = text(formData, "lead_id");
  const propertyId = text(formData, "property_id");
  let value: number | null = null;
  let pct: number | null = kind === "locacao" ? 100 : 6;
  if (propertyId) {
    const { data: p } = await supabase
      .from("properties")
      .select("sale_price, rent_price, commission_pct")
      .eq("id", propertyId)
      .maybeSingle();
    if (p) {
      value = kind === "locacao" ? p.rent_price : p.sale_price;
      pct = p.commission_pct ?? pct;
    }
  }
  const { data, error } = await supabase
    .from("deals")
    .insert({
      lead_id: leadId,
      property_id: propertyId,
      kind,
      value,
      commission_pct: pct,
      documents: DEFAULT_DOCS[kind].map((name) => ({ name, done: false })),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  redirect(`/negocios/${data.id}`);
}

export async function updateDeal(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (!id) return;
  const contract: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (k.startsWith("c_") && typeof v === "string" && v.trim()) contract[k.slice(2)] = v.trim();
  }
  const docs: DealDocument[] = formData
    .getAll("doc_name")
    .map((n, i) => ({ name: String(n).trim(), done: formData.getAll("doc_done").includes(String(i)) }))
    .filter((d) => d.name);
  const extra = text(formData, "doc_new");
  if (extra) docs.push({ name: extra, done: false });

  const status = text(formData, "status") ?? "em_andamento";
  const { error } = await supabase
    .from("deals")
    .update({
      kind: text(formData, "kind") === "locacao" ? "locacao" : "venda",
      status,
      value: parseMoney(text(formData, "value")),
      commission_pct: num(formData, "commission_pct"),
      commission_value: parseMoney(text(formData, "commission_value")),
      commission_received: parseMoney(text(formData, "commission_received")) ?? 0,
      commission_due_date: text(formData, "commission_due_date"),
      closed_at: text(formData, "closed_at") ?? (status === "fechado" ? new Date().toISOString().slice(0, 10) : null),
      notes: text(formData, "notes"),
      documents: docs,
      contract,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/negocios");
  revalidatePath(`/negocios/${id}`);
  revalidatePath("/");
  const next = text(formData, "next");
  if (next === "proposta" || next === "contrato") redirect(`/negocios/${id}/documento?tipo=${next}`);
  redirect(`/negocios/${id}?salvo=1`);
}

export async function deleteDeal(formData: FormData) {
  const { supabase } = await requireUser();
  const id = text(formData, "id");
  if (id) await supabase.from("deals").delete().eq("id", id);
  revalidatePath("/negocios");
  revalidatePath("/");
  redirect("/negocios");
}

export async function saveGoal(formData: FormData) {
  const { supabase } = await requireUser();
  const month = text(formData, "month");
  if (!month) return;
  await supabase.from("goals").upsert({
    month: `${month.slice(0, 7)}-01`,
    commission_target: parseMoney(text(formData, "commission_target")),
    deals_target: parseInt(text(formData, "deals_target") ?? "", 10) || null,
  });
  revalidatePath("/negocios");
  revalidatePath("/");
}

/**
 * Comissão informada quando o lead entra em negociação. Grava no negócio em andamento
 * do lead (ou abre um, se ainda não houver). Pode ser editada depois no negócio.
 */
export async function saveCommission(formData: FormData) {
  const { supabase } = await requireUser();
  const leadId = text(formData, "lead_id");
  if (!leadId) return;
  const value = num(formData, "value");
  const pct = num(formData, "commission_pct");
  const fixed = num(formData, "commission_value");
  const commissionValue = fixed ?? (value != null && pct != null ? Math.round(value * pct) / 100 : null);

  const { data: lead } = await supabase
    .from("leads")
    .select("property_id, funnels(segment)")
    .eq("id", leadId)
    .single<{ property_id: string | null; funnels: { segment: string | null } | null }>();
  const kind = lead?.funnels?.segment === "locacao" ? "locacao" : "venda";

  const { data: open } = await supabase
    .from("deals")
    .select("id")
    .eq("lead_id", leadId)
    .eq("status", "em_andamento")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const fields = { value, commission_pct: pct, commission_value: commissionValue, updated_at: new Date().toISOString() };
  if (open) {
    const { error } = await supabase.from("deals").update(fields).eq("id", open.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("deals").insert({
      ...fields,
      lead_id: leadId,
      property_id: lead?.property_id ?? null,
      kind,
      status: "em_andamento",
      documents: DEFAULT_DOCS[kind].map((name) => ({ name, done: false })),
    });
    if (error) throw new Error(error.message);
  }

  const parts = [
    pct != null && `${pct.toLocaleString("pt-BR")}%`,
    commissionValue != null &&
      commissionValue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
  ].filter(Boolean);
  await supabase.from("activities").insert({
    lead_id: leadId,
    type: "nota",
    content: `Comissão do negócio: ${parts.join(" = ") || "não informada"}`,
    done: true,
  });
  revalidatePath(`/leads/${leadId}`);
  revalidatePath("/negocios");
  revalidatePath("/funis/[id]", "page");
  revalidatePath("/");
}
