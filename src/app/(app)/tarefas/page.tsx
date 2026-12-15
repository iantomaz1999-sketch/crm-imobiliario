import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { toggleActivity } from "@/app/actions/leads";
import { ACTIVITY_LABELS, type Activity } from "@/lib/types";

function isPast(iso: string) {
  return new Date(iso).getTime() < Date.now();
}

type Row = Activity & { leads: { id: string; name: string } | null };

export default async function TasksPage() {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("activities")
    .select("*, leads(id, name)")
    .in("type", ["tarefa", "visita"])
    .eq("done", false)
    .order("due_at", { ascending: true, nullsFirst: false })
    .limit(200)
    .returns<Row[]>();

  return (
    <div className="mx-auto w-full max-w-3xl p-4">
      <h1 className="mb-4 text-lg font-semibold">Tarefas e visitas pendentes</h1>
      {data?.length === 0 && <p className="text-sm text-slate-500">Nada pendente.</p>}
      <ul className="divide-y divide-slate-200 rounded-xl bg-white ring-1 ring-slate-200">
        {data?.map((a) => {
          const late = a.due_at && isPast(a.due_at);
          return (
            <li key={a.id} className="flex items-start gap-3 p-3 text-sm">
              <form action={toggleActivity}>
                <input type="hidden" name="id" value={a.id} />
                <input type="hidden" name="lead_id" value={a.lead_id} />
                <input type="hidden" name="done" value="true" />
                <button aria-label="Concluir" className="mt-0.5 h-4 w-4 rounded border border-slate-400" />
              </form>
              <div className="flex-1">
                <p>
                  <span className="font-medium">{ACTIVITY_LABELS[a.type]}:</span> {a.content}
                </p>
                <p className="text-xs text-slate-500">
                  {a.leads && (
                    <Link href={`/leads/${a.leads.id}`} className="hover:underline">
                      {a.leads.name}
                    </Link>
                  )}
                  {a.due_at && (
                    <span className={late ? "text-red-600" : ""}>
                      {" · "}
                      {new Date(a.due_at).toLocaleString("pt-BR", {
                        dateStyle: "short",
                        timeStyle: "short",
                        timeZone: "America/Sao_Paulo",
                      })}
                    </span>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
