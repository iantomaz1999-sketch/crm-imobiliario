import Link from "next/link";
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

  const [{ data: funnel }, { data: stages }, { data: profiles }, { data: allFunnels }] = await Promise.all([
    supabase.from("funnels").select("*").eq("id", id).maybeSingle<Funnel>(),
    supabase.from("stages").select("*").eq("funnel_id", id).order("position").returns<Stage[]>(),
    supabase.from("profiles").select("id, full_name").returns<Profile[]>(),
    supabase.from("funnels").select("id, name").eq("archived", false).order("position").returns<Pick<Funnel, "id" | "name">[]>(),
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
      {(allFunnels?.length ?? 0) > 1 && (
        <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 lg:hidden">
          {allFunnels!.map((f) => (
            <Link
              key={f.id}
              href={`/funis/${f.id}`}
              className={`shrink-0 rounded-full px-3 py-1 text-sm ${f.id === funnel.id ? "bg-brand-700 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}
            >
              {f.name}
            </Link>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-display text-xl font-semibold text-brand-900">{funnel.name}</h1>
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
