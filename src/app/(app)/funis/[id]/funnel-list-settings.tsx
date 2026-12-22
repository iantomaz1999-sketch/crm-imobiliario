import Link from "next/link";
import type { requireUser } from "@/lib/supabase/server";
import { moveFunnel, setFunnelArchived } from "@/app/actions/funnels";
import NewFunnelForm from "@/components/new-funnel-form";
import type { Funnel } from "@/lib/types";

/** Lista de todos os funis: ordem do menu, arquivar, reativar e criar. */
export default async function FunnelListSettings({
  supabase,
  currentId,
}: {
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"];
  currentId: string;
}) {
  const { data: funnels } = await supabase.from("funnels").select("*").order("position").returns<Funnel[]>();

  return (
    <>
      <ul className="divide-y divide-slate-200 rounded-xl bg-white ring-1 ring-slate-200">
        {funnels?.map((f, i) => (
          <li key={f.id} className="flex items-center gap-3 p-3 text-sm">
            <div className="flex flex-col">
              <form action={moveFunnel}>
                <input type="hidden" name="id" value={f.id} />
                <input type="hidden" name="direction" value="up" />
                <button className="px-2 text-slate-500 disabled:opacity-30" disabled={i === 0} aria-label={`Subir ${f.name}`}>▲</button>
              </form>
              <form action={moveFunnel}>
                <input type="hidden" name="id" value={f.id} />
                <input type="hidden" name="direction" value="down" />
                <button className="px-2 text-slate-500 disabled:opacity-30" disabled={i === funnels.length - 1} aria-label={`Descer ${f.name}`}>▼</button>
              </form>
            </div>
            <div className="min-w-0 flex-1">
              <p className={`font-medium ${f.archived ? "text-slate-400" : ""}`}>
                {f.name}
                {f.archived && " (arquivado)"}
                {f.id === currentId && <span className="ml-2 text-xs font-normal text-slate-500">na tela</span>}
              </p>
              {f.segment && <p className="text-xs text-slate-500">Segmento: {f.segment}</p>}
            </div>
            <Link href={`/funis/${f.id}?config=funil`} className="btn-ghost">
              Editar
            </Link>
            <form action={setFunnelArchived}>
              <input type="hidden" name="id" value={f.id} />
              <input type="hidden" name="archived" value={String(!f.archived)} />
              <button className="text-xs text-slate-500 hover:underline">{f.archived ? "Reativar" : "Arquivar"}</button>
            </form>
          </li>
        ))}
      </ul>
      <NewFunnelForm />
    </>
  );
}
