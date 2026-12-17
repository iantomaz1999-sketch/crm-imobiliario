import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { createFunnel, moveFunnel, setFunnelArchived } from "@/app/actions/funnels";
import type { Funnel } from "@/lib/types";

export default async function FunnelsSettingsPage() {
  const { supabase } = await requireUser();
  const { data: funnels } = await supabase
    .from("funnels")
    .select("*")
    .order("position")
    .returns<Funnel[]>();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4">
      <h1 className="text-lg font-semibold">Funis de atendimento</h1>

      <ul className="divide-y divide-slate-200 rounded-xl bg-white ring-1 ring-slate-200">
        {funnels?.map((f, i) => (
          <li key={f.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
            <div className="flex flex-col">
              <form action={moveFunnel}>
                <input type="hidden" name="id" value={f.id} />
                <input type="hidden" name="direction" value="up" />
                <button className="px-1 text-slate-500 disabled:opacity-30" disabled={i === 0} aria-label="Subir">▲</button>
              </form>
              <form action={moveFunnel}>
                <input type="hidden" name="id" value={f.id} />
                <input type="hidden" name="direction" value="down" />
                <button className="px-1 text-slate-500 disabled:opacity-30" disabled={i === funnels.length - 1} aria-label="Descer">▼</button>
              </form>
            </div>
            <div className="flex-1">
              <p className={`font-medium ${f.archived ? "text-slate-400" : ""}`}>{f.name}</p>
              {f.segment && <p className="text-xs text-slate-500">Segmento: {f.segment}</p>}
            </div>
            <Link href={`/configuracoes/funis/${f.id}`} className="btn-ghost">
              Editar / excluir
            </Link>
            <form action={setFunnelArchived}>
              <input type="hidden" name="id" value={f.id} />
              <input type="hidden" name="archived" value={String(!f.archived)} />
              <button className="text-xs text-slate-500 hover:underline">
                {f.archived ? "Reativar" : "Arquivar"}
              </button>
            </form>
          </li>
        ))}
      </ul>

      <form action={createFunnel} className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Novo funil</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Nome *</label>
            <input className="input" name="name" placeholder="Ex.: Lançamentos" required />
          </div>
          <div>
            <label className="label">Segmento</label>
            <input className="input" name="segment" placeholder="Ex.: alto padrão, rural, comercial" />
          </div>
        </div>
        <button className="btn">Criar funil</button>
      </form>
    </div>
  );
}
