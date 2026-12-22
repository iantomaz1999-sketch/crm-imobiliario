import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import type { ActivityType, Funnel, Lead, Profile, Stage } from "@/lib/types";
import Board, { type CardFollowup } from "./board";
import NewLeadForm from "./new-lead-form";
import FunnelSettings from "./funnel-settings";
import FunnelListSettings from "./funnel-list-settings";
import SettingsShell from "./settings-shell";

export default async function FunnelPage({ params, searchParams }: PageProps<"/funis/[id]">) {
  const { id } = await params;
  const { q, config } = await searchParams;
  const search = typeof q === "string" ? q.trim() : "";
  const { supabase } = await requireUser();

  const [{ data: funnel }, { data: stages }, { data: profiles }, { data: allFunnels }, { data: allStages }] = await Promise.all([
    supabase.from("funnels").select("*").eq("id", id).maybeSingle<Funnel>(),
    supabase.from("stages").select("*").eq("funnel_id", id).order("position").returns<Stage[]>(),
    supabase.from("profiles").select("id, full_name").returns<Profile[]>(),
    supabase.from("funnels").select("id, name").eq("archived", false).order("position").returns<Pick<Funnel, "id" | "name">[]>(),
    supabase.from("stages").select("id, funnel_id, name").order("position").returns<Pick<Stage, "id" | "funnel_id" | "name">[]>(),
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

  // Último follow-up e próximo contato de cada lead, para mostrar no card
  const followups: Record<string, CardFollowup> = {};
  const leadIds = (leads ?? []).map((l) => l.id);
  if (leadIds.length) {
    const [{ data: lastRows }, { data: nextRows }] = await Promise.all([
      supabase
        .from("activities")
        .select("lead_id, type, content, created_at")
        .in("lead_id", leadIds)
        .in("type", ["nota", "ligacao", "whatsapp", "email", "visita"])
        .order("created_at", { ascending: false })
        .limit(2000)
        .returns<{ lead_id: string; type: ActivityType; content: string; created_at: string }[]>(),
      supabase
        .from("activities")
        .select("lead_id, due_at")
        .in("lead_id", leadIds)
        .eq("type", "tarefa")
        .eq("done", false)
        .not("due_at", "is", null)
        .order("due_at")
        .limit(2000)
        .returns<{ lead_id: string; due_at: string }[]>(),
    ]);
    for (const r of lastRows ?? []) {
      followups[r.lead_id] ??= { last: null, next: null };
      followups[r.lead_id].last ??= { type: r.type, content: r.content, created_at: r.created_at };
    }
    for (const r of nextRows ?? []) {
      followups[r.lead_id] ??= { last: null, next: null };
      followups[r.lead_id].next ??= r.due_at;
    }
  }

  // Ajustes abertos pelo endereço (?config=), mantendo a busca que estiver na tela
  const settings = config === "funil" || config === "funis" ? config : null;
  const hrefWith = (value: string | null) => {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (value) params.set("config", value);
    const qs = params.toString();
    return `/funis/${funnel.id}${qs ? `?${qs}` : ""}`;
  };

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
        <form className="flex w-full gap-2 sm:ml-auto sm:w-auto">
          <input
            name="q"
            defaultValue={search}
            placeholder="Buscar nome, telefone, e-mail"
            className="input sm:w-56!"
          />
        </form>
        <NewLeadForm funnelId={funnel.id} stages={openStages} profiles={profiles ?? []} />
        <Link href={hrefWith("funil")} scroll={false} className="btn-ghost">
          <span aria-hidden>⚙</span> Configurar funil
        </Link>
      </div>
      <Board
        stages={stages ?? []}
        leads={leads ?? []}
        profiles={profiles ?? []}
        funnels={(allFunnels ?? []).some((f) => f.id === funnel.id) ? allFunnels! : [{ id: funnel.id, name: funnel.name }, ...(allFunnels ?? [])]}
        allStages={allStages ?? []}
        followups={followups}
        kind={funnel.segment === "locacao" ? "locacao" : "venda"}
      />
      {settings && (
        <SettingsShell
          title={settings === "funil" ? `Configurar: ${funnel.name}` : "Todos os funis"}
          closeHref={hrefWith(null)}
          tabs={[
            { href: hrefWith("funil"), label: "Este funil", active: settings === "funil" },
            { href: hrefWith("funis"), label: "Todos os funis", active: settings === "funis" },
          ]}
        >
          {settings === "funil" ? (
            <FunnelSettings supabase={supabase} funnel={funnel} stages={stages ?? []} allStages={allStages ?? []} />
          ) : (
            <FunnelListSettings supabase={supabase} currentId={funnel.id} />
          )}
        </SettingsShell>
      )}
    </div>
  );
}
