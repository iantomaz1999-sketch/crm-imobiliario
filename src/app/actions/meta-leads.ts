"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { fetchFormLeads, fetchForms, metaLeadsConfigured, saveMetaLead, subscribePage } from "@/lib/meta-leads";

const PAGE = "/configuracoes/leads-redes";

function back(msg: string, kind: "ok" | "erro" = "ok"): never {
  revalidatePath(PAGE);
  redirect(`${PAGE}?${kind}=${encodeURIComponent(msg)}`);
}

/** Traz da Meta a lista de formulários de cadastro da página. */
export async function syncMetaForms() {
  const { supabase } = await requireUser();
  if (!metaLeadsConfigured()) back("Cadastre META_PAGE_ID e META_ACCESS_TOKEN na Vercel primeiro.", "erro");
  const { forms, error } = await fetchForms();
  if (error || !forms) back(`A Meta recusou: ${error}`, "erro");
  if (forms.length) {
    const rows = forms.map((f) => ({ form_id: f.id, name: f.name ?? null, page_id: process.env.META_PAGE_ID }));
    const { error: dbError } = await supabase.from("meta_lead_forms").upsert(rows, { onConflict: "form_id", ignoreDuplicates: false });
    if (dbError) back(`Erro ao salvar: ${dbError.message}`, "erro");
  }
  back(forms.length ? `${forms.length} formulário(s) encontrados.` : "A página ainda não tem formulários de cadastro.");
}

/** Liga a página ao app, para a Meta avisar o CRM a cada lead novo. */
export async function activateMetaPage() {
  await requireUser();
  if (!metaLeadsConfigured()) back("Cadastre META_PAGE_ID e META_ACCESS_TOKEN na Vercel primeiro.", "erro");
  const { error } = await subscribePage();
  if (error) back(`A Meta recusou: ${error}`, "erro");
  back("Página ligada. Os próximos leads entram sozinhos.");
}

/** Escolhe o funil, a etapa e a origem de um formulário. */
export async function saveMetaFormRoute(formData: FormData) {
  const { supabase } = await requireUser();
  const formId = String(formData.get("form_id") ?? "");
  const stage = String(formData.get("stage") ?? ""); // "funil:etapa" ou "funil:" ou ""
  const label = String(formData.get("source_label") ?? "").trim().slice(0, 60);
  if (!formId) return;
  const [funnelId, stageId] = stage.split(":");
  const { error } = await supabase
    .from("meta_lead_forms")
    .update({ funnel_id: funnelId || null, stage_id: stageId || null, source_label: label || null })
    .eq("form_id", formId);
  if (error) back(`Erro ao salvar: ${error.message}`, "erro");
  back("Formulário salvo.");
}

/** Busca na Meta os leads dos últimos dias (para quem entrou antes da integração ou se o aviso falhar). */
export async function importMetaLeads(formData: FormData) {
  const { supabase } = await requireUser();
  if (!metaLeadsConfigured()) back("Cadastre META_PAGE_ID e META_ACCESS_TOKEN na Vercel primeiro.", "erro");
  const days = Math.min(90, Math.max(1, Number(formData.get("days")) || 7));
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const { data: forms } = await supabase
    .from("meta_lead_forms")
    .select("form_id, name")
    .returns<{ form_id: string; name: string | null }[]>();
  if (!forms?.length) back("Nenhum formulário ainda. Clique em Buscar formulários.", "erro");

  let total = 0;
  const errors: string[] = [];
  for (const f of forms) {
    const { leads, error } = await fetchFormLeads(f.form_id, since);
    if (error) errors.push(`${f.name ?? f.form_id}: ${error}`);
    for (const lead of leads ?? []) {
      const { error: dbError } = await saveMetaLead(supabase, lead, { formId: f.form_id, formName: f.name ?? undefined });
      if (dbError) errors.push(dbError.message);
      else total++;
    }
  }
  revalidatePath("/", "layout");
  if (errors.length) back(`${total} lead(s) conferidos. Problemas: ${errors.slice(0, 3).join(" · ")}`, "erro");
  back(`${total} lead(s) dos últimos ${days} dias conferidos. Os que já estavam no CRM não duplicam.`);
}
