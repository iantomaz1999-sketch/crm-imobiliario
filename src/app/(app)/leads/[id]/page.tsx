import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { addActivity, deleteLead, toggleActivity, updateLead } from "@/app/actions/leads";
import {
  ACTIVITY_LABELS,
  LEAD_SOURCES,
  type Activity,
  type Funnel,
  type Lead,
  type Profile,
  type Property,
  type Stage,
} from "@/lib/types";

function fmt(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  });
}

export default async function LeadPage({ params }: PageProps<"/leads/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();

  const { data: lead } = await supabase.from("leads").select("*").eq("id", id).maybeSingle<Lead>();
  if (!lead) notFound();

  const [
    { data: funnels },
    { data: stages },
    { data: profiles },
    { data: activities },
    { data: properties },
  ] = await Promise.all([
      supabase.from("funnels").select("*").eq("archived", false).order("position").returns<Funnel[]>(),
      supabase.from("stages").select("*").order("position").returns<Stage[]>(),
      supabase.from("profiles").select("id, full_name").returns<Profile[]>(),
      supabase
        .from("activities")
        .select("*")
        .eq("lead_id", id)
        .order("created_at", { ascending: false })
        .returns<Activity[]>(),
      supabase
        .from("properties")
        .select("id, code, title, status")
        .in("status", ["ativo", "reservado", "rascunho"])
        .order("updated_at", { ascending: false })
        .limit(500)
        .returns<Pick<Property, "id" | "code" | "title" | "status">[]>(),
    ]);
  const linked =
    lead.property_id && !properties?.some((p) => p.id === lead.property_id)
      ? (
          await supabase
            .from("properties")
            .select("id, code, title, status")
            .eq("id", lead.property_id)
            .maybeSingle<Pick<Property, "id" | "code" | "title" | "status">>()
        ).data
      : null;
  const propertyOptions = [...(linked ? [linked] : []), ...(properties ?? [])];

  const funnel = funnels?.find((f) => f.id === lead.funnel_id);

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 p-4 lg:grid-cols-[1fr_1fr]">
      <div className="lg:col-span-2">
        <Link href={`/funis/${lead.funnel_id}`} className="text-sm text-slate-500 hover:underline">
          ← {funnel?.name ?? "Voltar"}
        </Link>
        <h1 className="text-xl font-semibold">{lead.name}</h1>
      </div>

      <form action={updateLead} className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Dados do lead</h2>
        <input type="hidden" name="id" value={lead.id} />
        <div>
          <label className="label">Nome</label>
          <input className="input" name="name" defaultValue={lead.name} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Telefone</label>
            <input className="input" name="phone" defaultValue={lead.phone ?? ""} />
          </div>
          <div>
            <label className="label">E-mail</label>
            <input className="input" name="email" defaultValue={lead.email ?? ""} />
          </div>
        </div>
        <div>
          <label className="label">O que procura</label>
          <input className="input" name="interest" defaultValue={lead.interest ?? ""} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Orçamento (R$)</label>
            <input className="input" name="budget" defaultValue={lead.budget ?? ""} />
          </div>
          <div>
            <label className="label">Origem</label>
            <select className="input" name="source" defaultValue={lead.source ?? ""}>
              <option value="">—</option>
              {LEAD_SOURCES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Funil e etapa</label>
          <select className="input" name="stage_id" defaultValue={lead.stage_id}>
            {funnels?.map((f) => (
              <optgroup key={f.id} label={f.name}>
                {stages
                  ?.filter((s) => s.funnel_id === f.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500">
            Dá para mudar o lead de funil escolhendo uma etapa de outro funil.
          </p>
        </div>
        <div>
          <label className="label">Imóvel de interesse</label>
          <select className="input" name="property_id" defaultValue={lead.property_id ?? ""}>
            <option value="">—</option>
            {propertyOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.title}
              </option>
            ))}
          </select>
          {lead.property_id && (
            <Link href={`/imoveis/${lead.property_id}`} className="mt-1 inline-block text-xs text-blue-700 underline">
              Abrir imóvel
            </Link>
          )}
        </div>
        <div>
          <label className="label">Responsável</label>
          <select className="input" name="assigned_to" defaultValue={lead.assigned_to ?? ""}>
            <option value="">—</option>
            {profiles?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Observações</label>
          <textarea className="input" name="notes" rows={4} defaultValue={lead.notes ?? ""} />
        </div>
        {lead.loft_id && <p className="text-xs text-slate-500">ID na Loft: {lead.loft_id}</p>}
        <div className="flex gap-2">
          <button className="btn">Salvar</button>
        </div>
      </form>

      <div className="space-y-4">
        <form action={addActivity} className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="font-semibold">Registrar atividade</h2>
          <input type="hidden" name="lead_id" value={lead.id} />
          <div className="grid grid-cols-2 gap-3">
            <select className="input" name="type" defaultValue="nota">
              {(["nota", "ligacao", "whatsapp", "email", "visita", "tarefa"] as const).map((t) => (
                <option key={t} value={t}>
                  {ACTIVITY_LABELS[t]}
                </option>
              ))}
            </select>
            <input className="input" name="due_at" type="datetime-local" aria-label="Data (para tarefas e visitas)" />
          </div>
          <textarea className="input" name="content" rows={2} placeholder="O que aconteceu ou o que fazer" required />
          <button className="btn">Adicionar</button>
        </form>

        <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="mb-3 font-semibold">Histórico</h2>
          <ul className="space-y-3">
            {activities?.length === 0 && <li className="text-sm text-slate-500">Nada registrado ainda.</li>}
            {activities?.map((a) => (
              <li key={a.id} className="flex gap-3 text-sm">
                {a.type === "tarefa" ? (
                  <form action={toggleActivity}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="lead_id" value={lead.id} />
                    <input type="hidden" name="done" value={String(!a.done)} />
                    <button
                      aria-label={a.done ? "Reabrir tarefa" : "Concluir tarefa"}
                      className={`mt-0.5 h-4 w-4 rounded border ${a.done ? "border-green-600 bg-green-600" : "border-slate-400"}`}
                    />
                  </form>
                ) : (
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-slate-400" />
                )}
                <div className={a.done && a.type === "tarefa" ? "text-slate-400 line-through" : ""}>
                  <p>
                    <span className="font-medium">{ACTIVITY_LABELS[a.type]}:</span> {a.content}
                  </p>
                  <p className="text-xs text-slate-500">
                    {fmt(a.created_at)}
                    {a.due_at && ` · para ${fmt(a.due_at)}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <form action={deleteLead}>
          <input type="hidden" name="id" value={lead.id} />
          <input type="hidden" name="funnel_id" value={lead.funnel_id} />
          <button className="text-sm text-red-600 hover:underline">Excluir lead</button>
        </form>
      </div>
    </div>
  );
}
