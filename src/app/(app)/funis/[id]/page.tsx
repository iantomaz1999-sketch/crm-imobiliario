import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import type { Funnel, Lead, Profile, Stage } from "@/lib/types";
import Board from "./board";
import NewLeadForm from "./new-lead-form";

export default async function FunnelPage({ params, searchParams }: PageProps<"/funis/[id]">) {
  const { id } = await params;
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim() : "";
  const { supabase } = await requireUser();

  const [{ data: funnel }, { data: stages }, { data: profiles }] = await Promise.all([
    supabase.from("funnels").select("*").eq("id", id).maybeSingle<Funnel>(),
    supabase.from("stages").select("*").eq("funnel_id", id).order("position").returns<Stage[]>(),
    supabase.from("profiles").select("id, full_name").returns<Profile[]>(),
  ]);
  if (!funnel) notFound();

  let leadsQuery = supabase
    .from("leads")
    .select("*")
    .eq("funnel_id", id)
    .order("updated_at", { ascending: false });
  if (search) {
    const s = search.replace(/[%,()]/g, " ");
    leadsQuery = leadsQuery.or(`name.ilike.%${s}%,phone.ilike.%${s}%,email.ilike.%${s}%`);
  }
  const { data: leads } = await leadsQuery.returns<Lead[]>();

  const openStages = (stages ?? []).filter((s) => s.kind === "open");

  return (
    <div className="flex flex-1 flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold">{funnel.name}</h1>
        <span className="text-sm text-slate-500">{leads?.length ?? 0} leads</span>
        <form className="ml-auto flex gap-2">
          <input
            name="q"
            defaultValue={search}
            placeholder="Buscar nome, telefone, e-mail"
            className="input w-56"
          />
        </form>
        <NewLeadForm funnelId={funnel.id} stages={openStages} profiles={profiles ?? []} />
      </div>
      <Board stages={stages ?? []} leads={leads ?? []} profiles={profiles ?? []} />
    </div>
  );
}
