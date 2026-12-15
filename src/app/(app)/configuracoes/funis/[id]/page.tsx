import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { createStage, deleteStage, moveStage, updateFunnel, updateStage } from "@/app/actions/funnels";
import type { Funnel, Stage } from "@/lib/types";

const KIND_LABELS = { open: "Em andamento", won: "Ganho", lost: "Perdido" } as const;

export default async function FunnelEditPage({ params }: PageProps<"/configuracoes/funis/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const [{ data: funnel }, { data: stages }, { data: leads }] = await Promise.all([
    supabase.from("funnels").select("*").eq("id", id).maybeSingle<Funnel>(),
    supabase.from("stages").select("*").eq("funnel_id", id).order("position").returns<Stage[]>(),
    supabase.from("leads").select("stage_id").eq("funnel_id", id),
  ]);
  if (!funnel) notFound();

  const counts = new Map<string, number>();
  leads?.forEach((l) => counts.set(l.stage_id, (counts.get(l.stage_id) ?? 0) + 1));

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4">
      <Link href="/configuracoes/funis" className="text-sm text-slate-500 hover:underline">
        ← Funis
      </Link>

      <form action={updateFunnel} className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <input type="hidden" name="id" value={funnel.id} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Nome do funil</label>
            <input className="input" name="name" defaultValue={funnel.name} required />
          </div>
          <div>
            <label className="label">Segmento</label>
            <input className="input" name="segment" defaultValue={funnel.segment ?? ""} />
          </div>
        </div>
        <div>
          <label className="label">Descrição</label>
          <input className="input" name="description" defaultValue={funnel.description ?? ""} />
        </div>
        <button className="btn">Salvar funil</button>
      </form>

      <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="mb-3 font-semibold">Etapas</h2>
        <ul className="space-y-2">
          {stages?.map((s, i) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-2">
              <form action={updateStage} className="flex flex-1 flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={s.id} />
                <input type="color" name="color" defaultValue={s.color} className="h-8 w-8 rounded" aria-label="Cor" />
                <input className="input w-auto flex-1" name="name" defaultValue={s.name} required />
                <select className="input w-auto" name="kind" defaultValue={s.kind}>
                  {Object.entries(KIND_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1 text-xs text-slate-600" title="Avisa no painel quando o lead fica esse tempo sem contato nesta etapa">
                  Follow-up em
                  <input className="input w-16" type="number" min={1} name="followup_days" defaultValue={s.followup_days ?? 3} />
                  dias
                </label>
                <button className="btn-ghost">Salvar</button>
              </form>
              <div className="flex items-center gap-1">
                <form action={moveStage}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="direction" value="up" />
                  <button className="btn-ghost px-2" disabled={i === 0} aria-label="Subir">↑</button>
                </form>
                <form action={moveStage}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="direction" value="down" />
                  <button className="btn-ghost px-2" disabled={i === (stages?.length ?? 0) - 1} aria-label="Descer">↓</button>
                </form>
                {(counts.get(s.id) ?? 0) === 0 ? (
                  <form action={deleteStage}>
                    <input type="hidden" name="id" value={s.id} />
                    <button className="px-2 text-sm text-red-600 hover:underline">Excluir</button>
                  </form>
                ) : (
                  <span className="px-2 text-xs text-slate-500">{counts.get(s.id)} leads</span>
                )}
              </div>
            </li>
          ))}
        </ul>

        <form action={createStage} className="mt-4 flex flex-wrap items-center gap-2">
          <input type="hidden" name="funnel_id" value={funnel.id} />
          <input type="color" name="color" defaultValue="#64748b" className="h-8 w-8 rounded" aria-label="Cor" />
          <input className="input w-auto flex-1" name="name" placeholder="Nova etapa" required />
          <button className="btn">Adicionar etapa</button>
        </form>
      </div>
    </div>
  );
}
